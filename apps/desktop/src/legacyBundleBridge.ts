// FILE: legacyBundleBridge.ts
// Purpose: Moves a pre-rename install onto the current app.djl.desktop bundle.
//
// v0.5.12 and earlier were signed as com.emanueledipietro.synara. Squirrel.Mac only installs an update
// that satisfies the running app's designated requirement, which names that identifier, so those
// installs can never update to app.djl.desktop on their own. The one-time bridge build runs this
// code under the old identifier (so Squirrel accepts it) and then swaps in the current bundle itself.

import * as Path from "node:path";

import { DJL_APPLE_TEAM_ID, DJL_PRODUCTION_BUNDLE_ID } from "@djl/shared/desktopIdentity";

export interface MacUpdateFile {
  readonly url: string;
  readonly sha512: string;
  readonly size: number;
}

export interface MacUpdateManifest {
  readonly version: string;
  readonly files: readonly MacUpdateFile[];
}

/** Reads the electron-builder `*-mac.yml` shape: a version and a list of url/sha512/size files. */
export function parseMacUpdateManifest(raw: string): MacUpdateManifest {
  const version = /^version:\s*['"]?([^\s'"]+)['"]?\s*$/m.exec(raw)?.[1];
  if (!version) throw new Error("The update manifest has no version.");
  const files: MacUpdateFile[] = [];
  let current: { url?: string; sha512?: string; size?: number } | null = null;
  const flush = () => {
    if (!current) return;
    if (!current.url || !current.sha512 || !current.size) {
      throw new Error("The update manifest has an incomplete file entry.");
    }
    files.push({ url: current.url, sha512: current.sha512, size: current.size });
    current = null;
  };
  let inFiles = false;
  for (const line of raw.split("\n")) {
    if (/^files:\s*$/.test(line)) {
      inFiles = true;
      continue;
    }
    if (!inFiles) continue;
    if (/^\S/.test(line)) {
      flush();
      inFiles = false;
      continue;
    }
    const entry = /^\s*(-\s+)?(url|sha512|size):\s*['"]?([^\s'"]+)['"]?\s*$/.exec(line);
    if (!entry) continue;
    if (entry[1]) {
      flush();
      current = {};
    }
    if (!current) continue;
    const value = entry[3]!;
    if (entry[2] === "size") current.size = Number(value);
    else if (entry[2] === "url") current.url = value;
    else current.sha512 = value;
  }
  flush();
  if (files.length === 0) throw new Error("The update manifest lists no files.");
  return { version, files };
}

const RELEASE_APP_BUNDLE_NAME = "DJL.app";

const isArm64File = (file: MacUpdateFile) => file.url.includes("arm64");

/** Picks the Squirrel zip for this Mac the way electron-updater's MacUpdater does. */
export function selectMacUpdateZip(
  files: readonly MacUpdateFile[],
  isArm64Mac: boolean,
): MacUpdateFile {
  const zips = files.filter((file) => file.url.endsWith(".zip"));
  const match =
    isArm64Mac && zips.some(isArm64File)
      ? zips.find(isArm64File)
      : zips.find((file) => !isArm64File(file));
  if (!match) throw new Error(`The update manifest has no ${isArm64Mac ? "arm64" : "x64"} zip.`);
  return match;
}

/** The requirement the downloaded bundle must satisfy before it may replace the running app. */
export function currentDjlDesignatedRequirement(): string {
  return [
    `identifier "${DJL_PRODUCTION_BUNDLE_ID}"`,
    "anchor apple generic",
    "certificate 1[field.1.2.840.113635.100.6.2.6]",
    "certificate leaf[field.1.2.840.113635.100.6.1.13]",
    `certificate leaf[subject.OU] = "${DJL_APPLE_TEAM_ID}"`,
  ].join(" and ");
}

/** `/Applications/DJL.app/Contents/MacOS/DJL` → `/Applications/DJL.app`. */
export function resolveRunningAppBundle(execPath: string): string | null {
  const marker = ".app/Contents/MacOS/";
  const index = execPath.indexOf(marker);
  return index === -1 ? null : execPath.slice(0, index + ".app".length);
}

export type LegacyBundleBridgeStage =
  | "locate"
  | "manifest"
  | "download"
  | "verify-download"
  | "extract"
  | "verify-signature"
  | "replace";

export type LegacyBundleBridgeResult =
  | { readonly status: "installed"; readonly version: string; readonly bundlePath: string }
  | {
      readonly status: "failed";
      readonly stage: LegacyBundleBridgeStage;
      readonly error: unknown;
    };

export interface LegacyBundleBridgeDeps {
  /** Manifests to try in order; the first one that parses wins. */
  readonly manifestUrls: readonly string[];
  readonly execPath: string;
  readonly isArm64Mac: boolean;
  readonly fetchText: (url: string) => Promise<string>;
  readonly download: (url: string, destination: string) => Promise<void>;
  readonly fileSize: (path: string) => Promise<number>;
  readonly sha512Base64: (path: string) => Promise<string>;
  /** Runs a command and rejects when it exits non-zero. */
  readonly run: (command: string, args: readonly string[]) => Promise<void>;
  readonly makeTempDir: (parent: string, prefix: string) => Promise<string>;
  readonly tmpdir: string;
  readonly exists: (path: string) => Promise<boolean>;
  readonly rename: (from: string, to: string) => Promise<void>;
  readonly remove: (path: string) => Promise<void>;
  readonly log: (message: string) => void;
}

