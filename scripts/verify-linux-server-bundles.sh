#!/usr/bin/env bash
# FILE: verify-linux-server-bundles.sh
# Purpose: Checks both Linux server bundles before anyone downloads them: layout, launcher, the
#          VERSION they claim, and that the bundled Bun is really built for the arch in the name.
#
# Desktop CI and the release both run it. Usage:
#   scripts/verify-linux-server-bundles.sh <dist-bundles dir> [expected-version]
set -euo pipefail

dir="${1:?Pass the dist-bundles directory}"
expected_version="${2:-}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

for arch in x64 arm64; do
  shopt -s nullglob
  tarballs=("$dir"/djl-server-linux-"$arch"-*.tar.gz)
  shopt -u nullglob
  [[ "${#tarballs[@]}" -eq 1 ]] || {
    echo "Expected one $arch bundle in $dir, found ${#tarballs[@]}." >&2
    exit 1
  }
  tarball="${tarballs[0]}"
  name="$(basename "$tarball")"
  version="${name#djl-server-linux-"$arch"-}"
  version="${version%.tar.gz}"
  [[ -z "$expected_version" || "$version" == "$expected_version" ]] || {
    echo "$name is not version $expected_version." >&2
    exit 1
  }
  out="$work/$arch"
  mkdir "$out"
  tar xzf "$tarball" -C "$out"
  for path in bin/djl runtime/bun server/dist/index.mjs VERSION; do
    [[ -e "$out/$path" ]] || { echo "$name lacks $path." >&2; exit 1; }
  done
  [[ -x "$out/bin/djl" && -x "$out/runtime/bun" ]] || { echo "$name: launcher or runtime not executable." >&2; exit 1; }
  [[ "$(tr -d '[:space:]' < "$out/VERSION")" == "$version" ]] || {
    echo "$name: VERSION says $(cat "$out/VERSION"), file name says $version." >&2
    exit 1
  }
  # `file -b`, never `file`: with the path printed, a directory named .../arm64/... would match.
  description="$(file -b "$out/runtime/bun")"
  want="x86-64"
  [[ "$arch" == "arm64" ]] && want="aarch64"
  [[ "$description" == ELF* && "$description" == *"$want"* ]] || {
    echo "$name: runtime/bun is '$description', expected an ELF $want binary." >&2
    exit 1
  }
  # Nothing in a bundle may point outside it.
  if find "$out" -type l -exec sh -c 'case "$(readlink "$1")" in /*|*../../../*) exit 0;; *) exit 1;; esac' _ {} \; -print | grep -q .; then
    echo "$name has a symlink pointing outside the bundle." >&2
    exit 1
  fi
  echo "Verified $name ($(du -h "$tarball" | cut -f1), $description)"
done
