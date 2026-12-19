#!/usr/bin/env node
import { verifyPackagedCua } from "../apps/desktop/scripts/cua-packaged-provenance.mjs";
import cuaRelease from "../packages/shared/src/cuaDriverRelease.json" with { type: "json" };
import { COMPUTER_QA_BUILD } from "@djl/shared/desktopComputerBuild";
// FILE: build-desktop-artifact.ts
// Purpose: Stages and builds packaged desktop artifacts plus updater metadata for GitHub releases.
// Layer: Release/build script
// Depends on: apps/desktop package metadata, electron-builder, and desktop update config.

import {
  findPackagedMultiPostRoots,
  multiPostExtraResources,
  verifyMultiPostResources,
} from "./lib/desktop-multipost-resources.ts";
import {
  findPackagedStarterSkillsRoots,
  starterSkillsExtraResources,
  verifyStarterSkillsResources,
} from "./lib/desktop-starter-skills-resources.ts";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import rootPackageJson from "../package.json" with { type: "json" };
import desktopPackageJson from "../apps/desktop/package.json" with { type: "json" };
import serverPackageJson from "../apps/server/package.json" with { type: "json" };

import { BRAND_ASSET_PATHS } from "./lib/brand-assets.ts";
import { DESKTOP_STAGE_DEPENDENCY_OVERRIDES } from "./lib/desktop-stage-dependency-overrides.ts";
import {
  DESKTOP_STAGE_OVERRIDE_LOCK_PATH,
  deriveDesktopStageLock,
  parseBunLock,
} from "./lib/desktop-stage-lockfile.ts";
import {
  ensureDesktopStageExecutableHelpers,
  pruneDesktopStageUnusedPaths,
  omitDesktopSigningSecrets,
  resolveDesktopStageInstallArgs,
  verifyDesktopStageNativeDependencies,
} from "./lib/desktop-stage-native-dependencies.ts";
import {
  omitBundledWorkspaceDependencies,
  resolveDesktopRuntimeDependencies,
} from "./lib/desktop-runtime-dependencies.ts";
import { resolveDesktopPublishConfig } from "./lib/desktop-publish-config.ts";
import { validateDesktopStatsUrl } from "./lib/desktop-stats-url.ts";
import {
  assertPackagedDesktopUpdateConfig,
  assertPackagedWindowsUpdatePublisher,
  findPackagedDesktopUpdateConfigs,
} from "./lib/desktop-update-config.ts";
import {
  createDesktopPlatformBuildConfig,
  macPackagedAppDirectory,
  validateDesktopNativeBuildHost,
} from "./lib/desktop-platform-build-config.ts";
import { DJL_PRODUCTION_BUNDLE_ID } from "@djl/shared/desktopIdentity";
import { parseBooleanEnvValue } from "./lib/env-bool.ts";
import { finalizeMacDmgUpdateMetadata } from "./lib/mac-dmg-finalize.ts";
import { finalizeMacUpdateZip } from "./lib/mac-update-zip-finalize.ts";
import { resolveCatalogDependencies } from "./lib/resolve-catalog.ts";
import {
  findPackagedMediaRoots,
  smokeDesktopMedia,
  stageDesktopMedia,
  verifyDesktopMedia,
} from "./lib/desktop-media.ts";
import {
  findPackagedComputerUseRoots,
  stageDesktopComputerUse,
  verifyDesktopComputerUse,
} from "./stage-desktop-computer-use.ts";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Config, Data, Effect, FileSystem, Layer, Logger, Option, Path, Schema } from "effect";
import { Command, Flag } from "effect/unstable/cli";
import { ChildProcess, ChildProcessSpawner } from "effect/unstable/process";

/** Shape check of server-bundles.json; the server re-validates it strictly before any use. */
function isServerBundleManifest(text: string): boolean {
  try {
    const value = JSON.parse(text) as { schema?: unknown; bundles?: unknown };
    return (
      value.schema === 1 &&
      Array.isArray(value.bundles) &&
      value.bundles.length > 0 &&
      value.bundles.every(
        (bundle: { sha256?: unknown; urls?: unknown }) =>
          typeof bundle.sha256 === "string" &&
          /^[0-9a-f]{64}$/.test(bundle.sha256) &&
          Array.isArray(bundle.urls) &&
          bundle.urls.length > 0,
      )
    );
  } catch {
    return false;
  }
}

const BuildPlatform = Schema.Literals(["mac", "linux", "win"]);
const BuildArch = Schema.Literals(["arm64", "x64", "universal"]);

const RepoRoot = Effect.service(Path.Path).pipe(
  Effect.flatMap((path) => path.fromFileUrl(new URL("..", import.meta.url))),
);
const ProductionMacIconSource = Effect.zipWith(
  RepoRoot,
  Effect.service(Path.Path),
  (repoRoot, path) => path.join(repoRoot, BRAND_ASSET_PATHS.productionMacIconPng),
);
const ProductionMacLegacyIconSource = Effect.zipWith(
  RepoRoot,
  Effect.service(Path.Path),
  (repoRoot, path) => path.join(repoRoot, BRAND_ASSET_PATHS.productionMacLegacyIconPng),
);
const ProductionLinuxIconSource = Effect.zipWith(
  RepoRoot,
  Effect.service(Path.Path),
  (repoRoot, path) => path.join(repoRoot, BRAND_ASSET_PATHS.productionLinuxIconPng),
);
const ProductionWindowsIconSource = Effect.zipWith(
  RepoRoot,
  Effect.service(Path.Path),
  (repoRoot, path) => path.join(repoRoot, BRAND_ASSET_PATHS.productionWindowsIconIco),
);
const NodePtySmokeScript = Effect.zipWith(RepoRoot, Effect.service(Path.Path), (repoRoot, path) =>
  path.join(repoRoot, "scripts/node-pty-smoke.mjs"),
);
const encodeJsonString = Schema.encodeEffect(Schema.UnknownFromJsonString);

interface PlatformConfig {
  readonly cliFlag: "--mac" | "--linux" | "--win";
  readonly defaultTarget: string;
  readonly archChoices: ReadonlyArray<typeof BuildArch.Type>;
}

const PLATFORM_CONFIG: Record<typeof BuildPlatform.Type, PlatformConfig> = {
  mac: {
    cliFlag: "--mac",
    defaultTarget: "dmg",
    archChoices: ["arm64", "x64", "universal"],
  },
  linux: {
    cliFlag: "--linux",
    defaultTarget: "AppImage",
    archChoices: ["x64", "arm64"],
  },
  win: {
    cliFlag: "--win",
    defaultTarget: "nsis",
    archChoices: ["x64", "arm64"],
  },
};

interface BuildCliInput {
  readonly platform: Option.Option<typeof BuildPlatform.Type>;
  readonly target: Option.Option<string>;
  readonly arch: Option.Option<typeof BuildArch.Type>;
  readonly buildVersion: Option.Option<string>;
  readonly outputDir: Option.Option<string>;
  readonly skipBuild: Option.Option<boolean>;
  readonly keepStage: Option.Option<boolean>;
  readonly signed: Option.Option<boolean>;
  readonly verbose: Option.Option<boolean>;
  readonly mockUpdates: Option.Option<boolean>;
  readonly mockUpdateServerPort: Option.Option<string>;
}

