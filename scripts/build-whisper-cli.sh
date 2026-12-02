#!/usr/bin/env bash
# Builds a self-contained macOS whisper-cli for DJL dictation and zips it as
# whisper-cli-darwin-<arm64|x64>.zip (whisper-cli at the zip root).
#
# Upstream ggml-org/whisper.cpp publishes Windows CLI zips but no macOS CLI, so
# .github/workflows/dictation-runtime.yml runs this script and publishes the zips.
# Keep the pin below in sync with WHISPER_CPP_VERSION in
# apps/server/src/dictation/whisperCatalog.ts.
#
# Usage: scripts/build-whisper-cli.sh --arch arm64|x86_64 --out <dir>
#          [--work <dir>] [--tag <tag> --commit <sha>]
set -euo pipefail

PINNED_TAG="v1.9.5"
PINNED_COMMIT="d1be6fde11ac6e0407606b4e42fe72d34add8037"
REPO_URL="https://github.com/ggml-org/whisper.cpp.git"

arch=""
out_dir=""
work_dir=""
tag="$PINNED_TAG"
commit=""

usage() {
  echo "Usage: $0 --arch arm64|x86_64 --out <dir> [--work <dir>] [--tag <tag> --commit <sha>]" >&2
  exit 2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --arch) arch="${2:-}"; shift 2 ;;
    --out) out_dir="${2:-}"; shift 2 ;;
    --work) work_dir="${2:-}"; shift 2 ;;
    --tag) tag="${2:-}"; shift 2 ;;
    --commit) commit="${2:-}"; shift 2 ;;
    -h | --help) usage ;;
    *) echo "Unknown argument: $1" >&2; usage ;;
  esac
done

[[ -n "$out_dir" ]] || usage
case "$arch" in
  arm64) zip_arch="arm64"; file_arch="arm64" ;;
  x86_64) zip_arch="x64"; file_arch="x86_64" ;;
  *) echo "--arch must be arm64 or x86_64" >&2; usage ;;
esac

if [[ -z "$commit" ]]; then
  if [[ "$tag" != "$PINNED_TAG" ]]; then
    echo "Tag $tag is not the pinned tag $PINNED_TAG; pass --commit <sha> for it or update the pin." >&2
    exit 2
  fi
  commit="$PINNED_COMMIT"
fi

[[ "$(uname -s)" == "Darwin" ]] || { echo "This script builds the macOS runtime and must run on macOS." >&2; exit 2; }

mkdir -p "$out_dir"
out_dir="$(cd "$out_dir" && pwd)"
work_dir="${work_dir:-$out_dir/build-$arch}"
mkdir -p "$work_dir"
work_dir="$(cd "$work_dir" && pwd)"
src_dir="$work_dir/whisper.cpp"

echo "==> Cloning whisper.cpp $tag into $src_dir"
rm -rf "$src_dir"
git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$tag" "$REPO_URL" "$src_dir"
head="$(git -C "$src_dir" rev-parse HEAD)"
if [[ "$head" != "$commit" ]]; then
  echo "Tag $tag resolved to $head, expected $commit. Refusing to build." >&2
  exit 1
fi

cmake_args=(
  -DCMAKE_BUILD_TYPE=Release
  -DBUILD_SHARED_LIBS=OFF
  -DWHISPER_BUILD_TESTS=OFF
  -DWHISPER_SDL2=OFF
  -DGGML_NATIVE=OFF
  -DGGML_OPENMP=OFF
  -DGGML_CCACHE=OFF
  -DCMAKE_OSX_ARCHITECTURES="$arch"
  -DCMAKE_OSX_DEPLOYMENT_TARGET=12.0
)
if [[ "$arch" == "arm64" ]]; then
  cmake_args+=(-DGGML_METAL=ON -DGGML_METAL_EMBED_LIBRARY=ON)
else
  # GGML_NATIVE=OFF alone would target baseline x86-64 (SSE only). Every Intel Mac
  # that runs macOS 12+ has AVX2/FMA/F16C except the 2013 Mac Pro.
  cmake_args+=(
    -DGGML_METAL=OFF -DGGML_ACCELERATE=ON -DGGML_BLAS=ON -DGGML_BLAS_VENDOR=Apple
    -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON
  )
fi

echo "==> Configuring ($arch)"
cmake -S "$src_dir" -B "$src_dir/build" "${cmake_args[@]}"

echo "==> Building whisper-cli"
cmake --build "$src_dir/build" --config Release -j "$(sysctl -n hw.ncpu)" --target whisper-cli

bin="$src_dir/build/bin/whisper-cli"
[[ -x "$bin" ]] || { echo "Build produced no binary at $bin" >&2; exit 1; }

echo "==> Checking dynamic library dependencies"
otool -L "$bin"
non_system="$(otool -L "$bin" | tail -n +2 | awk '{print $1}' | grep -Ev '^(/usr/lib/|/System/)' || true)"
if [[ -n "$non_system" ]]; then
  echo "whisper-cli links non-system libraries:" >&2
  echo "$non_system" >&2
  exit 1
fi

echo "==> Checking architecture"
description="$(file -b "$bin")"
echo "$description"
if [[ "$description" != *"$file_arch"* ]]; then
  echo "Expected a $file_arch binary, got: $description" >&2
  exit 1
fi
if [[ "$arch" == "arm64" && "$description" == *x86_64* ]] || [[ "$arch" == "x86_64" && "$description" == *arm64* ]]; then
  echo "Expected a single-architecture $file_arch binary, got: $description" >&2
  exit 1
fi

echo "==> Ad-hoc signing"
codesign --force --sign - "$bin"
codesign --verify --strict "$bin"

if [[ "$(uname -m)" == "$arch" ]]; then
  echo "==> Smoke test"
  "$bin" --help >/dev/null 2>&1
fi

stage="$work_dir/stage"
rm -rf "$stage"
mkdir -p "$stage"
cp "$bin" "$stage/whisper-cli"

zip_path="$out_dir/whisper-cli-darwin-$zip_arch.zip"
rm -f "$zip_path"
(cd "$stage" && zip -X -q "$zip_path" whisper-cli)

sha256="$(shasum -a 256 "$zip_path" | awk '{print $1}')"
size="$(stat -f %z "$zip_path")"
echo "==> Built $zip_path"
echo "commit: $head"
echo "sha256: $sha256"
echo "size:   $size"
