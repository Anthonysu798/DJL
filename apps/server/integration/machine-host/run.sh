#!/usr/bin/env bash
# Runs the machine install e2e against a throwaway sshd container.
# Usage: apps/server/integration/machine-host/run.sh [ubuntu:24.04|debian:12]
# Needs Docker and a Linux bundle for Docker's arch in apps/server/dist-bundles
# (bun apps/server/scripts/build-linux-bundle.ts --arch <x64|arm64>).
set -euo pipefail

base="${1:-ubuntu:24.04}"
here="$(cd "$(dirname "$0")" && pwd)"
server_dir="$(cd "$here/../.." && pwd)"
name="djl-machine-test"
port=2222
https_port=8443
work="$(mktemp -d)"
server_pid=""

cleanup() {
  [[ -n "$server_pid" ]] && kill "$server_pid" 2>/dev/null || true
  docker rm -f "$name" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

ssh-keygen -q -t ed25519 -N "" -f "$work/id_ed25519"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=bundles.test" \
  -addext "subjectAltName=DNS:bundles.test" \
  -keyout "$work/tls.key" -out "$work/tls.crt" 2>/dev/null

docker build -q --build-arg "BASE=$base" -t "djl-machine-host:${base//[:.]/-}" "$here" >/dev/null
docker rm -f "$name" >/dev/null 2>&1 || true
docker run -d --name "$name" -p "127.0.0.1:$port:22" --add-host "bundles.test:host-gateway" \
  "djl-machine-host:${base//[:.]/-}" >/dev/null
docker cp "$work/id_ed25519.pub" "$name:/tmp/djl-e2e.pub"
for user in djl ops root; do
  # ~user expands inside the container.
  docker exec "$name" sh -c "install -D -o $user -g $user -m 600 /tmp/djl-e2e.pub ~$user/.ssh/authorized_keys"
done
docker cp "$work/tls.crt" "$name:/usr/local/share/ca-certificates/djl-e2e.crt"
docker exec "$name" update-ca-certificates >/dev/null

for _ in $(seq 1 50); do
  ssh-keyscan -p "$port" 127.0.0.1 >"$work/known_hosts" 2>/dev/null && [[ -s "$work/known_hosts" ]] && break
  sleep 0.2
done
[[ -s "$work/known_hosts" ]] || { echo "sshd did not come up" >&2; exit 1; }

bun "$here/serve-bundles.ts" "$server_dir/dist-bundles" "$work/tls.crt" "$work/tls.key" "$https_port" &
server_pid=$!

cd "$server_dir"
DJL_MACHINE_DOCKER_TEST=1 \
DJL_MACHINE_DOCKER_KEY="$work/id_ed25519" \
DJL_MACHINE_DOCKER_KNOWN_HOSTS="$work/known_hosts" \
DJL_MACHINE_DOCKER_CONTAINER="$name" \
DJL_MACHINE_DOCKER_BUNDLE_BASE_URL="https://bundles.test:$https_port" \
  bunx vitest run integration/machineSsh.docker.integration.test.ts