function detectHostBuildPlatform(hostPlatform: string): typeof BuildPlatform.Type | undefined {
  if (hostPlatform === "darwin") return "mac";
  if (hostPlatform === "linux") return "linux";
  if (hostPlatform === "win32") return "win";
  return undefined;
}

function getDefaultArch(platform: typeof BuildPlatform.Type): typeof BuildArch.Type {
  const config = PLATFORM_CONFIG[platform];
  if (!config) {
    return "x64";
  }

  if (process.arch === "arm64" && config.archChoices.includes("arm64")) {
    return "arm64";
  }
  if (process.arch === "x64" && config.archChoices.includes("x64")) {
    return "x64";
  }

  return config.archChoices[0] ?? "x64";
}

class BuildScriptError extends Data.TaggedError("BuildScriptError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

function resolveGitCommitHash(repoRoot: string): string {
  const result = spawnSync("git", ["rev-parse", "--short=12", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    return "unknown";
  }
  const hash = result.stdout.trim();
  if (!/^[0-9a-f]{7,40}$/i.test(hash)) {
    return "unknown";
  }
  return hash.toLowerCase();
}

function resolvePythonForNodeGyp(): string | undefined {
  const configured = process.env.npm_config_python ?? process.env.PYTHON;
  if (configured && existsSync(configured)) {
    return configured;
  }

  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      for (const version of ["Python313", "Python312", "Python311", "Python310"]) {
        const candidate = join(localAppData, "Programs", "Python", version, "python.exe");
        if (existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  const probe = spawnSync("python", ["-c", "import sys;print(sys.executable)"], {
    encoding: "utf8",
  });
  if (probe.status !== 0) {
    return undefined;
  }

  const executable = probe.stdout.trim();
  if (!executable || !existsSync(executable)) {
    return undefined;
  }

  return executable;
}

interface ResolvedBuildOptions {
  readonly platform: typeof BuildPlatform.Type;
  readonly target: string;
  readonly arch: typeof BuildArch.Type;
  readonly version: string | undefined;
  readonly outputDir: string;
  readonly skipBuild: boolean;
  readonly keepStage: boolean;
  readonly signed: boolean;
  readonly verbose: boolean;
  readonly mockUpdates: boolean;
  readonly mockUpdateServerPort: string | undefined;
}

interface StagePackageJson {
  readonly djlComputerBuild?: "cua-qa";
  readonly name: string;
  readonly version: string;
  readonly buildVersion: string;
  readonly djlCommitHash: string;
  readonly private: true;
  readonly description: string;
  readonly author: string;
  readonly main: string;
  readonly build: Record<string, unknown>;
  readonly dependencies: Record<string, unknown>;
  readonly devDependencies: {
    readonly electron: string;
  };
  readonly overrides: Record<string, unknown>;
}

const AzureTrustedSigningOptionsConfig = Config.all({
  publisherName: Config.string("AZURE_TRUSTED_SIGNING_PUBLISHER_NAME"),
  endpoint: Config.string("AZURE_TRUSTED_SIGNING_ENDPOINT"),
  certificateProfileName: Config.string("AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME"),
  codeSigningAccountName: Config.string("AZURE_TRUSTED_SIGNING_ACCOUNT_NAME"),
  fileDigest: Config.string("AZURE_TRUSTED_SIGNING_FILE_DIGEST").pipe(Config.withDefault("SHA256")),
  timestampDigest: Config.string("AZURE_TRUSTED_SIGNING_TIMESTAMP_DIGEST").pipe(
    Config.withDefault("SHA256"),
  ),
  timestampRfc3161: Config.string("AZURE_TRUSTED_SIGNING_TIMESTAMP_RFC3161").pipe(
    Config.withDefault("http://timestamp.acs.microsoft.com"),
  ),
});

const BuildEnvConfig = Config.all({
  platform: Config.schema(BuildPlatform, "DJL_DESKTOP_PLATFORM").pipe(Config.option),
  target: Config.string("DJL_DESKTOP_TARGET").pipe(Config.option),
  arch: Config.schema(BuildArch, "DJL_DESKTOP_ARCH").pipe(Config.option),
  version: Config.string("DJL_DESKTOP_VERSION").pipe(Config.option),
  outputDir: Config.string("DJL_DESKTOP_OUTPUT_DIR").pipe(Config.option),
  skipBuild: Config.string("DJL_DESKTOP_SKIP_BUILD").pipe(Config.option),
  keepStage: Config.string("DJL_DESKTOP_KEEP_STAGE").pipe(Config.option),
  signed: Config.string("DJL_DESKTOP_SIGNED").pipe(Config.option),
  verbose: Config.string("DJL_DESKTOP_VERBOSE").pipe(Config.option),
  mockUpdates: Config.string("DJL_DESKTOP_MOCK_UPDATES").pipe(Config.option),
  mockUpdateServerPort: Config.string("DJL_DESKTOP_MOCK_UPDATE_SERVER_PORT").pipe(Config.option),
});

const resolveBooleanFlag = (flag: Option.Option<boolean>, envValue: boolean) =>
  Option.getOrElse(flag, () => envValue);
const mergeOptions = <A>(a: Option.Option<A>, b: Option.Option<A>, defaultValue: A) =>
  Option.getOrElse(a, () => Option.getOrElse(b, () => defaultValue));
const resolveBooleanEnv = (name: string, value: Option.Option<string>) =>
  Effect.try({
    try: () =>
      Option.match(value, {
        onNone: () => false,
        onSome: (rawValue) => parseBooleanEnvValue(name, rawValue),
      }),
    catch: (cause) =>
      new BuildScriptError({
        message: cause instanceof Error ? cause.message : `Could not parse ${name}.`,
        cause,
      }),
  });

export const resolveBuildOptions = Effect.fn("resolveBuildOptions")(function* (
  input: BuildCliInput,
) {
  const path = yield* Path.Path;
  const repoRoot = yield* RepoRoot;
  const env = yield* BuildEnvConfig.asEffect();

  const platform = mergeOptions(
    input.platform,
    env.platform,
    detectHostBuildPlatform(process.platform),
  );

  if (!platform) {
    return yield* new BuildScriptError({
      message: `Unsupported host platform '${process.platform}'.`,
    });
  }

  const target = mergeOptions(input.target, env.target, PLATFORM_CONFIG[platform].defaultTarget);
  const arch = mergeOptions(input.arch, env.arch, getDefaultArch(platform));
  const version = mergeOptions(input.buildVersion, env.version, undefined);
  const envSkipBuild = yield* resolveBooleanEnv("DJL_DESKTOP_SKIP_BUILD", env.skipBuild);
  const envKeepStage = yield* resolveBooleanEnv("DJL_DESKTOP_KEEP_STAGE", env.keepStage);
  const envSigned = yield* resolveBooleanEnv("DJL_DESKTOP_SIGNED", env.signed);
  const envVerbose = yield* resolveBooleanEnv("DJL_DESKTOP_VERBOSE", env.verbose);
  const envMockUpdates = yield* resolveBooleanEnv("DJL_DESKTOP_MOCK_UPDATES", env.mockUpdates);
  const releaseDir = resolveBooleanFlag(input.mockUpdates, envMockUpdates)
    ? "release-mock"
    : "release";
  const outputDir = path.resolve(
    repoRoot,
    mergeOptions(input.outputDir, env.outputDir, releaseDir),
  );

  const skipBuild = resolveBooleanFlag(input.skipBuild, envSkipBuild);
  const keepStage = resolveBooleanFlag(input.keepStage, envKeepStage);
  const signed = resolveBooleanFlag(input.signed, envSigned);
  const verbose = resolveBooleanFlag(input.verbose, envVerbose);
  const mockUpdates = resolveBooleanFlag(input.mockUpdates, envMockUpdates);
  const mockUpdateServerPort = mergeOptions(
    input.mockUpdateServerPort,
    env.mockUpdateServerPort,
    undefined,
  );

  return {
    platform,
    target,
    arch,
    version,
    outputDir,
    skipBuild,
    keepStage,
    signed,
    verbose,
    mockUpdates,
    mockUpdateServerPort,
  } satisfies ResolvedBuildOptions;
});

const commandOutputOptions = (verbose: boolean) =>
  ({
    stdout: verbose ? "inherit" : "ignore",
    stderr: "inherit",
  }) as const;

const runCommand = Effect.fn("runCommand")(function* (command: ChildProcess.Command) {
  const commandSpawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* commandSpawner.spawn(command);
  const exitCode = yield* child.exitCode;

  if (exitCode !== 0) {
    return yield* new BuildScriptError({
      message: `Command exited with non-zero exit code (${exitCode})`,
    });
  }
});

function generateMacIconSet(
  sourcePng: string,
  targetIcns: string,
  tmpRoot: string,
  path: Path.Path,
  verbose: boolean,
) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const iconsetDir = path.join(tmpRoot, "icon.iconset");
    yield* fs.makeDirectory(iconsetDir, { recursive: true });

    const iconSizes = [16, 32, 128, 256, 512] as const;
    for (const size of iconSizes) {
      yield* runCommand(
        ChildProcess.make({
          ...commandOutputOptions(verbose),
        })`sips -z ${size} ${size} ${sourcePng} --out ${path.join(iconsetDir, `icon_${size}x${size}.png`)}`,
      );

      const retinaSize = size * 2;
      yield* runCommand(
        ChildProcess.make({
          ...commandOutputOptions(verbose),
        })`sips -z ${retinaSize} ${retinaSize} ${sourcePng} --out ${path.join(iconsetDir, `icon_${size}x${size}@2x.png`)}`,
      );
    }

    yield* runCommand(
      ChildProcess.make({
        ...commandOutputOptions(verbose),
      })`iconutil -c icns ${iconsetDir} -o ${targetIcns}`,
    );
  });
}

function stageMacIcons(stageResourcesDir: string, verbose: boolean) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const modernIconSource = yield* ProductionMacIconSource;
    if (!(yield* fs.exists(modernIconSource))) {
      return yield* new BuildScriptError({
        message: `Production macOS icon source is missing at ${modernIconSource}`,
      });
    }
    const legacyIconSource = yield* ProductionMacLegacyIconSource;
    if (!(yield* fs.exists(legacyIconSource))) {
      return yield* new BuildScriptError({
        message: `Production legacy macOS icon source is missing at ${legacyIconSource}`,
      });
    }

    const tmpRoot = yield* fs.makeTempDirectoryScoped({
      prefix: "djl-icon-build-",
    });

    const iconPngPath = path.join(stageResourcesDir, "icon.png");
    const iconIcnsPath = path.join(stageResourcesDir, "icon.icns");
    const dockIconPngPath = path.join(stageResourcesDir, "dock-icon.png");

    yield* runCommand(
      ChildProcess.make({
        ...commandOutputOptions(verbose),
      })`sips -z 512 512 ${modernIconSource} --out ${iconPngPath}`,
    );

    // The solid ICNS is the bundle icon on every macOS release; Icon Composer glass alters the mark.
    yield* runCommand(
      ChildProcess.make({
        ...commandOutputOptions(verbose),
      })`sips -z 1024 1024 ${legacyIconSource} --out ${dockIconPngPath}`,
    );

    yield* generateMacIconSet(legacyIconSource, iconIcnsPath, tmpRoot, path, verbose);
  });
}

