import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import * as Crypto from "node:crypto";

import {
  BUNDLE_MANIFEST_FILE,
  ensureLocalBundle,
  parseBundleFileName,
  parseBundleManifest,
  resolveServerBundle,
  serverBundleDirs,
  type ServerBundle,
} from "./serverBundle";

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

const manifestFor = (arch: "x64" | "arm64") => ({
  schema: 1,
  version: "0.8.0-abc",
  bundles: [
    {
      arch,
      file: `djl-server-linux-${arch}-0.8.0-abc.tar.gz`,
      sha256: "b".repeat(64),
      size: 10,
      urls: [`https://a.test/${arch}`],
    },
  ],
});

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
      sha256: null,
      size: null,
      fileName: "djl-server-linux-arm64-1.0.1-b.tar.gz",
      urls: [],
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

  it("uses the shipped manifest when there is no local tarball, and local tarballs first", () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, BUNDLE_MANIFEST_FILE), JSON.stringify(manifestFor("x64")));
    expect(resolveServerBundle("x64", [dir])).toEqual({
      arch: "x64",
      version: "0.8.0-abc",
      path: null,
      sha256: "b".repeat(64),
      size: 10,
      fileName: "djl-server-linux-x64-0.8.0-abc.tar.gz",
      urls: ["https://a.test/x64"],
    });
    expect(resolveServerBundle("arm64", [dir])).toBeNull();
    touch(dir, "djl-server-linux-x64-9.0.0-dev.tar.gz", 1_000);
    expect(resolveServerBundle("x64", [dir])?.version).toBe("9.0.0-dev");
  });

  it("rejects manifests that are malformed, unhashed, non-HTTPS or mismatched", () => {
    const good = manifestFor("x64");
    expect(parseBundleManifest(JSON.stringify(good))).not.toBeNull();
    const variants: unknown[] = [
      "not json",
      { ...good, schema: 2 },
      { ...good, bundles: [{ ...good.bundles[0], sha256: "xyz" }] },
      { ...good, bundles: [{ ...good.bundles[0], urls: ["http://a.test/x"] }] },
      { ...good, bundles: [{ ...good.bundles[0], arch: "arm64" }] },
      { ...good, version: "0.9.0" },
      { ...good, bundles: [{ ...good.bundles[0], file: "../evil.tar.gz" }] },
    ];
    for (const variant of variants) {
      const text = typeof variant === "string" ? variant : JSON.stringify(variant);
      expect(parseBundleManifest(text)).toBeNull();
    }
  });

  it("downloads a published bundle once, verifying its hash and trying the next mirror", async () => {
    const payload = Buffer.from("bundle-bytes");
    const sha = Crypto.createHash("sha256").update(payload).digest("hex");
    const bundle: ServerBundle = {
      arch: "x64",
      version: "0.8.0-abc",
      path: null,
      sha256: sha,
      size: payload.length,
      fileName: "djl-server-linux-x64-0.8.0-abc.tar.gz",
      urls: ["https://bad.test/b", "https://tampered.test/b", "https://good.test/b"],
    };
    const calls: string[] = [];
    const fakeFetch = (async (url: string) => {
      calls.push(url);
      if (url.includes("bad")) return new Response(null, { status: 404 });
      if (url.includes("tampered")) return new Response("evil");
      return new Response(payload);
    }) as unknown as typeof fetch;
    const cache = tempDir();
    const file = await ensureLocalBundle(bundle, cache, fakeFetch);
    expect(fs.readFileSync(file)).toEqual(payload);
    expect(calls).toHaveLength(3);
    expect(fs.readdirSync(cache)).toEqual([bundle.fileName]);
    // Cached and still valid: no new download.
    await ensureLocalBundle(bundle, cache, fakeFetch);
    expect(calls).toHaveLength(3);
    // Every mirror bad: a clear error, nothing kept.
    const empty = tempDir();
    await expect(
      ensureLocalBundle({ ...bundle, urls: ["https://bad.test/b"] }, empty, fakeFetch),
    ).rejects.toThrow(/Could not download/);
    expect(fs.readdirSync(empty)).toEqual([]);
  });
});
