// FILE: serverBundle.ts
// Purpose: Finds the Linux server tarball (built by apps/server/scripts/build-linux-bundle.ts)
//          this desktop would install on an SSH host.
// Layer: Machines SSH runtime helpers

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import type { BundleArch } from "./remoteCommands";

export interface ServerBundle {
  readonly path: string;
  readonly arch: BundleArch;
  readonly version: string;
}

const BUNDLE_FILE = /^djl-server-linux-(x64|arm64)-(.+)\.tar\.gz$/;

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

/** The newest bundle for the arch (any arch when null) across the bundle dirs, or null. */
export function resolveServerBundle(
  arch: BundleArch | null,
  dirs: ReadonlyArray<string> = serverBundleDirs(),
): ServerBundle | null {
  for (const dir of dirs) {
    let best: (ServerBundle & { mtimeMs: number }) | null = null;
    let names: string[];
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
      if (!best || mtimeMs > best.mtimeMs) best = { path: file, ...parsed, mtimeMs };
    }
    if (best) return { path: best.path, arch: best.arch, version: best.version };
  }
  return null;
}

export const NO_BUNDLE_MESSAGE =
  "This build has no Linux server bundle. Run `bun apps/server/scripts/build-linux-bundle.ts` or set DJL_SERVER_BUNDLE_DIR.";