function stageLinuxIcons(stageResourcesDir: string) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const iconSource = yield* ProductionLinuxIconSource;
    if (!(yield* fs.exists(iconSource))) {
      return yield* new BuildScriptError({
        message: `Production icon source is missing at ${iconSource}`,
      });
    }

    const iconPath = path.join(stageResourcesDir, "icon.png");
    yield* fs.copyFile(iconSource, iconPath);
  });
}

function stageWindowsIcons(stageResourcesDir: string) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const iconSource = yield* ProductionWindowsIconSource;
    if (!(yield* fs.exists(iconSource))) {
      return yield* new BuildScriptError({
        message: `Production Windows icon source is missing at ${iconSource}`,
      });
    }

    const iconPath = path.join(stageResourcesDir, "icon.ico");
    yield* fs.copyFile(iconSource, iconPath);
  });
}

function validateBundledClientAssets(clientDir: string) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const indexPath = path.join(clientDir, "index.html");
    const indexHtml = yield* fs.readFileString(indexPath);
    const refs = [...indexHtml.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)]
      .map((match) => match[1])
      .filter((value): value is string => value !== undefined);
    const missing: string[] = [];

    for (const ref of refs) {
      const normalizedRef = ref.split("#")[0]?.split("?")[0] ?? "";
      if (!normalizedRef) continue;
      if (normalizedRef.startsWith("http://") || normalizedRef.startsWith("https://")) continue;
      if (normalizedRef.startsWith("data:") || normalizedRef.startsWith("mailto:")) continue;

      const ext = path.extname(normalizedRef);
      if (!ext) continue;

      const relativePath = normalizedRef.replace(/^\/+/, "");
      const assetPath = path.join(clientDir, relativePath);
      if (!(yield* fs.exists(assetPath))) {
        missing.push(normalizedRef);
      }
    }

    if (missing.length > 0) {
      const preview = missing.slice(0, 6).join(", ");
      const suffix = missing.length > 6 ? ` (+${missing.length - 6} more)` : "";
      return yield* new BuildScriptError({
        message: `Bundled client references missing files in ${indexPath}: ${preview}${suffix}. Rebuild web/server artifacts.`,
      });
    }
  });
}

const verifyStagedNodePty = Effect.fn("verifyStagedNodePty")(function* (
  stageAppDir: string,
  verbose: boolean,
) {
  const smokeScript = yield* NodePtySmokeScript;
  yield* Effect.log("[desktop-artifact] Verifying staged node-pty native PTY...");
  yield* runCommand(
    ChildProcess.make({
      cwd: stageAppDir,
      env: {
        ...process.env,
        DJL_NODE_PTY_SMOKE_REQUIRE_ROOT: stageAppDir,
      },
      ...commandOutputOptions(verbose),
      shell: process.platform === "win32",
    })`node ${smokeScript}`,
  );
});