class StageError extends Error {
  constructor(
    readonly stage: LegacyBundleBridgeStage,
    readonly reason: unknown,
  ) {
    super(`${stage}: ${reason instanceof Error ? reason.message : String(reason)}`);
  }
}

async function stage<T>(name: LegacyBundleBridgeStage, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw error instanceof StageError ? error : new StageError(name, error);
  }
}

async function readFirstManifest(
  deps: LegacyBundleBridgeDeps,
): Promise<{ manifest: MacUpdateManifest; url: string }> {
  const failures: string[] = [];
  for (const url of deps.manifestUrls) {
    try {
      return { manifest: parseMacUpdateManifest(await deps.fetchText(url)), url };
    } catch (error) {
      failures.push(`${url}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`No update manifest could be read (${failures.join("; ")}).`);
}

/**
 * Downloads the current DJL for this Mac, checks it is the notarized app.djl.desktop bundle from
 * DJL's team, and puts it where the running legacy bundle is. Never leaves the install location
 * empty: the old bundle is moved aside first and moved back if the new one cannot take its place.
 */
export async function installCurrentDjlOverLegacyBundle(
  deps: LegacyBundleBridgeDeps,
): Promise<LegacyBundleBridgeResult> {
  const cleanup: string[] = [];
  try {
    const bundlePath = await stage("locate", async () => {
      const resolved = resolveRunningAppBundle(deps.execPath);
      if (!resolved) throw new Error(`Not running from an app bundle: ${deps.execPath}`);
      if (resolved.includes("/AppTranslocation/")) {
        throw new Error("DJL is running from a translocated copy; move it to Applications first.");
      }
      return resolved;
    });

    const { manifest, url: manifestUrl } = await stage("manifest", () => readFirstManifest(deps));
    const file = await stage("manifest", async () =>
      selectMacUpdateZip(manifest.files, deps.isArm64Mac),
    );
    deps.log(`[legacy-bridge] Installing DJL ${manifest.version} over ${bundlePath}.`);

    const downloadDir = await stage("download", () =>
      deps.makeTempDir(deps.tmpdir, "djl-legacy-bridge-"),
    );
    cleanup.push(downloadDir);
    const zipPath = Path.join(downloadDir, "update.zip");
    await stage("download", () => deps.download(new URL(file.url, manifestUrl).href, zipPath));

    await stage("verify-download", async () => {
      const size = await deps.fileSize(zipPath);
      if (size !== file.size) throw new Error(`Expected ${file.size} bytes, got ${size}.`);
      const sha512 = await deps.sha512Base64(zipPath);
      if (sha512 !== file.sha512) throw new Error("The download does not match its SHA-512.");
    });

    // Stage next to the installed bundle so the final move is a same-volume rename.
    const stagingDir = await stage("extract", () =>
      deps.makeTempDir(Path.dirname(bundlePath), ".djl-legacy-bridge-"),
    );
    cleanup.push(stagingDir);
    // Release zips always hold DJL.app; it takes the installed bundle's name, even a renamed one.
    const stagedApp = Path.join(stagingDir, RELEASE_APP_BUNDLE_NAME);
    await stage("extract", async () => {
      await deps.run("/usr/bin/ditto", ["-x", "-k", zipPath, stagingDir]);
      if (!(await deps.exists(stagedApp))) {
        throw new Error(`The update did not contain ${RELEASE_APP_BUNDLE_NAME}.`);
      }
    });

    await stage("verify-signature", async () => {
      await deps.run("/usr/bin/codesign", [
        "--verify",
        "--deep",
        "--strict",
        `-R=${currentDjlDesignatedRequirement()}`,
        stagedApp,
      ]);
      await deps.run("/usr/sbin/spctl", ["--assess", "--type", "execute", stagedApp]);
    });

    await stage("replace", async () => {
      const retiredPath = Path.join(stagingDir, "legacy.app");
      await deps.rename(bundlePath, retiredPath);
      try {
        await deps.rename(stagedApp, bundlePath);
      } catch (error) {
        await deps.rename(retiredPath, bundlePath);
        throw error;
      }
    });

    deps.log(`[legacy-bridge] Installed DJL ${manifest.version}.`);
    return { status: "installed", version: manifest.version, bundlePath };
  } catch (error) {
    const failure = error instanceof StageError ? error : new StageError("locate", error);
    deps.log(`[legacy-bridge] Failed at ${failure.stage}: ${failure.message}`);
    return { status: "failed", stage: failure.stage, error: failure.reason };
  } finally {
    for (const path of cleanup) {
      await deps.remove(path).catch(() => undefined);
    }
  }
}
