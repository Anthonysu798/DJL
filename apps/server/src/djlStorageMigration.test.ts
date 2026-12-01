import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { migrateLegacyDjlStorage } from "./djlStorageMigration";

const tempDirs: string[] = [];

async function makeRoots() {
  const root = await mkdtemp(join(tmpdir(), "djl-storage-migration-"));
  tempDirs.push(root);
  return {
    canonicalBaseDir: join(root, ".djl"),
    legacyBaseDir: join(root, "previous-djl"),
  };
}

async function writeJson(path: string, value: unknown) {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, `${JSON.stringify(value)}\n`, { mode: 0o600 });
}

afterEach(async () => {
  const { rm } = await import("node:fs/promises");
  await Promise.all(tempDirs.splice(0).map((directory) => rm(directory, { recursive: true })));
});

describe("migrateLegacyDjlStorage", () => {
  it("copies legacy state but leaves the old OpenCode folders behind", async () => {
    const roots = await makeRoots();
    const legacyUserdataAuth = join(
      roots.legacyBaseDir,
      "userdata/opencode/data/opencode/auth.json",
    );
    const legacyDevAuth = join(roots.legacyBaseDir, "dev/opencode/data/opencode/auth.json");
    await writeJson(legacyUserdataAuth, { deepseek: { type: "api", key: "legacy-secret" } });
    await writeJson(legacyDevAuth, { anthropic: { type: "api", key: "legacy-secret" } });
    await writeFile(join(roots.legacyBaseDir, "userdata/settings.json"), '{"theme":"dark"}\n');

    const result = await migrateLegacyDjlStorage({ ...roots, importLegacyDefault: true });

    expect(result.copiedRelativePaths).toEqual([join("userdata", "settings.json")]);
    expect(await readFile(join(roots.canonicalBaseDir, "userdata/settings.json"), "utf8")).toBe(
      '{"theme":"dark"}\n',
    );
    await expect(stat(join(roots.canonicalBaseDir, "userdata/opencode"))).rejects.toThrow();
    await expect(stat(join(roots.canonicalBaseDir, "dev/opencode"))).rejects.toThrow();
    // The legacy data itself is never touched.
    await expect(readFile(legacyUserdataAuth, "utf8")).resolves.toContain("legacy-secret");

    const second = await migrateLegacyDjlStorage({ ...roots, importLegacyDefault: true });
    expect(second.copiedRelativePaths).toEqual([]);
  });

  it("never imports the default legacy profile into an explicit custom home", async () => {
    const roots = await makeRoots();
    await mkdir(join(roots.legacyBaseDir, "userdata"), { recursive: true });
    await writeFile(join(roots.legacyBaseDir, "userdata/settings.json"), "{}\n");

    const result = await migrateLegacyDjlStorage({ ...roots, importLegacyDefault: false });

    expect(result).toEqual({ copiedRelativePaths: [] });
    await expect(
      readFile(join(roots.canonicalBaseDir, "userdata/settings.json")),
    ).rejects.toThrow();
  });

  it("merges missing development state into shared userdata without replacing production", async () => {
    const roots = await makeRoots();
    await mkdir(join(roots.canonicalBaseDir, "userdata"), { recursive: true });
    await writeFile(join(roots.canonicalBaseDir, "userdata/state.sqlite"), "production-db");
    await mkdir(join(roots.legacyBaseDir, "dev/ai-detector/models/en"), { recursive: true });
    await writeFile(join(roots.legacyBaseDir, "dev/state.sqlite"), "development-db");
    await writeFile(join(roots.legacyBaseDir, "dev/state.sqlite-wal"), "development-wal");
    await writeFile(
      join(roots.legacyBaseDir, "dev/ai-detector/models/en/install.json"),
      "model-metadata",
    );

    await migrateLegacyDjlStorage({
      ...roots,
      importLegacyDefault: true,
      mergeDevelopmentIntoUserdata: true,
    });

    await expect(
      readFile(join(roots.canonicalBaseDir, "userdata/state.sqlite"), "utf8"),
    ).resolves.toBe("production-db");
    await expect(
      readFile(join(roots.canonicalBaseDir, "userdata/ai-detector/models/en/install.json"), "utf8"),
    ).resolves.toBe("model-metadata");
    await expect(
      readFile(join(roots.canonicalBaseDir, "userdata/state.sqlite-wal")),
    ).rejects.toThrow();
  });
});
