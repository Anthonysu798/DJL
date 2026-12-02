// FILE: djlStorageMigration.ts
// Purpose: Non-destructively imports legacy DJL state into the canonical DJL layout.

import { chmod, copyFile, lstat, mkdir, open, readdir, rename, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";

export interface DjlStorageMigrationResult {
  readonly copiedRelativePaths: ReadonlyArray<string>;
}

interface MigrateLegacyDjlStorageInput {
  readonly canonicalBaseDir: string;
  readonly legacyBaseDir: string;
  readonly importLegacyDefault: boolean;
  readonly mergeDevelopmentIntoUserdata?: boolean;
}

function isMissingFileError(cause: unknown): boolean {
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "ENOENT";
}

function isExistingFileError(cause: unknown): boolean {
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "EEXIST";
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (cause) {
    if (isMissingFileError(cause)) return false;
    throw cause;
  }
}

async function copyMissingTree(input: {
  source: string;
  target: string;
  canonicalBaseDir: string;
  copiedRelativePaths: string[];
  shouldSkip?: (source: string) => boolean;
}): Promise<void> {
  if (input.shouldSkip?.(input.source)) return;
  let stats;
  try {
    stats = await lstat(input.source);
  } catch (cause) {
    if (isMissingFileError(cause)) return;
    throw cause;
  }

  if (stats.isDirectory()) {
    await mkdir(input.target, { recursive: true });
    const entries = await readdir(input.source);
    for (const entry of entries) {
      await copyMissingTree({
        ...input,
        source: join(input.source, entry),
        target: join(input.target, entry),
      });
    }
    return;
  }

  if (!stats.isFile()) return;
  await mkdir(dirname(input.target), { recursive: true });
  try {
    await copyFile(input.source, input.target, constants.COPYFILE_EXCL);
    input.copiedRelativePaths.push(relative(input.canonicalBaseDir, input.target));
  } catch (cause) {
    if (!isExistingFileError(cause)) throw cause;
  }
}

async function writeJsonAtomically(path: string, value: unknown, mode: number): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporaryPath = `${path}.${process.pid}.${Date.now()}.tmp`;
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    handle = await open(temporaryPath, "wx", mode);
    await handle.writeFile(`${JSON.stringify(value)}\n`, "utf8");
    try {
      await handle.sync();
    } catch (error) {
      if (process.platform !== "win32" || (error as NodeJS.ErrnoException).code !== "EPERM") {
        throw error;
      }
    }
    await handle.close();
    handle = null;
    await rename(temporaryPath, path);
    await chmod(path, mode);
  } finally {
    await handle?.close().catch(() => undefined);
    await rm(temporaryPath, { force: true }).catch(() => undefined);
  }
}

export async function migrateLegacyDjlStorage(
  input: MigrateLegacyDjlStorageInput,
): Promise<DjlStorageMigrationResult> {
  if (!input.importLegacyDefault) {
    return { copiedRelativePaths: [] };
  }

  const sourceFingerprint = createHash("sha256")
    .update(resolve(input.legacyBaseDir))
    .digest("hex")
    .slice(0, 16);
  const markerPath = join(
    input.canonicalBaseDir,
    "migrations",
    `legacy-storage-v2-${sourceFingerprint}.json`,
  );
  if (await pathExists(markerPath)) {
    return { copiedRelativePaths: [] };
  }

  const copiedRelativePaths: string[] = [];
  // DJL runs the user's own OpenCode and no longer reads its bundled-era folder.
  const isOpenCodeFolder = (root: string, source: string) => relative(root, source) === "opencode";

  const legacyUserdataRoot = join(input.legacyBaseDir, "userdata");
  await copyMissingTree({
    source: legacyUserdataRoot,
    target: join(input.canonicalBaseDir, "userdata"),
    canonicalBaseDir: input.canonicalBaseDir,
    copiedRelativePaths,
    shouldSkip: (source) => isOpenCodeFolder(legacyUserdataRoot, source),
  });
  const legacyDevelopmentRoot = join(input.legacyBaseDir, "dev");
  await copyMissingTree({
    source: legacyDevelopmentRoot,
    target: join(input.canonicalBaseDir, input.mergeDevelopmentIntoUserdata ? "userdata" : "dev"),
    canonicalBaseDir: input.canonicalBaseDir,
    copiedRelativePaths,
    shouldSkip: (source) =>
      isOpenCodeFolder(legacyDevelopmentRoot, source) ||
      (input.mergeDevelopmentIntoUserdata === true &&
        /^state\.sqlite(?:-(?:wal|shm))?$/.test(relative(legacyDevelopmentRoot, source))),
  });

  await writeJsonAtomically(
    markerPath,
    { version: 2, source: resolve(input.legacyBaseDir), completedAt: new Date().toISOString() },
    0o600,
  );

  return { copiedRelativePaths: copiedRelativePaths.toSorted() };
}