const createBuildConfig = Effect.fn("createBuildConfig")(function* (
  platform: typeof BuildPlatform.Type,
  target: string,
  productName: string,
  signed: boolean,
  mockUpdates: boolean,
  mockUpdateServerPort: string | undefined,
) {
  const configuredRemoteRelayUrl = process.env.DJL_REMOTE_RELAY_URL?.trim();
  if (configuredRemoteRelayUrl) {
    try {
      const parsed = new URL(configuredRemoteRelayUrl);
      if (
        (parsed.protocol !== "wss:" && parsed.protocol !== "ws:") ||
        parsed.username ||
        parsed.password ||
        parsed.search ||
        parsed.hash
      ) {
        throw new Error(
          "Relay URLs must use ws/wss and may not contain credentials or query data.",
        );
      }
    } catch (cause) {
      return yield* new BuildScriptError({
        message: "DJL_REMOTE_RELAY_URL is not a safe WebSocket relay URL.",
        cause,
      });
    }
  }
  let configuredStatsUrl: string | null;
  try {
    configuredStatsUrl = validateDesktopStatsUrl(process.env.DJL_STATS_URL);
  } catch (cause) {
    return yield* new BuildScriptError({
      message: "DJL_STATS_URL is not a safe HTTPS stats URL.",
      cause,
    });
  }
  const extraMetadata: Record<string, string> = {
    ...(configuredRemoteRelayUrl ? { djlRemoteRelayUrl: configuredRemoteRelayUrl } : {}),
    ...(configuredStatsUrl ? { djlStatsUrl: configuredStatsUrl } : {}),
  };

  const buildConfig: Record<string, unknown> = {
    appId: DJL_PRODUCTION_BUNDLE_ID,
    productName,
    artifactName: "DJL-${version}-${arch}.${ext}",
    // Runtime dependencies ship compatible N-API/prebuilt binaries. Rebuilding
    // every transitive native package makes Windows releases require a local
    // Visual Studio toolchain and can replace those verified prebuilds.
    npmRebuild: false,
    directories: {
      buildResources: "apps/desktop/resources",
    },
    ...(Object.keys(extraMetadata).length > 0 ? { extraMetadata } : {}),
  };
  const publishConfig = resolveDesktopPublishConfig({
    configuredUpdateBaseUrl:
      process.env.DJL_DESKTOP_UPDATE_BASE_URL ?? process.env.DJL_DESKTOP_UPDATE_URL,
    configuredRepository: process.env.DJL_DESKTOP_UPDATE_REPOSITORY,
    githubRepository: process.env.GITHUB_REPOSITORY,
    packageRepository: serverPackageJson.repository,
  });
  if (publishConfig) {
    buildConfig.publish = [publishConfig];
  } else if (mockUpdates) {
    buildConfig.publish = [
      {
        provider: "generic",
        url: `http://localhost:${mockUpdateServerPort ?? 3000}`,
      },
    ];
  }

  const windowsAzureSignOptions =
    platform === "win" && signed ? yield* AzureTrustedSigningOptionsConfig : undefined;
  const macAfterSignHook =
    platform === "mac" && signed
      ? join(yield* RepoRoot, "scripts", "notarize-macos-after-sign.cjs")
      : undefined;
  const windowsAfterPackHook =
    platform === "win" ? join(yield* RepoRoot, "scripts", "windows-after-pack.cjs") : undefined;

  const platformBuildConfigInput = {
    platform,
    target,
    signed,
    ...(platform === "mac" && !signed ? { macIdentity: "-" } : {}),
    ...(macAfterSignHook ? { macAfterSignHook } : {}),
    ...(windowsAfterPackHook ? { windowsAfterPackHook } : {}),
    ...(windowsAzureSignOptions ? { windowsAzureSignOptions } : {}),
  } as const;

  Object.assign(buildConfig, createDesktopPlatformBuildConfig(platformBuildConfigInput));

  return buildConfig;
});

const assertPlatformBuildResources = Effect.fn("assertPlatformBuildResources")(function* (
  platform: typeof BuildPlatform.Type,
  stageResourcesDir: string,
  verbose: boolean,
) {
  if (platform === "mac") {
    yield* stageMacIcons(stageResourcesDir, verbose);
    return;
  }

  if (platform === "linux") {
    yield* stageLinuxIcons(stageResourcesDir);
    return;
  }

  if (platform === "win") {
    yield* stageWindowsIcons(stageResourcesDir);
    return;
  }
});

