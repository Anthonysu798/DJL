#!/usr/bin/env node
// FILE: build-dictation-helper.mjs
// Purpose: Builds djl-dictation-helper, the Swift CLI that transcribes voice notes with Apple's
//          on-device speech recognition. Mirrors build-appsnap-helper.mjs.
// Layer: Desktop build scripts

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { installSignedBuild, isUsableCachedBuild, run } from "./native-build-cache.mjs";

const scriptPath = fileURLToPath(import.meta.url);
const scriptsDirectory = dirname(scriptPath);
const desktopDirectory = resolve(scriptsDirectory, "..");
const sourceDirectory = join(desktopDirectory, "native", "dictation");

// SpeechAnalyzer, SpeechTranscriber and DictationTranscriber first appear in the macOS 26 SDK.
// The helper still runs on macOS 12+, falling back to SFSpeechRecognizer at runtime.
const minimumSdkMajorVersion = 26;

export const defaultDictationHelperPath = join(
  desktopDirectory,
  ".electron-runtime",
  "dictation",
  "djl-dictation-helper",
);

const frameworkArguments = ["-framework", "AVFoundation", "-framework", "Speech"];

export function swiftTargetsForArch(arch) {
  switch (arch) {
    case "arm64":
      return [{ arch: "arm64", target: "arm64-apple-macos12.0" }];
    case "x64":
      return [{ arch: "x64", target: "x86_64-apple-macos12.0" }];
    case "universal":
      return [
        { arch: "arm64", target: "arm64-apple-macos12.0" },
        { arch: "x64", target: "x86_64-apple-macos12.0" },
      ];
    default:
      throw new Error(`Unsupported dictation helper architecture: ${arch}`);
  }
}

function macSdkVersion() {
  const result = spawnSync("xcrun", ["--sdk", "macosx", "--show-sdk-version"], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`Could not read the macOS SDK version: ${(result.stderr ?? "").trim()}`);
  }
  return result.stdout.trim();
}

function assertSupportedSdk() {
  const version = macSdkVersion();
  const major = Number.parseInt(version, 10);
  if (!Number.isFinite(major) || major < minimumSdkMajorVersion) {
    throw new Error(
      `The dictation helper needs the macOS ${minimumSdkMajorVersion} SDK or newer (Xcode ${minimumSdkMajorVersion}+), ` +
        `but xcrun selected macOS SDK ${version}. Select a newer Xcode with \`sudo xcode-select -s\`.`,
    );
  }
  return version;
}

function buildFingerprint({ arch, release, sdkVersion, sources, targets }) {
  const hash = createHash("sha256");
  hash.update("djl-dictation-helper-build-v1\0");
  hash.update(arch);
  hash.update("\0");
  hash.update(release ? "release" : "debug");
  hash.update("\0");
  hash.update(sdkVersion);
  hash.update("\0");
  hash.update(JSON.stringify(targets));
  hash.update("\0");
  hash.update(JSON.stringify(frameworkArguments));
  hash.update("\0");
  hash.update(readFileSync(scriptPath));
  for (const source of sources) {
    hash.update("\0");
    hash.update(source);
    hash.update("\0");
    hash.update(readFileSync(source));
  }
  return hash.digest("hex");
}

export function buildDictationHelper({
  arch = process.arch,
  outputPath = defaultDictationHelperPath,
  release = false,
  quiet = false,
} = {}) {
  if (process.platform !== "darwin") {
    throw new Error("The dictation helper can only be built on macOS.");
  }

  const sdkVersion = assertSupportedSdk();
  const targets = swiftTargetsForArch(arch);
  const sources = readdirSync(sourceDirectory)
    .filter((name) => name.endsWith(".swift"))
    .toSorted()
    .map((name) => join(sourceDirectory, name));
  if (sources.length === 0) {
    throw new Error(`No Swift sources found in ${sourceDirectory}.`);
  }

  const resolvedOutputPath = resolve(outputPath);
  const metadataPath = `${resolvedOutputPath}.build.json`;
  const fingerprint = buildFingerprint({ arch, release, sdkVersion, sources, targets });
  if (isUsableCachedBuild(resolvedOutputPath, metadataPath, fingerprint)) {
    if (!quiet) {
      console.error(`[dictation] Reusing ${arch} Swift helper at ${resolvedOutputPath}`);
    }
    return resolvedOutputPath;
  }

  const temporaryDirectory = mkdtempSync(join(tmpdir(), "djl-dictation-helper-"));
  const moduleCacheDirectory = join(temporaryDirectory, "module-cache");
  const buildEnvironment = {
    ...process.env,
    CLANG_MODULE_CACHE_PATH: moduleCacheDirectory,
    SWIFT_MODULECACHE_PATH: moduleCacheDirectory,
  };

  try {
    const thinBinaries = [];
    for (const target of targets) {
      const thinBinary = join(temporaryDirectory, `djl-dictation-helper-${target.arch}`);
      const optimizationArguments = release
        ? ["-O", "-whole-module-optimization"]
        : ["-Onone", "-g"];
      run(
        "xcrun",
        [
          "swiftc",
          ...optimizationArguments,
          "-module-name",
          "DjlDictationHelper",
          "-target",
          target.target,
          ...frameworkArguments,
          ...sources,
          "-o",
          thinBinary,
        ],
        { env: buildEnvironment },
      );
      thinBinaries.push(thinBinary);
    }

    const unsignedBinary = join(temporaryDirectory, "djl-dictation-helper");
    if (thinBinaries.length === 1) {
      copyFileSync(thinBinaries[0], unsignedBinary);
    } else {
      run("xcrun", ["lipo", "-create", ...thinBinaries, "-output", unsignedBinary]);
    }

    installSignedBuild({
      builtPath: unsignedBinary,
      outputPath: resolvedOutputPath,
      metadataPath,
      fingerprint,
      mode: 0o755,
    });

    if (!quiet) {
      console.error(
        `[dictation] Built ${arch} Swift helper for macOS 12+ (SDK ${sdkVersion}) at ${resolvedOutputPath}`,
      );
    }
    return resolvedOutputPath;
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

function parseCommandLine(arguments_) {
  let arch = process.arch;
  let outputPath = defaultDictationHelperPath;
  let release = false;

  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index];
    switch (argument) {
      case "--arch":
        index += 1;
        if (index >= arguments_.length) {
          throw new Error("--arch requires arm64, x64, or universal.");
        }
        arch = arguments_[index];
        break;
      case "--output":
        index += 1;
        if (index >= arguments_.length) {
          throw new Error("--output requires a path.");
        }
        outputPath = arguments_[index];
        break;
      case "--release":
        release = true;
        break;
      default:
        throw new Error(`Unknown dictation helper build argument: ${argument}`);
    }
  }

  return { arch, outputPath, release };
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  try {
    buildDictationHelper(parseCommandLine(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
