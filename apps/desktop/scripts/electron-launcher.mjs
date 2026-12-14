// This file mostly exists because we want dev mode to use the branded app name instead of "electron".

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { resolveAppDisplayName } from "@djl/shared/branding";
import { djlBundleId } from "@djl/shared/desktopIdentity";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);
// Same rule as the main process: a dev run can carry its own name (e.g. "DJL Work"), so a
// second dev app is told apart in the Dock and the menu bar.
const configuredDisplayName = process.env.DJL_DESKTOP_DISPLAY_NAME?.trim();
const APP_DISPLAY_NAME =
  isDevelopment && configuredDisplayName && configuredDisplayName.length <= 64
    ? configuredDisplayName
    : resolveAppDisplayName(isDevelopment);
const APP_BUNDLE_ID = djlBundleId(isDevelopment);
const LAUNCHER_VERSION = 5;
const MICROPHONE_USAGE_DESCRIPTION =
  "DJL needs microphone access so you can record voice notes and transcribe them into the chat composer.";
const SPEECH_RECOGNITION_USAGE_DESCRIPTION =
  "DJL uses on-device speech recognition to turn your voice notes into text.";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const desktopDir = resolve(__dirname, "..");

function setPlistString(plistPath, key, value) {
  const replaceResult = spawnSync("plutil", ["-replace", key, "-string", value, plistPath], {
    encoding: "utf8",
  });
  if (replaceResult.status === 0) {
    return;
  }

  const insertResult = spawnSync("plutil", ["-insert", key, "-string", value, plistPath], {
    encoding: "utf8",
  });
  if (insertResult.status === 0) {
    return;
  }

  const details = [replaceResult.stderr, insertResult.stderr].filter(Boolean).join("\n");
  throw new Error(`Failed to update plist key "${key}" at ${plistPath}: ${details}`.trim());
}

function patchMainBundleInfoPlist(appBundlePath, iconPath) {
  const infoPlistPath = join(appBundlePath, "Contents", "Info.plist");
  setPlistString(infoPlistPath, "CFBundleDisplayName", APP_DISPLAY_NAME);
  setPlistString(infoPlistPath, "CFBundleName", APP_DISPLAY_NAME);
  setPlistString(infoPlistPath, "CFBundleIdentifier", APP_BUNDLE_ID);
  setPlistString(infoPlistPath, "CFBundleIconFile", "icon.icns");
  setPlistString(infoPlistPath, "NSMicrophoneUsageDescription", MICROPHONE_USAGE_DESCRIPTION);
  setPlistString(
    infoPlistPath,
    "NSSpeechRecognitionUsageDescription",
    SPEECH_RECOGNITION_USAGE_DESCRIPTION,
  );

  const resourcesDir = join(appBundlePath, "Contents", "Resources");
  copyFileSync(iconPath, join(resourcesDir, "icon.icns"));
  copyFileSync(iconPath, join(resourcesDir, "electron.icns"));
}

function patchHelperBundleInfoPlists(appBundlePath) {
  const frameworksDir = join(appBundlePath, "Contents", "Frameworks");
  if (!existsSync(frameworksDir)) {
    return;
  }

  for (const entry of readdirSync(frameworksDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.endsWith(".app")) {
      continue;
    }
    if (!entry.name.startsWith("Electron Helper")) {
      continue;
    }

    const helperPlistPath = join(frameworksDir, entry.name, "Contents", "Info.plist");
    if (!existsSync(helperPlistPath)) {
      continue;
    }

    const suffix = entry.name.replace("Electron Helper", "").replace(".app", "").trim();
    const helperName = suffix
      ? `${APP_DISPLAY_NAME} Helper ${suffix}`
      : `${APP_DISPLAY_NAME} Helper`;
    const helperIdSuffix = suffix.replace(/[()]/g, "").trim().toLowerCase().replace(/\s+/g, "-");
    const helperBundleId = helperIdSuffix
      ? `${APP_BUNDLE_ID}.helper.${helperIdSuffix}`
      : `${APP_BUNDLE_ID}.helper`;

    setPlistString(helperPlistPath, "CFBundleDisplayName", helperName);
    setPlistString(helperPlistPath, "CFBundleName", helperName);
    setPlistString(helperPlistPath, "CFBundleIdentifier", helperBundleId);
  }
}

// Patching Info.plist breaks the copied Electron.app's signature, and macOS then refuses the
// microphone (and other privacy prompts) without asking. Re-sign the bundle ad hoc so its
// signature is valid again; the identifier comes from the patched CFBundleIdentifier.
export function signMacAppBundle(appBundlePath) {
  const result = spawnSync("codesign", ["--force", "--deep", "--sign", "-", appBundlePath], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`Failed to re-sign ${appBundlePath}: ${result.stderr ?? ""}`.trim());
  }
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

export function buildMacLauncherMetadata(input) {
  return {
    launcherVersion: LAUNCHER_VERSION,
    appDisplayName: input.appDisplayName,
    appBundleId: input.appBundleId,
    microphoneUsageDescription: input.microphoneUsageDescription,
    sourceAppBundlePath: input.sourceAppBundlePath,
    sourceAppMtimeMs: input.sourceAppMtimeMs,
    iconSha256: createHash("sha256").update(readFileSync(input.iconPath)).digest("hex"),
  };
}

function buildMacLauncher(electronBinaryPath) {
  const sourceAppBundlePath = resolve(electronBinaryPath, "../../..");
  const runtimeDir = join(desktopDir, ".electron-runtime");
  const targetAppBundlePath = join(runtimeDir, `${APP_DISPLAY_NAME}.app`);
  const targetBinaryPath = join(targetAppBundlePath, "Contents", "MacOS", "Electron");
  const iconPath = join(desktopDir, "resources", "icon.icns");
  const metadataPath = join(runtimeDir, "metadata.json");

  mkdirSync(runtimeDir, { recursive: true });

  const expectedMetadata = buildMacLauncherMetadata({
    appDisplayName: APP_DISPLAY_NAME,
    appBundleId: APP_BUNDLE_ID,
    microphoneUsageDescription: MICROPHONE_USAGE_DESCRIPTION,
    sourceAppBundlePath,
    sourceAppMtimeMs: statSync(sourceAppBundlePath).mtimeMs,
    iconPath,
  });

  const currentMetadata = readJson(metadataPath);
  if (
    existsSync(targetBinaryPath) &&
    currentMetadata &&
    JSON.stringify(currentMetadata) === JSON.stringify(expectedMetadata)
  ) {
    return targetBinaryPath;
  }

  rmSync(targetAppBundlePath, { recursive: true, force: true });
  cpSync(sourceAppBundlePath, targetAppBundlePath, { recursive: true });
  patchMainBundleInfoPlist(targetAppBundlePath, iconPath);
  patchHelperBundleInfoPlists(targetAppBundlePath);
  try {
    signMacAppBundle(targetAppBundlePath);
  } catch (error) {
    // The app still runs unsigned; only privacy-gated features such as voice notes fail.
    console.warn(`[electron-launcher] ${error instanceof Error ? error.message : String(error)}`);
  }
  writeFileSync(metadataPath, `${JSON.stringify(expectedMetadata, null, 2)}\n`);

  return targetBinaryPath;
}

export function resolveElectronPath() {
  const require = createRequire(import.meta.url);
  const electronBinaryPath = require("electron");

  if (process.platform !== "darwin") {
    return electronBinaryPath;
  }

  return buildMacLauncher(electronBinaryPath);
}