const buildDesktopArtifact = Effect.fn("buildDesktopArtifact")(function* (
  options: ResolvedBuildOptions,
) {
  const repoRoot = yield* RepoRoot;
  const path = yield* Path.Path;
  const fs = yield* FileSystem.FileSystem;

  const platformConfig = PLATFORM_CONFIG[options.platform];
  if (!platformConfig) {
    return yield* new BuildScriptError({
      message: `Unsupported platform '${options.platform}'.`,
    });
  }
  const nativeBuildHostIssue = validateDesktopNativeBuildHost({
    platform: options.platform,
    arch: options.arch,
    hostPlatform: process.platform,
    hostArch: process.arch,
  });
  if (nativeBuildHostIssue) {
    return yield* new BuildScriptError({
      message: nativeBuildHostIssue,
    });
  }

  const electronVersion = desktopPackageJson.dependencies.electron;

  const serverDependencies = serverPackageJson.dependencies;
  if (!serverDependencies || Object.keys(serverDependencies).length === 0) {
    return yield* new BuildScriptError({
      message: "Could not resolve production dependencies from apps/server/package.json.",
    });
  }

  const resolvedOverrides = yield* Effect.try({
    try: () =>
      resolveCatalogDependencies(
        rootPackageJson.overrides,
        rootPackageJson.workspaces.catalog,
        "apps/desktop",
      ),
    catch: (cause) =>
      new BuildScriptError({
        message: "Could not resolve overrides from package.json.",
        cause,
      }),
  });

  const resolvedServerDependencies = yield* Effect.try({
    try: () =>
      resolveCatalogDependencies(
        omitBundledWorkspaceDependencies(serverDependencies),
        rootPackageJson.workspaces.catalog,
        "apps/server",
      ),
    catch: (cause) =>
      new BuildScriptError({
        message: "Could not resolve production dependencies from apps/server/package.json.",
        cause,
      }),
  });
  const resolvedDesktopRuntimeDependencies = yield* Effect.try({
    try: () =>
      resolveDesktopRuntimeDependencies(
        desktopPackageJson.dependencies,
        rootPackageJson.workspaces.catalog,
      ),
    catch: (cause) =>
      new BuildScriptError({
        message: "Could not resolve desktop runtime dependencies from apps/desktop/package.json.",
        cause,
      }),
  });

  const appVersion = options.version ?? serverPackageJson.version;
  const commitHash = resolveGitCommitHash(repoRoot);
  const mkdir = options.keepStage ? fs.makeTempDirectory : fs.makeTempDirectoryScoped;
  const stageRoot = yield* mkdir({
    prefix: `djl-desktop-${options.platform}-stage-`,
  });

  const stageAppDir = path.join(stageRoot, "app");
  const stageResourcesDir = path.join(stageAppDir, "apps/desktop/resources");
  const distDirs = {
    desktopDist: path.join(repoRoot, "apps/desktop/dist-electron"),
    desktopResources: path.join(repoRoot, "apps/desktop/resources"),
    serverDist: path.join(repoRoot, "apps/server/dist"),
  };
  const bundledClientEntry = path.join(distDirs.serverDist, "client/index.html");

  // Signing credentials reach only the packaging and notarization steps that use them.
  const unsignedStepEnv = omitDesktopSigningSecrets(process.env);

  if (!options.skipBuild) {
    yield* Effect.log("[desktop-artifact] Building desktop/server/web artifacts...");
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        env: unsignedStepEnv,
        ...commandOutputOptions(options.verbose),
        // Windows needs shell mode to resolve .cmd shims (e.g. bun.cmd).
        shell: process.platform === "win32",
      })`bun run build:desktop`,
    );
  }

  for (const [label, dir] of Object.entries(distDirs)) {
    if (!(yield* fs.exists(dir))) {
      return yield* new BuildScriptError({
        message: `Missing ${label} at ${dir}. Run 'bun run build:desktop' first.`,
      });
    }
  }

  if (!(yield* fs.exists(bundledClientEntry))) {
    return yield* new BuildScriptError({
      message: `Missing bundled server client at ${bundledClientEntry}. Run 'bun run build:desktop' first.`,
    });
  }

  yield* validateBundledClientAssets(path.dirname(bundledClientEntry));

  yield* fs.makeDirectory(path.join(stageAppDir, "apps/desktop"), { recursive: true });
  yield* fs.makeDirectory(path.join(stageAppDir, "apps/server"), { recursive: true });

  yield* Effect.log("[desktop-artifact] Staging release app...");
  yield* fs.copy(distDirs.desktopDist, path.join(stageAppDir, "apps/desktop/dist-electron"));
  yield* fs.copy(distDirs.desktopResources, stageResourcesDir);
  yield* fs.copy(distDirs.serverDist, path.join(stageAppDir, "apps/server/dist"));

  // The published Linux server bundles' hashes and URLs, so "Install over SSH" works from the
  // packaged app (resolveServerBundle walks up from apps/server/dist to dist-bundles/).
  const serverBundleManifest = process.env.DJL_SERVER_BUNDLE_MANIFEST?.trim();
  if (serverBundleManifest) {
    const text = yield* fs.readFileString(serverBundleManifest);
    if (!isServerBundleManifest(text)) {
      return yield* new BuildScriptError({
        message: `Invalid server bundle manifest at ${serverBundleManifest}.`,
      });
    }
    const target = path.join(stageAppDir, "apps/server/dist-bundles", "server-bundles.json");
    yield* fs.makeDirectory(path.dirname(target), { recursive: true });
    yield* fs.writeFileString(target, text);
    yield* Effect.log(`[desktop-artifact] Shipping server bundle manifest ${serverBundleManifest}`);
  } else if (process.env.DJL_REQUIRE_SERVER_BUNDLE_MANIFEST === "1") {
    return yield* new BuildScriptError({
      message: "DJL_SERVER_BUNDLE_MANIFEST is required for this build but was not set.",
    });
  }

  yield* assertPlatformBuildResources(options.platform, stageResourcesDir, options.verbose);

  const computerQaBuild = process.env.DJL_DESKTOP_COMPUTER_QA === "1";
  if (computerQaBuild && (options.platform !== "mac" || options.signed || options.target !== "dir"))
    return yield* new BuildScriptError({
      message: "Computer QA builds require an unsigned macOS dir target.",
    });
  if (options.platform === "mac") {
    const provisioner = path.join(repoRoot, "apps/desktop/scripts/provision-cua-driver.mjs");
    const destination = path.join(stageResourcesDir, "cua-driver");
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        ...commandOutputOptions(options.verbose),
      })`node ${provisioner} --destination ${destination} --platform darwin --arch ${options.arch}`,
    );
    // Outside stageResourcesDir, which is also copied into app.asar below.
    const agentDesktopProvisioner = path.join(
      repoRoot,
      "apps/desktop/scripts/provision-agent-desktop.mjs",
    );
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        ...commandOutputOptions(options.verbose),
      })`node ${agentDesktopProvisioner} --destination ${path.join(stageRoot, "agent-desktop")} --arch ${options.arch}`,
    );
    const helperBuilder = path.join(repoRoot, "apps/desktop/scripts/build-appsnap-helper.mjs");
    const helper = path.join(stageRoot, "appsnap/djl-appsnap-helper");
    yield* fs.makeDirectory(path.dirname(helper), { recursive: true });
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        ...commandOutputOptions(options.verbose),
      })`node ${helperBuilder} --arch ${options.arch} --output ${helper}`,
    );
    const dictationHelperBuilder = path.join(
      repoRoot,
      "apps/desktop/scripts/build-dictation-helper.mjs",
    );
    const dictationHelper = path.join(stageRoot, "dictation/djl-dictation-helper");
    yield* fs.makeDirectory(path.dirname(dictationHelper), { recursive: true });
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        ...commandOutputOptions(options.verbose),
      })`node ${dictationHelperBuilder} --arch ${options.arch} --output ${dictationHelper}`,
    );
    const windowMaterialBuilder = path.join(
      repoRoot,
      "apps/desktop/scripts/build-window-material-addon.mjs",
    );
    const windowMaterialAddon = path.join(stageRoot, "window-material/djl-window-material.node");
    yield* fs.makeDirectory(path.dirname(windowMaterialAddon), { recursive: true });
    yield* runCommand(
      ChildProcess.make({
        cwd: repoRoot,
        ...commandOutputOptions(options.verbose),
      })`node ${windowMaterialBuilder} --arch ${options.arch} --output ${windowMaterialAddon}`,
    );
  }

  // electron-builder is filtering out stageResourcesDir directory in the AppImage for production
  yield* fs.copy(stageResourcesDir, path.join(stageAppDir, "apps/desktop/prod-resources"));

  const computerUseResources = yield* Effect.try({
    try: () =>
      stageDesktopComputerUse({
        platform: options.platform,
        arch: options.arch,
        root: path.join(stageRoot, "computer-use"),
        repoRoot,
      }),
    catch: (cause) =>
      new BuildScriptError({ message: "Native computer-use helper staging failed.", cause }),
  });
  const desktopBuildConfig = yield* createBuildConfig(
    options.platform,
    options.target,
    desktopPackageJson.productName ?? "DJL",
    options.signed,
    options.mockUpdates,
    options.mockUpdateServerPort,
  );
  desktopBuildConfig.extraResources = [
    ...(Array.isArray(desktopBuildConfig.extraResources) ? desktopBuildConfig.extraResources : []),
    ...multiPostExtraResources(repoRoot),
    ...starterSkillsExtraResources(repoRoot),
    // The MIT and upstream licences must travel with every copy of the app.
    { from: path.join(repoRoot, "LICENSE"), to: "legal/LICENSE" },
    { from: path.join(repoRoot, "THIRD_PARTY_NOTICES.md"), to: "legal/THIRD_PARTY_NOTICES.md" },
    { from: path.join(repoRoot, "docs/licenses"), to: "legal/licenses", filter: ["**/*"] },
  ];
  if (options.platform === "mac") {
    desktopBuildConfig.extraResources = [
      ...(Array.isArray(desktopBuildConfig.extraResources)
        ? desktopBuildConfig.extraResources
        : []),
      { from: path.join(stageResourcesDir, "cua-driver"), to: "cua-driver", filter: ["**/*"] },
      { from: path.join(stageRoot, "agent-desktop"), to: "agent-desktop", filter: ["**/*"] },
    ];
    desktopBuildConfig.extraFiles = [
      {
        from: path.join(stageRoot, "appsnap/djl-appsnap-helper"),
        to: "Helpers/djl-appsnap-helper",
      },
      {
        from: path.join(stageRoot, "dictation/djl-dictation-helper"),
        to: "Helpers/djl-dictation-helper",
      },
      // Loaded in-process by the main process (see loadWindowMaterialAddon).
      {
        from: path.join(stageRoot, "window-material/djl-window-material.node"),
        to: "Frameworks/djl-window-material.node",
      },
    ];
  }
  if (computerQaBuild) {
    desktopBuildConfig.appId = COMPUTER_QA_BUILD.bundleId;
    desktopBuildConfig.productName = COMPUTER_QA_BUILD.displayName;
    desktopBuildConfig.protocols = [];
    delete desktopBuildConfig.publish;
  }
  const mediaRoot = path.join(stageRoot, "media");
  const mediaTargets = yield* Effect.tryPromise({
    try: () =>
      stageDesktopMedia({
        platform: options.platform,
        arch: options.arch,
        mediaRoot,
        cacheDir: path.join(repoRoot, ".cache/djl/media-tools"),
      }),
    catch: (cause) =>
      new BuildScriptError({
        message: "Pinned desktop media staging or native encode/probe verification failed.",
        cause,
      }),
  });
  if (mediaTargets.length) {
    desktopBuildConfig.extraResources = [
      ...(Array.isArray(desktopBuildConfig.extraResources)
        ? desktopBuildConfig.extraResources
        : []),
      { from: mediaRoot, to: "media", filter: ["**/*"] },
    ];
  }
  if (computerUseResources) {
    desktopBuildConfig.extraResources = [
      ...(Array.isArray(desktopBuildConfig.extraResources)
        ? desktopBuildConfig.extraResources
        : []),
      ...computerUseResources,
    ];
  }
  const stagePackageJson: StagePackageJson = {
    name: "djl-desktop",
    version: appVersion,
    buildVersion: appVersion,
    djlCommitHash: commitHash,
    ...(computerQaBuild ? { djlComputerBuild: COMPUTER_QA_BUILD.marker } : {}),
    private: true,
    description: "DJL desktop build",
    author: "Anthony Su",
    main: "apps/desktop/dist-electron/main.js",
    build: desktopBuildConfig,
    dependencies: {
      ...resolvedServerDependencies,
      ...resolvedDesktopRuntimeDependencies,
    },
    devDependencies: {
      electron: electronVersion,
    },
    overrides: {
      ...DESKTOP_STAGE_DEPENDENCY_OVERRIDES,
      ...resolvedOverrides,
    },
  };

  const stagePackageJsonString = yield* encodeJsonString(stagePackageJson);
  yield* fs.writeFileString(path.join(stageAppDir, "package.json"), `${stagePackageJsonString}\n`);

  // The stage installs the graph bun.lock already resolved; nothing is re-resolved at build time.
  const stageLock = yield* Effect.try({
    try: () =>
      deriveDesktopStageLock({
        workspaceLock: parseBunLock(readFileSync(path.join(repoRoot, "bun.lock"), "utf8")),
        overrideLock: parseBunLock(
          readFileSync(path.join(repoRoot, DESKTOP_STAGE_OVERRIDE_LOCK_PATH), "utf8"),
        ),
        stage: stagePackageJson,
        dependencyOwners: {
          ...Object.fromEntries(
            Object.keys(serverDependencies).map((name) => [name, serverPackageJson.name]),
          ),
          ...Object.fromEntries(
            Object.keys(desktopPackageJson.dependencies).map((name) => [
              name,
              desktopPackageJson.name,
            ]),
          ),
        },
        pinnedOverrides: DESKTOP_STAGE_DEPENDENCY_OVERRIDES,
      }),
    catch: (cause) =>
      new BuildScriptError({
        message: "Could not lock staged production dependencies to bun.lock.",
        cause,
      }),
  });
  const stageLockString = yield* encodeJsonString(stageLock);
  yield* fs.writeFileString(path.join(stageAppDir, "bun.lock"), `${stageLockString}\n`);

  const stageInstallArgs = resolveDesktopStageInstallArgs({
    platform: options.platform,
    arch: options.arch,
  });
  yield* Effect.log(
    `[desktop-artifact] Installing staged production dependencies for ${options.platform}/${options.arch}...`,
  );
  yield* runCommand(
    ChildProcess.make("bun", stageInstallArgs, {
      cwd: stageAppDir,
      env: unsignedStepEnv,
      ...commandOutputOptions(options.verbose),
      // Windows needs shell mode to resolve .cmd shims (e.g. bun.cmd).
      shell: process.platform === "win32",
    }),
  );

  yield* Effect.sync(() =>
    ensureDesktopStageExecutableHelpers({
      stageAppDir,
      platform: options.platform,
      arch: options.arch,
    }),
  );

  const { removedBytes } = yield* Effect.try({
    try: () =>
      pruneDesktopStageUnusedPaths({
        stageAppDir,
        platform: options.platform,
        arch: options.arch,
      }),
    catch: (cause) =>
      new BuildScriptError({
        message: "Could not remove files the target never loads from the staged app.",
        cause,
      }),
  });
  yield* Effect.log(
    `[desktop-artifact] Removed ${Math.round(removedBytes / 1_000_000)} MB the target never loads.`,
  );

  yield* Effect.try({
    try: () =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: options.platform,
        arch: options.arch,
      }),
    catch: (cause) =>
      new BuildScriptError({
        message: "Staged production dependencies failed target architecture verification.",
        cause,
      }),
  });

  if (options.platform === "linux") {
    yield* verifyStagedNodePty(stageAppDir, options.verbose);
  }

  const buildEnv: NodeJS.ProcessEnv = {
    ...process.env,
  };
  for (const [key, value] of Object.entries(buildEnv)) {
    if (value === "") {
      delete buildEnv[key];
    }
  }
  if (!options.signed) {
    buildEnv.CSC_IDENTITY_AUTO_DISCOVERY = "false";
    delete buildEnv.CSC_LINK;
    delete buildEnv.CSC_KEY_PASSWORD;
    delete buildEnv.APPLE_API_KEY;
    delete buildEnv.APPLE_API_KEY_ID;
    delete buildEnv.APPLE_API_ISSUER;
  }

  if (process.platform === "win32") {
    const python = resolvePythonForNodeGyp();
    if (python) {
      buildEnv.PYTHON = python;
      buildEnv.npm_config_python = python;
    }
    buildEnv.npm_config_msvs_version = buildEnv.npm_config_msvs_version ?? "2022";
    buildEnv.GYP_MSVS_VERSION = buildEnv.GYP_MSVS_VERSION ?? "2022";
  }

  yield* Effect.log(
    `[desktop-artifact] Building ${options.platform}/${options.target} (arch=${options.arch}, version=${appVersion})...`,
  );
  // The packager is the exact version bun.lock pins, never one downloaded at build time.
  const electronBuilderCli = createRequire(import.meta.url).resolve("electron-builder/cli.js");
  yield* runCommand(
    ChildProcess.make(
      process.execPath,
      [electronBuilderCli, platformConfig.cliFlag, `--${options.arch}`, "--publish", "never"],
      {
        cwd: stageAppDir,
        env: buildEnv,
        ...commandOutputOptions(options.verbose),
      },
    ),
  );

  const stageDistDir = path.join(stageAppDir, "dist");
  if (!(yield* fs.exists(stageDistDir))) {
    return yield* new BuildScriptError({
      message: `Build completed but dist directory was not found at ${stageDistDir}`,
    });
  }

  yield* Effect.try({
    try: () => {
      const roots = findPackagedMultiPostRoots(
        stageDistDir,
        computerQaBuild ? COMPUTER_QA_BUILD.displayName : "DJL",
      );
      if (roots.length !== 1)
        throw new Error(
          `Expected one packaged MultiPost resource directory, received ${roots.length}.`,
        );
      verifyMultiPostResources(roots[0]!);
    },
    catch: (cause) =>
      new BuildScriptError({
        message: "Packaged MultiPost Skills or licenses are missing or changed.",
        cause,
      }),
  });

  yield* Effect.try({
    try: () => {
      const roots = findPackagedStarterSkillsRoots(
        stageDistDir,
        computerQaBuild ? COMPUTER_QA_BUILD.displayName : "DJL",
      );
      if (roots.length !== 1)
        throw new Error(
          `Expected one packaged starter skills directory, received ${roots.length}.`,
        );
      verifyStarterSkillsResources(roots[0]!, repoRoot);
    },
    catch: (cause) =>
      new BuildScriptError({
        message: "Packaged starter skills or their licenses are missing or changed.",
        cause,
      }),
  });

  if (options.platform === "mac") {
    yield* Effect.tryPromise({
      try: async () => {
        const root = path.join(
          stageDistDir,
          macPackagedAppDirectory(options.arch),
          `${computerQaBuild ? COMPUTER_QA_BUILD.displayName : "DJL"}.app`,
          "Contents",
          "Resources",
          "cua-driver",
        );
        await verifyPackagedCua(
          root,
          cuaRelease,
          options.arch === "universal" ? ["arm64", "x64"] : [options.arch],
        );
      },
      catch: (cause) =>
        new BuildScriptError({
          message: "Packaged Cua signature or executable-code provenance verification failed.",
          cause,
        }),
    });
  }

  if (computerUseResources) {
    yield* Effect.try({
      try: () => {
        const roots = findPackagedComputerUseRoots(
          stageDistDir,
          computerQaBuild ? COMPUTER_QA_BUILD.displayName : "DJL",
        );
        if (roots.length !== 1)
          throw new Error(
            `Expected one packaged computer-use resource directory, received ${roots.length}.`,
          );
        verifyDesktopComputerUse({
          root: roots[0]!,
          arch: options.arch,
          repoRoot,
          packaged: true,
          signed: options.signed,
        });
      },
      catch: (cause) =>
        new BuildScriptError({
          message: "Packaged native computer-use helper verification failed.",
          cause,
        }),
    });
  }

  if (mediaTargets.length) {
    yield* Effect.tryPromise({
      try: async () => {
        const roots = findPackagedMediaRoots(
          stageDistDir,
          computerQaBuild ? COMPUTER_QA_BUILD.displayName : "DJL",
        );
        if (roots.length !== 1)
          throw new Error(
            `Expected exactly one packaged media resource directory, received ${roots.length}.`,
          );
        for (const target of mediaTargets) {
          await verifyDesktopMedia(roots[0]!, target, true);
          if (target === `${process.platform}-${process.arch}`) {
            const smoke = await smokeDesktopMedia(roots[0]!, target);
            console.log(`[desktop-artifact] Packaged media smoke: ${JSON.stringify(smoke)}`);
          }
        }
      },
      catch: (cause) =>
        new BuildScriptError({
          message:
            "Packaged desktop media failed architecture/provenance or native encode/probe verification.",
          cause,
        }),
    });
  }

  const publishConfigs = desktopBuildConfig.publish;
  const primaryPublishConfig = Array.isArray(publishConfigs) ? publishConfigs[0] : undefined;
  if (
    primaryPublishConfig &&
    typeof primaryPublishConfig === "object" &&
    "provider" in primaryPublishConfig &&
    primaryPublishConfig.provider === "generic" &&
    "url" in primaryPublishConfig &&
    typeof primaryPublishConfig.url === "string" &&
    options.platform !== "linux"
  ) {
    yield* Effect.try({
      try: () => {
        const updateConfigs = findPackagedDesktopUpdateConfigs(stageDistDir);
        if (updateConfigs.length !== 1 || !updateConfigs[0]) {
          throw new Error(
            `Expected one packaged app-update.yml, found ${updateConfigs.length}: ${updateConfigs.join(", ")}`,
          );
        }
        assertPackagedDesktopUpdateConfig(
          readFileSync(updateConfigs[0], "utf8"),
          primaryPublishConfig.url,
        );
      },
      catch: (cause) =>
        new BuildScriptError({
          message: "Packaged desktop updater configuration verification failed.",
          cause,
        }),
    });
  }

  if (options.platform === "win" && options.signed && desktopBuildConfig.publish) {
    const publisherName = (
      desktopBuildConfig.win as { azureSignOptions?: { publisherName?: string } } | undefined
    )?.azureSignOptions?.publisherName;
    yield* Effect.tryPromise({
      try: async () => {
        const updateConfigs = findPackagedDesktopUpdateConfigs(stageDistDir);
        if (updateConfigs.length !== 1 || !updateConfigs[0] || !publisherName) {
          throw new Error(
            `Expected one packaged app-update.yml and a configured publisher, found ${updateConfigs.length} and "${publisherName ?? ""}".`,
          );
        }
        assertPackagedWindowsUpdatePublisher(readFileSync(updateConfigs[0], "utf8"), publisherName);
        // The installed app decides whether to accept the next update with this same check, so a
        // publisher the installer's own signature does not satisfy must never ship.
        if (process.platform === "win32" && options.target === "nsis") {
          const installer = path.join(stageDistDir, `DJL-${appVersion}-${options.arch}.exe`);
          // Loaded by path: the desktop sources are outside this TypeScript project.
          const { verifyWindowsUpdateCodeSignature } = (await import(
            pathToFileURL(path.join(repoRoot, "apps/desktop/src/electronUpdaterSecurity.ts")).href
          )) as {
            verifyWindowsUpdateCodeSignature: (
              publisherNames: string[],
              file: string,
            ) => Promise<string | null>;
          };
          const mismatch = await verifyWindowsUpdateCodeSignature([publisherName], installer);
          if (mismatch !== null) {
            throw new Error(`The packaged updater would reject this installer: ${mismatch}`);
          }
        }
      },
      catch: (cause) =>
        new BuildScriptError({
          message: "Packaged Windows update publisher verification failed.",
          cause,
        }),
    });
  }

  if (options.platform === "mac" && !computerQaBuild) {
    yield* Effect.log("[desktop-artifact] Repacking and validating macOS update zip...");
    const finalizedZip = yield* Effect.tryPromise({
      try: () =>
        finalizeMacUpdateZip({
          stageDistDir,
          verbose: options.verbose,
        }),
      catch: (cause) =>
        new BuildScriptError({
          message: "macOS update zip finalization failed.",
          cause,
        }),
    });
    if (finalizedZip.removedZipBlockmapPath) {
      yield* Effect.log(
        `[desktop-artifact] Removed stale macOS zip blockmap (${path.basename(finalizedZip.removedZipBlockmapPath)}).`,
      );
    }

    if (options.signed && options.target === "dmg") {
      const dmgPath = path.join(stageDistDir, `DJL-${appVersion}-${options.arch}.dmg`);
      if (!(yield* fs.exists(dmgPath))) {
        return yield* new BuildScriptError({
          message: `Signed macOS build did not produce the expected DMG at ${dmgPath}`,
        });
      }
      const dmgNotarizationScript = path.join(repoRoot, "scripts", "notarize-macos-dmg.cjs");
      yield* Effect.log(`[desktop-artifact] Notarizing and stapling ${path.basename(dmgPath)}...`);
      yield* runCommand(
        ChildProcess.make({
          cwd: repoRoot,
          env: buildEnv,
          ...commandOutputOptions(options.verbose),
        })`node ${dmgNotarizationScript} ${dmgPath}`,
      );

      yield* Effect.log(
        "[desktop-artifact] Regenerating final DMG blockmap and update metadata...",
      );
      yield* Effect.tryPromise({
        try: () => finalizeMacDmgUpdateMetadata({ stageDistDir, dmgPath }),
        catch: (cause) =>
          new BuildScriptError({
            message: "Final notarized DMG metadata regeneration failed.",
            cause,
          }),
      });
    }
  }

  const stageEntries = yield* fs.readDirectory(stageDistDir);
  yield* fs.makeDirectory(options.outputDir, { recursive: true });

  const copiedArtifacts: string[] = [];
  if (computerQaBuild) {
    const from = path.join(
      stageDistDir,
      macPackagedAppDirectory(options.arch),
      `${COMPUTER_QA_BUILD.displayName}.app`,
    );
    const to = path.join(options.outputDir, `${COMPUTER_QA_BUILD.displayName}.app`);
    yield* runCommand(
      ChildProcess.make({ ...commandOutputOptions(options.verbose) })`/usr/bin/ditto ${from} ${to}`,
    );
    copiedArtifacts.push(to);
  }

  for (const entry of stageEntries) {
    const from = path.join(stageDistDir, entry);
    const stat = yield* fs.stat(from).pipe(Effect.catch(() => Effect.succeed(null)));
    if (!stat || stat.type !== "File") continue;

    const to = path.join(options.outputDir, entry);
    yield* fs.copyFile(from, to);
    copiedArtifacts.push(to);
  }

  if (copiedArtifacts.length === 0) {
    return yield* new BuildScriptError({
      message: `Build completed but no files were produced in ${stageDistDir}`,
    });
  }

  yield* Effect.log("[desktop-artifact] Done. Artifacts:").pipe(
    Effect.annotateLogs({ artifacts: copiedArtifacts }),
  );
});

