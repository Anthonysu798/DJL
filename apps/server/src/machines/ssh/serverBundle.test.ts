import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { parseBundleFileName, resolveServerBundle, serverBundleDirs } from "./serverBundle";

const dirs: string[] = [];
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-bundles-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const touch = (dir: string, name: string, mtimeSeconds: number) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, "x");
  fs.utimesSync(file, mtimeSeconds, mtimeSeconds);
  return file;
};

describe("serverBundle", () => {
  it("parses bundle file names", () => {
    expect(parseBundleFileName("djl-server-linux-arm64-0.5.0-abc.tar.gz")).toEqual({
      arch: "arm64",
      version: "0.5.0-abc",
    });
    expect(parseBundleFileName("djl-server-linux-x64-0.5.0-abc-dev.12.tar.gz")).toEqual({
      arch: "x64",
      version: "0.5.0-abc-dev.12",
    });
    expect(parseBundleFileName("djl-server-darwin-arm64-1.tar.gz")).toBeNull();
    expect(parseBundleFileName("djl-server-linux-arm64-1.tar.gz.part")).toBeNull();
  });

  it("picks the newest bundle for the arch, preferring earlier dirs", () => {
    const first = tempDir();
    const second = tempDir();
    touch(first, "djl-server-linux-arm64-1.0.0-a.tar.gz", 1_000);
    const newest = touch(first, "djl-server-linux-arm64-1.0.1-b.tar.gz", 2_000);
    touch(first, "djl-server-linux-x64-9.9.9.tar.gz", 3_000);
    touch(second, "djl-server-linux-arm64-5.0.0.tar.gz", 9_000);
    expect(resolveServerBundle("arm64", [first, second])).toEqual({
      path: newest,
      arch: "arm64",
      version: "1.0.1-b",
    });
    expect(resolveServerBundle(null, [first])?.version).toBe("9.9.9");
    expect(resolveServerBundle("x64", [second])).toBeNull();
    expect(resolveServerBundle("arm64", [path.join(first, "missing"), second])?.version).toBe(
      "5.0.0",
    );
  });

  it("looks in DJL_SERVER_BUNDLE_DIR first, then dist-bundles above the module", () => {
    const root = tempDir();
    fs.mkdirSync(path.join(root, "dist-bundles"));
    const moduleDir = path.join(root, "src/machines/ssh");
    fs.mkdirSync(moduleDir, { recursive: true });
    expect(serverBundleDirs({ DJL_SERVER_BUNDLE_DIR: "/opt/b" }, moduleDir)).toEqual([
      "/opt/b",
      path.join(root, "dist-bundles"),
    ]);
    expect(serverBundleDirs({}, path.join(tempDir(), "x"))).toEqual([]);
  });
});
