// FILE: serveFiles.ts
// Purpose: The files `djl serve` keeps under <baseDir>/serve: the owner token (0600, made once
//          and reused), ready.json (written once the server listens, removed on clean exit),
//          and the device list. The SSH installer reads these exact paths and keys.
// Layer: Server utility

import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { version as packageVersion } from "../../package.json" with { type: "json" };

export interface ServePaths {
  readonly dir: string;
  readonly ownerToken: string;
  readonly ready: string;
  readonly devices: string;
}

export function servePaths(baseDir: string): ServePaths {
  const dir = path.join(baseDir, "serve");
  return {
    dir,
    ownerToken: path.join(dir, "owner-token"),
    ready: path.join(dir, "ready.json"),
    devices: path.join(dir, "devices.json"),
  };
}

export function ensurePrivateDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
}

/** Writes through a temp file and a rename, so readers never see half a file. Mode 0600. */
export function writePrivateFileAtomically(filePath: string, contents: string): void {
  ensurePrivateDir(path.dirname(filePath));
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, contents, { mode: 0o600 });
  fs.chmodSync(tempPath, 0o600);
  fs.renameSync(tempPath, filePath);
}

const OWNER_TOKEN_PATTERN = /^[0-9a-f]{64}$/;

/** The machine's owner token: generated once (32 random bytes, hex) and reused afterwards. */
export function ensureOwnerToken(baseDir: string): string {
  const { ownerToken } = servePaths(baseDir);
  const existing = readOwnerToken(baseDir);
  if (existing) {
    fs.chmodSync(ownerToken, 0o600);
    return existing;
  }
  const token = randomBytes(32).toString("hex");
  writePrivateFileAtomically(ownerToken, `${token}\n`);
  return token;
}

export function readOwnerToken(baseDir: string): string | null {
  try {
    const value = fs.readFileSync(servePaths(baseDir).ownerToken, "utf8").trim();
    return OWNER_TOKEN_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

export interface ServeReadyFile {
  readonly pid: number;
  readonly port: number;
  readonly host: string;
  readonly version: string;
  readonly machineName: string;
  readonly startedAt: string;
}

export function writeReadyFile(baseDir: string, ready: ServeReadyFile): void {
  writePrivateFileAtomically(servePaths(baseDir).ready, `${JSON.stringify(ready, null, 2)}\n`);
}

export function readReadyFile(baseDir: string): ServeReadyFile | null {
  try {
    const value = JSON.parse(fs.readFileSync(servePaths(baseDir).ready, "utf8")) as ServeReadyFile;
    return typeof value.port === "number" && typeof value.pid === "number" ? value : null;
  } catch {
    return null;
  }
}

/** Removes ready.json only while it still describes this process. */
export function removeReadyFile(baseDir: string, pid = process.pid): void {
  const ready = readReadyFile(baseDir);
  if (ready && ready.pid !== pid) return;
  fs.rmSync(servePaths(baseDir).ready, { force: true });
}

/** The DJL version: the Linux bundle's VERSION file when running from one, else package.json. */
export function serverVersion(env: NodeJS.ProcessEnv = process.env): string {
  const bundleRoot = env.DJL_BUNDLE_ROOT?.trim();
  if (bundleRoot) {
    try {
      const value = fs.readFileSync(path.join(bundleRoot, "VERSION"), "utf8").trim();
      if (value) return value;
    } catch {
      // Not a bundle with a VERSION file: fall through.
    }
  }
  return packageVersion;
}
