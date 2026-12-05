#!/usr/bin/env bash
# FILE: verify-macos-app-bundle.sh
# Purpose: Verifies a mounted DJL.app carries the architecture and pinned runtimes it claims.
#
# Desktop CI's unsigned package smoke and the production release both run this, so a bundle defect
# surfaces on every push to main instead of first appearing mid-release, after signing and an Apple
# notarization round-trip have already been paid for. Signing, notarization and Gatekeeper checks
# stay in the release workflow, because package smokes are deliberately unsigned.
#
# Version pins are read from their defining module rather than repeated here, so this script cannot
# drift from the versions the build actually stages.
#
# Usage: scripts/verify-macos-app-bundle.sh <path-to-DJL.app> <arm64|x64> [production|legacy-bundle-bridge]

set -euo pipefail

app="${1:?Pass the path to the mounted DJL.app}"
arch="${2:?Pass the release architecture (arm64 or x64)}"
identity="${3:-production}"

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

expected_arch="$arch"
[[ "$expected_arch" == "x64" ]] && expected_arch="x86_64"

[[ -d "$app" ]] || {
  echo "No app bundle at $app." >&2
  exit 1
}

# `file -b` omits the path on purpose. With the path included, a directory named
# .../koffi/linux_arm64/... satisfies a grep for "arm64" regardless of what the binary actually is,
# which once let this check pass on ARM64 while being incapable of passing on x86_64.
main_description="$(file -b "$app/Contents/MacOS/DJL")"
grep -qF "$expected_arch" <<<"$main_description" || {
  echo "Main executable is not $expected_arch: $main_description" >&2
  exit 1
}

# Upstream native packages ship prebuilt slices for every platform they support: koffi alone carries
# FreeBSD, Linux, OpenBSD, LoongArch, RISC-V and Windows binaries, and onnxruntime-node and node-pty
# add their own. Those can never load on macOS, so require that the Mach-O slices for this
# architecture are present rather than that every bundled .node matches one.
native_count=0
while IFS= read -r -d '' native; do
  if file -b "$native" | grep -qF "$expected_arch"; then
    native_count=$((native_count + 1))
  fi
done < <(find "$app" -type f -name '*.node' -print0)
(( native_count > 0 )) || {
  echo "No $expected_arch Mach-O native module is present in the bundle." >&2
  exit 1
}

# The main process loads this addon for the adjustable window blur (Settings > Appearance > Blur).
window_material_addon="$app/Contents/Frameworks/djl-window-material.node"
[[ -f "$window_material_addon" ]] || {
  echo "The window-material addon is missing from $window_material_addon." >&2
  exit 1
}
window_material_description="$(file -b "$window_material_addon")"
grep -qF "$expected_arch" <<<"$window_material_description" || {
  echo "The window-material addon is not $expected_arch: $window_material_description" >&2
  exit 1
}

# The server spawns this helper for Apple on-device voice dictation. `status` only queries the
# Speech framework, so it runs unattended on a CI runner without prompting for permission.
dictation_helper="$app/Contents/Helpers/djl-dictation-helper"
[[ -x "$dictation_helper" ]] || {
  echo "The dictation helper is missing from $dictation_helper." >&2
  exit 1
}
dictation_description="$(file -b "$dictation_helper")"
grep -qF "$expected_arch" <<<"$dictation_description" || {
  echo "The dictation helper is not $expected_arch: $dictation_description" >&2
  exit 1
}
codesign --verify --strict "$dictation_helper" || {
  echo "The dictation helper's code signature is invalid." >&2
  exit 1
}
dictation_status="$("$dictation_helper" status --locale en-US)" || {
  echo "The dictation helper status command failed: $dictation_status" >&2
  exit 1
}
node -e '
  const line = JSON.parse(process.argv[1]);
  if (line.type !== "status") throw new Error(`Expected a status line, got ${process.argv[1]}`);
' "$dictation_status" || {
  echo "The dictation helper printed an unexpected status: $dictation_status" >&2
  exit 1
}