const buildDesktopArtifactCli = Command.make("build-desktop-artifact", {
  platform: Flag.choice("platform", BuildPlatform.literals).pipe(
    Flag.withDescription("Build platform (env: DJL_DESKTOP_PLATFORM)."),
    Flag.optional,
  ),
  target: Flag.string("target").pipe(
    Flag.withDescription(
      "Artifact target, for example dmg/AppImage/nsis (env: DJL_DESKTOP_TARGET).",
    ),
    Flag.optional,
  ),
  arch: Flag.choice("arch", BuildArch.literals).pipe(
    Flag.withDescription("Build arch, for example arm64/x64/universal (env: DJL_DESKTOP_ARCH)."),
    Flag.optional,
  ),
  buildVersion: Flag.string("build-version").pipe(
    Flag.withDescription("Artifact version metadata (env: DJL_DESKTOP_VERSION)."),
    Flag.optional,
  ),
  outputDir: Flag.string("output-dir").pipe(
    Flag.withDescription("Output directory for artifacts (env: DJL_DESKTOP_OUTPUT_DIR)."),
    Flag.optional,
  ),
  skipBuild: Flag.boolean("skip-build").pipe(
    Flag.withDescription(
      "Skip `bun run build:desktop` and use existing dist artifacts (env: DJL_DESKTOP_SKIP_BUILD).",
    ),
    Flag.optional,
  ),
  keepStage: Flag.boolean("keep-stage").pipe(
    Flag.withDescription("Keep temporary staging files (env: DJL_DESKTOP_KEEP_STAGE)."),
    Flag.optional,
  ),
  signed: Flag.boolean("signed").pipe(
    Flag.withDescription(
      "Enable signing/notarization discovery; Windows uses Azure Trusted Signing (env: DJL_DESKTOP_SIGNED).",
    ),
    Flag.optional,
  ),
  verbose: Flag.boolean("verbose").pipe(
    Flag.withDescription("Stream subprocess stdout (env: DJL_DESKTOP_VERBOSE)."),
    Flag.optional,
  ),
  mockUpdates: Flag.boolean("mock-updates").pipe(
    Flag.withDescription("Enable mock updates (env: DJL_DESKTOP_MOCK_UPDATES)."),
    Flag.optional,
  ),
  mockUpdateServerPort: Flag.string("mock-update-server-port").pipe(
    Flag.withDescription("Mock update server port (env: DJL_DESKTOP_MOCK_UPDATE_SERVER_PORT)."),
    Flag.optional,
  ),
}).pipe(
  Command.withDescription("Build a desktop artifact for DJL."),
  Command.withHandler((input) => Effect.flatMap(resolveBuildOptions(input), buildDesktopArtifact)),
);

const cliRuntimeLayer = Layer.mergeAll(Logger.layer([Logger.consolePretty()]), NodeServices.layer);

Command.run(buildDesktopArtifactCli, { version: "0.0.0" }).pipe(
  Effect.scoped,
  Effect.provide(cliRuntimeLayer),
  NodeRuntime.runMain,
);
