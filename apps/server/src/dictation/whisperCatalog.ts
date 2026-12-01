// Pinned downloads for local Whisper dictation. Every size and sha256 below was read from
// upstream (Hugging Face LFS metadata and the GitHub release asset), never estimated.

export type WhisperModelId = "tiny" | "base" | "small" | "large-v3-turbo-q5_0" | "large-v3-turbo";

export interface WhisperModelEntry {
  id: WhisperModelId;
  fileName: string;
  url: string;
  mirrorUrl: string;
  sizeBytes: number;
  sha256: string;
}

/** Commit of https://huggingface.co/ggerganov/whisper.cpp the model URLs are pinned to. */
export const WHISPER_MODELS_REVISION = "5359861c739e955e79d9a303bcbc70fb988958b1";

const modelPath = (fileName: string) =>
  `ggerganov/whisper.cpp/resolve/${WHISPER_MODELS_REVISION}/${fileName}`;

const model = (
  id: WhisperModelId,
  fileName: string,
  sizeBytes: number,
  sha256: string,
): WhisperModelEntry => ({
  id,
  fileName,
  url: `https://huggingface.co/${modelPath(fileName)}`,
  mirrorUrl: `https://hf-mirror.com/${modelPath(fileName)}`,
  sizeBytes,
  sha256,
});

export const WHISPER_MODELS: readonly WhisperModelEntry[] = [
  model(
    "tiny",
    "ggml-tiny.bin",
    77_691_713,
    "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
  ),
  model(
    "base",
    "ggml-base.bin",
    147_951_465,
    "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
  ),
  model(
    "small",
    "ggml-small.bin",
    487_601_967,
    "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
  ),
  model(
    "large-v3-turbo-q5_0",
    "ggml-large-v3-turbo-q5_0.bin",
    574_041_195,
    "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2",
  ),
  model(
    "large-v3-turbo",
    "ggml-large-v3-turbo.bin",
    1_624_555_275,
    "1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69",
  ),
];

export type WhisperRuntimePlatform = "darwin-arm64" | "darwin-x64" | "win32-x64";

export interface WhisperRuntimeEntry {
  platform: WhisperRuntimePlatform;
  url: string;
  /** null = not published yet; the feature reports the runtime as unavailable. */
  sha256: string | null;
  sizeBytes: number | null;
  archive: "zip";
  /** Path of the CLI inside the extracted archive. */
  executable: string;
  /** Files inside the archive to keep (the CLI and the libraries it loads); the rest is dropped. */
  keepFiles: readonly string[];
}

/**
 * whisper.cpp release the runtimes are built from. v1.9.6 has no Windows binaries; the
 * Windows zip comes from the b5454 build release, which is the same commit as v1.9.5
 * (d1be6fde11ac6e0407606b4e42fe72d34add8037). scripts/build-whisper-cli.sh pins the same
 * commit for macOS.
 */
export const WHISPER_CPP_VERSION = "v1.9.5";

const DARWIN_RUNTIME_RELEASE = `https://github.com/Anthonysu798/DJL/releases/download/dictation-runtime-${WHISPER_CPP_VERSION}`;

export const WHISPER_RUNTIMES: Readonly<Record<WhisperRuntimePlatform, WhisperRuntimeEntry>> = {
  "darwin-arm64": {
    platform: "darwin-arm64",
    url: `${DARWIN_RUNTIME_RELEASE}/whisper-cli-darwin-arm64.zip`,
    sha256: "ba1102854167f86dd22e12bb9ba79a1548c48b868ab39d9c42b535f29295117f",
    sizeBytes: 2_100_504,
    archive: "zip",
    executable: "whisper-cli",
    keepFiles: ["whisper-cli"],
  },
  "darwin-x64": {
    platform: "darwin-x64",
    url: `${DARWIN_RUNTIME_RELEASE}/whisper-cli-darwin-x64.zip`,
    sha256: "87731d88adb51ebf1d174d9972e4089258e075848c1747754e5870086efa605b",
    sizeBytes: 1_346_790,
    archive: "zip",
    executable: "whisper-cli",
    keepFiles: ["whisper-cli"],
  },
  "win32-x64": {
    platform: "win32-x64",
    url: "https://github.com/ggml-org/whisper.cpp/releases/download/b5454/whisper-bin-x64.zip",
    sha256: "6ba69e3482d7826214f90a6a9c84ca07782aec1e1d0c6a7c30c994fd5d816ccb",
    sizeBytes: 8_928_640,
    archive: "zip",
    executable: "Release/whisper-cli.exe",
    // ggml.dll loads the best ggml-cpu-*.dll for the CPU at runtime, so every variant stays.
    // The MSVC runtime (MSVCP140, VCRUNTIME140, VCRUNTIME140_1, VCOMP140) is not in the zip.
    keepFiles: [
      "Release/whisper-cli.exe",
      "Release/whisper.dll",
      "Release/ggml.dll",
      "Release/ggml-base.dll",
      "Release/ggml-cpu-alderlake.dll",
      "Release/ggml-cpu-cannonlake.dll",
      "Release/ggml-cpu-cascadelake.dll",
      "Release/ggml-cpu-haswell.dll",
      "Release/ggml-cpu-icelake.dll",
      "Release/ggml-cpu-sandybridge.dll",
      "Release/ggml-cpu-skylakex.dll",
      "Release/ggml-cpu-sse42.dll",
      "Release/ggml-cpu-x64.dll",
    ],
  },
};

export function whisperRuntimePlatform(
  platform: NodeJS.Platform,
  arch: string,
): WhisperRuntimePlatform | null {
  if (platform === "darwin" && arch === "arm64") return "darwin-arm64";
  if (platform === "darwin" && arch === "x64") return "darwin-x64";
  if (platform === "win32" && arch === "x64") return "win32-x64";
  return null;
}