expected_onnx="$(
  sed -nE 's/.*"onnxruntime-node":[[:space:]]*"([^"]+)".*/\1/p' \
    "$repo_root/scripts/lib/desktop-stage-dependency-overrides.ts" | head -1
)"
[[ -n "$expected_onnx" ]] || {
  echo "Could not read the pinned onnxruntime-node version." >&2
  exit 1
}
onnx_manifest="$(find "$app" -path '*/onnxruntime-node/package.json' -print -quit)"
[[ -n "$onnx_manifest" ]] || {
  echo "onnxruntime-node is missing from the bundle." >&2
  exit 1
}
grep -Eq "\"version\"[[:space:]]*:[[:space:]]*\"${expected_onnx//./\\.}\"" "$onnx_manifest" || {
  echo "onnxruntime-node must be $expected_onnx in $onnx_manifest." >&2
  exit 1
}

# The build removes what this target never loads (scripts/lib/desktop-stage-native-dependencies.ts):
# the Claude Agent SDK's own claude binary and onnxruntime-node binaries for other platforms. Either
# coming back means the prune stopped working. `find` sees only unpacked files, where native binaries
# live. onnxruntime-web stays as a manifest-only stub inside app.asar (electron-builder requires the
# dependency to exist); the build's stage verification checks that before anything is packed.
unused="$(
  find "$app" -type d -name 'claude-agent-sdk-*' -prune -print
  find "$app" -type d -path '*/onnxruntime-node/bin/napi-v*/*/*' -prune \
    ! -path "*/onnxruntime-node/bin/napi-v*/darwin/$arch" -print
)"
[[ -z "$unused" ]] || {
  echo "The bundle carries files this target never loads:" >&2
  echo "$unused" >&2
  exit 1
}

# The bundle identifier decides which installs Squirrel.Mac will update (see
# apps/desktop/src/legacyBundleBridge.ts), so production and the bridge must each carry exactly theirs.
bundle_id="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$app/Contents/Info.plist")"
bridge_marker="$(
  node - "$app/Contents/Resources/app.asar" <<'NODE'
const fs = require("node:fs");
const fd = fs.openSync(process.argv[2], "r");
const read = (position, length) => {
  const buffer = Buffer.alloc(length);
  fs.readSync(fd, buffer, 0, length, position);
  return buffer;
};
const headerSize = read(0, 8).readUInt32LE(4);
const header = read(8, headerSize);
const index = JSON.parse(header.subarray(8, 8 + header.readInt32LE(4)).toString("utf8"));
const entry = index.files["package.json"];
const packageJson = JSON.parse(read(8 + headerSize + Number(entry.offset), entry.size).toString("utf8"));
process.stdout.write(String(packageJson.djlLegacyBundleBridge ?? ""));
NODE
)"
case "$identity" in
  production)
    expected_bundle_id="app.djl.desktop"
    expected_marker=""
    ;;
  legacy-bundle-bridge)
    expected_bundle_id="com.emanueledipietro.synara"
    expected_marker="synara-bundle-bridge"
    ;;
  *)
    echo "Unknown bundle identity '$identity'." >&2
    exit 64
    ;;
esac
[[ "$bundle_id" == "$expected_bundle_id" && "$bridge_marker" == "$expected_marker" ]] || {
  echo "Expected a $identity bundle ($expected_bundle_id, marker '$expected_marker'); found $bundle_id with marker '$bridge_marker'." >&2
  exit 1
}

grep -qF "provider: generic" "$app/Contents/Resources/app-update.yml"
grep -qF \
  "url: https://djl-china-releases.oss-accelerate.aliyuncs.com/stable" \
  "$app/Contents/Resources/app-update.yml"

# This same native encode/probe check runs in Desktop CI and releases. App signing changes
# executable hashes; staging verified vendor integrity before signing, while this checks
# retained notices/provenance, actual architecture, codecs, cover generation and full decoding.
node "$repo_root/scripts/stage-desktop-media.ts" \
  --verify --packaged --platform mac --arch "$arch" --root "$app/Contents/Resources/media"

echo "Verified $expected_arch bundle: $native_count native module(s), onnxruntime-node $expected_onnx."
