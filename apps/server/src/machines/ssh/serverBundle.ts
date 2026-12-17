// FILE: serverBundle.ts
// Purpose: Finds the Linux server tarball (built by apps/server/scripts/build-linux-bundle.ts)
//          this desktop would install on an SSH host: a local tarball in dev builds, or the
//          published one a release build lists in server-bundles.json (download URLs + SHA-256).
// Layer: Machines SSH runtime helpers

import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

import type { BundleArch } from "./remoteCommands";

export interface ServerBundle {
  readonly arch: BundleArch;
  readonly version: string;
  /** A tarball on this computer (dev builds, or the download cache), or null. */
  readonly path: string | null;
  /** The published tarball's SHA-256, carried by the signed app; null for a local dev tarball. */
  readonly sha256: string | null;
  readonly size: number | null;
  readonly fileName: string;
  /** Where the published tarball can be downloaded, in the order to try. Empty in dev. */
  readonly urls: ReadonlyArray<string>;
}

const BUNDLE_FILE = /^djl-server-linux-(x64|arm64)-(.+)\.tar\.gz$/;
const SHA256 = /^[0-9a-f]{64}$/;

/** Written next to published bundles by build-linux-bundle.ts and shipped inside the app. */
export const BUNDLE_MANIFEST_FILE = "server-bundles.json";

export interface ServerBundleManifest {
  readonly schema: 1;
  readonly version: string;
  readonly bundles: ReadonlyArray<{
    readonly arch: BundleArch;
    readonly file: string;
    readonly sha256: string;
    readonly size: number;
    readonly urls: ReadonlyArray<string>;
  }>;
}

/** Validates a manifest strictly: anything unexpected means it is not used at all. */
export function parseBundleManifest(text: string): ServerBundleManifest | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record.schema !== 1 || typeof record.version !== "string") return null;
  if (!Array.isArray(record.bundles)) return null;
  const bundles: Array<ServerBundleManifest["bundles"][number]> = [];
  for (const entry of record.bundles as unknown[]) {
    if (typeof entry !== "object" || entry === null) return null;
    const bundle = entry as Record<string, unknown>;
    const parsed = typeof bundle.file === "string" ? parseBundleFileName(bundle.file) : null;
    if (
      !parsed ||
      parsed.arch !== bundle.arch ||
      parsed.version !== record.version ||
      typeof bundle.sha256 !== "string" ||
      !SHA256.test(bundle.sha256) ||
      typeof bundle.size !== "number" ||
      !Number.isSafeInteger(bundle.size) ||
      bundle.size <= 0 ||
      !Array.isArray(bundle.urls) ||
      !bundle.urls.every((url) => typeof url === "string" && url.startsWith("https://"))
    ) {
      return null;
    }
    bundles.push({
      arch: parsed.arch,
      file: bundle.file as string,
      sha256: bundle.sha256,
      size: bundle.size,
      urls: bundle.urls as string[],
    });
  }
  return { schema: 1, version: record.version, bundles };
}

export function parseBundleFileName(
  fileName: string,
): { arch: BundleArch; version: string } | null {
  const match = BUNDLE_FILE.exec(fileName);
  if (!match) return null;
  return { arch: match[1] as BundleArch, version: match[2]! };
}

/** DJL_SERVER_BUNDLE_DIR first, then apps/server/dist-bundles above this module (dev builds). */
export function serverBundleDirs(
  env: NodeJS.ProcessEnv = process.env,
  moduleDir: string = path.dirname(fileURLToPath(import.meta.url)),
): string[] {
  const dirs: string[] = [];
  const configured = env.DJL_SERVER_BUNDLE_DIR?.trim();
  if (configured) dirs.push(configured);
  // src/machines/ssh in dev, dist/ once bundled: walk up to apps/server.
  let current = moduleDir;
  for (let depth = 0; depth < 5; depth += 1) {
    const candidate = path.join(current, "dist-bundles");
    if (fs.existsSync(candidate)) {
      dirs.push(candidate);
      break;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return dirs;
}

function readManifest(dir: string): ServerBundleManifest | null {
  try {
    return parseBundleManifest(fs.readFileSync(path.join(dir, BUNDLE_MANIFEST_FILE), "utf8"));
  } catch {
    return null;
  }
}

/**
 * The bundle to install for the arch (any arch when null), from the first dir that has one: its
 * newest local tarball (dev builds), else the published bundle its manifest lists.
 */
export function resolveServerBundle(
  arch: BundleArch | null,
  dirs: ReadonlyArray<string> = serverBundleDirs(),
): ServerBundle | null {
  for (const dir of dirs) {
    let best: (ServerBundle & { mtimeMs: number }) | null = null;
    let names: string[] = [];
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const parsed = parseBundleFileName(name);
      if (!parsed || (arch !== null && parsed.arch !== arch)) continue;
      const file = path.join(dir, name);
      const mtimeMs = fs.statSync(file).mtimeMs;
      if (!best || mtimeMs > best.mtimeMs) {
        best = {
          ...parsed,
          path: file,
          sha256: null,
          size: null,
          fileName: name,
          urls: [],
          mtimeMs,
        };
      }
    }
    if (best) {
      const { mtimeMs: _mtimeMs, ...bundle } = best;
      return bundle;
    }
    const manifest = readManifest(dir);
    const entry = manifest?.bundles.find((bundle) => arch === null || bundle.arch === arch);
    if (manifest && entry) {
      return {
        arch: entry.arch,
        version: manifest.version,
        path: null,
        sha256: entry.sha256,
        size: entry.size,
        fileName: entry.file,
        urls: entry.urls,
      };
    }
  }
  return null;
}

export async function sha256OfFile(file: string): Promise<string> {
  const hash = Crypto.createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest("hex");
}

/**
 * A local copy of a published bundle for hosts that cannot download it themselves: reused from
 * the cache when its hash matches, otherwise downloaded from each URL in turn and verified.
 */
export async function ensureLocalBundle(
  bundle: ServerBundle,
  cacheDir: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (bundle.path) return bundle.path;
  if (!bundle.sha256) throw new Error("This bundle has no checksum to verify a download against.");
  fs.mkdirSync(cacheDir, { recursive: true, mode: 0o700 });
  const target = path.join(cacheDir, bundle.fileName);
  if (fs.existsSync(target) && (await sha256OfFile(target)) === bundle.sha256) return target;
  const failures: string[] = [];
  for (const url of bundle.urls) {
    const part = `${target}.${process.pid}.part`;
    try {
      const response = await fetchImpl(url, { redirect: "follow" });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      await pipeline(
        Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
        fs.createWriteStream(part, { mode: 0o600 }),
      );
      const actual = await sha256OfFile(part);
      if (actual !== bundle.sha256) throw new Error("checksum mismatch");
      fs.renameSync(part, target);
      return target;
    } catch (cause) {
      fs.rmSync(part, { force: true });
      failures.push(
        `${new URL(url).host}: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  }
  throw new Error(
    `Could not download the DJL server bundle (${failures.join("; ") || "no URLs"}).`,
  );
}

export const NO_BUNDLE_MESSAGE =
  "This build has no Linux server bundle. In a dev build run `bun apps/server/scripts/build-linux-bundle.ts` or set DJL_SERVER_BUNDLE_DIR.";
