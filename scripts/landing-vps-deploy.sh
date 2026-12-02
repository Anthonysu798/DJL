#!/usr/bin/env bash
# slcor.com website deploy. The only thing the GitHub deploy key may run (forced command in
# /root/.ssh/authorized_keys). Usage over SSH: `deploy <commit-sha>` with a tar of apps/landing on
# stdin. Builds next to the live site, switches only when the new container is healthy, and puts the
# previous build back on any failure. Touches nothing outside /srv/djl-landing and its own images.
#
# Installed on the VPS as /srv/djl-landing/deploy.sh (mode 700). The deploy key's line in
# /root/.ssh/authorized_keys is `restrict,command="/srv/djl-landing/deploy.sh" ssh-ed25519 …`, so
# the key can run this script and nothing else. Its private half is the LANDING_VPS_SSH_KEY secret
# used by .github/workflows/landing-deploy.yml. Rollback by hand: point /srv/djl-landing/src at an
# older src-* folder, `docker tag djl-landing:previous djl-landing:local`, then `up -d web`.
set -euo pipefail

ROOT=/srv/djl-landing
KEEP=3                       # source folders kept for rollback, besides the live one
compose=(docker compose -p djl-landing -f "$ROOT/compose.yml")

read -r verb sha extra <<<"${SSH_ORIGINAL_COMMAND:-${*:-}}" || true
if [[ "${verb:-}" != deploy || ! "${sha:-}" =~ ^[0-9a-f]{7,40}$ || -n "${extra:-}" ]]; then
  echo "usage: deploy <commit-sha>  (apps/landing tar on stdin)" >&2
  exit 2
fi
sha=${sha:0:9}

exec 9>"$ROOT/.deploy.lock"
flock -w 600 9 || { echo "another deploy is still running" >&2; exit 1; }

dest="$ROOT/src-$sha"
tmp=$(mktemp -d "$ROOT/.incoming.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
# 200 MB cap; GNU tar refuses absolute and ../ member names.
head -c 200000000 | tar -x -C "$tmp" --no-same-owner --no-same-permissions
for f in package.json package-lock.json next.config.ts app; do
  [[ -e "$tmp/$f" ]] || { echo "upload is missing $f; expected the contents of apps/landing" >&2; exit 1; }
done
rm -rf "$dest"
mv "$tmp" "$dest"

prev_src=$(readlink "$ROOT/src")
if [[ "$prev_src" == "src-$sha" ]]; then
  echo "src-$sha is already live; rebuilding it"
fi
prev_image=$(docker image inspect -f '{{.Id}}' djl-landing:local 2>/dev/null || true)
old_previous=$(docker image inspect -f '{{.Id}}' djl-landing:previous 2>/dev/null || true)
[[ -n "$prev_image" ]] && docker tag djl-landing:local djl-landing:previous

ln -sfn "src-$sha" "$ROOT/src"
echo "== building $sha (the live site keeps serving)"
# One retry: `next build` downloads Google fonts, and a single network hiccup fails the build.
if ! nice -n 10 "${compose[@]}" build web && ! { echo "== build failed; retrying once"; sleep 10; nice -n 10 "${compose[@]}" build web; }; then
  ln -sfn "$prev_src" "$ROOT/src"
  echo "build failed; the live site was not changed" >&2
  exit 1
fi

rollback() {
  echo "== new site is unhealthy; restoring $prev_src" >&2
  "${compose[@]}" logs --tail 40 web >&2 || true
  ln -sfn "$prev_src" "$ROOT/src"
  if [[ -n "$prev_image" ]]; then
    docker tag djl-landing:previous djl-landing:local
    "${compose[@]}" up -d web
  fi
  exit 1
}

echo "== switching"
"${compose[@]}" up -d web || rollback
for _ in $(seq 1 30); do
  status=$(docker inspect -f '{{.State.Health.Status}}' djl-landing-web-1 2>/dev/null || echo missing)
  [[ "$status" == healthy ]] && break
  [[ "$status" == unhealthy ]] && rollback
  sleep 3
done
[[ "$status" == healthy ]] || rollback
curl -fsS -m 10 -o /dev/null http://127.0.0.1:3010/ || rollback

# Free space: drop the image two deploys back, and all but the newest source folders.
if [[ -n "$old_previous" && "$old_previous" != "$prev_image" ]]; then
  docker rmi "$old_previous" >/dev/null 2>&1 || true
fi
live=$(readlink "$ROOT/src")
ls -1dt "$ROOT"/src-* | while read -r d; do
  [[ "$(basename "$d")" == "$live" ]] && continue
  echo "$d"
done | tail -n +$((KEEP + 1)) | xargs -r rm -rf

echo "== slcor.com now serves $sha (rollback: $prev_src, image djl-landing:previous)"
