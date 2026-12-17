// FILE: verify-packaged-server-bundle-manifest.ts
// Purpose: Proves a packaged app.asar carries server-bundles.json, the hashes and URLs "Install over
//          SSH" needs to put DJL on a Linux host. Without it every user hits "no Linux server bundle".
//
// Desktop CI's package smoke and the release both run it (through verify-macos-app-bundle.sh).
// Usage: node scripts/verify-packaged-server-bundle-manifest.ts <path/to/app.asar> [expected-version]

import { closeSync, openSync, readSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MANIFEST_PATH = ["apps", "server", "dist-bundles", "server-bundles.json"] as const;

interface AsarEntry {
  readonly files?: Record<string, AsarEntry>;
  readonly offset?: string;
  readonly size?: number;
  readonly unpacked?: boolean;
}

function readAt(fd: number, position: number, length: number): Buffer {
  const buffer = Buffer.alloc(length);
  const read = readSync(fd, buffer, 0, length, position);
  if (read !== length) throw new Error("Unexpected end of app.asar.");
  return buffer;
}

/** Reads one packed file out of an asar archive (Chromium pickle header, then the files). */
export function readAsarFile(asarPath: string, segments: readonly string[]): Buffer {
  const fd = openSync(asarPath, "r");
  try {
    const sizes = readAt(fd, 0, 16);
    const headerPickleSize = sizes.readUInt32LE(4);
    const headerJsonSize = sizes.readUInt32LE(12);
    const header = JSON.parse(readAt(fd, 16, headerJsonSize).toString("utf8")) as AsarEntry;
    let entry: AsarEntry | undefined = header;
    for (const segment of segments) entry = entry?.files?.[segment];
    if (!entry || entry.files || entry.offset === undefined || entry.size === undefined) {
      throw new Error(`${segments.join("/")} is not packed in ${asarPath}.`);
    }
    if (entry.unpacked)
      throw new Error(`${segments.join("/")} was unpacked; expected it in app.asar.`);
    return readAt(fd, 8 + headerPickleSize + Number(entry.offset), entry.size);
  } finally {
    closeSync(fd);
  }
}

export function verifyServerBundleManifest(text: string, expectedVersion?: string): string {
  const manifest = JSON.parse(text) as {
    schema?: unknown;
    version?: unknown;
    bundles?: Array<{ arch?: unknown; sha256?: unknown; urls?: unknown }>;
  };
  if (manifest.schema !== 1) throw new Error("server-bundles.json: schema must be 1.");
  if (expectedVersion !== undefined && manifest.version !== expectedVersion) {
    throw new Error(
      `server-bundles.json is for ${String(manifest.version)}, not ${expectedVersion}.`,
    );
  }
  const arches = (manifest.bundles ?? []).map((bundle) => bundle.arch).toSorted();
  if (JSON.stringify(arches) !== JSON.stringify(["arm64", "x64"])) {
    throw new Error(`server-bundles.json must list arm64 and x64, got ${JSON.stringify(arches)}.`);
  }
  for (const bundle of manifest.bundles ?? []) {
    if (typeof bundle.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(bundle.sha256)) {
      throw new Error(`server-bundles.json: ${String(bundle.arch)} has no SHA-256.`);
    }
    const urls = Array.isArray(bundle.urls) ? bundle.urls : [];
    if (
      urls.length === 0 ||
      !urls.every((url) => typeof url === "string" && url.startsWith("https://"))
    ) {
      throw new Error(`server-bundles.json: ${String(bundle.arch)} needs HTTPS download URLs.`);
    }
  }
  return String(manifest.version);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [asarPath, expectedVersion] = process.argv.slice(2);
  if (!asarPath)
    throw new Error("Usage: verify-packaged-server-bundle-manifest.ts <app.asar> [version]");
  const version = verifyServerBundleManifest(
    readAsarFile(asarPath, MANIFEST_PATH).toString("utf8"),
    expectedVersion,
  );
  console.log(`Verified server-bundles.json (${version}, arm64 + x64) in ${asarPath}.`);
}
