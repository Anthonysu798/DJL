import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  BUNDLE_EXCLUDED_DEPENDENCIES,
  bunAssetName,
  bundleDownloadUrls,
  bundleFileName,
  createBundleManifest,
  LAUNCHER_SCRIPT,
  listBundleUnusedPaths,
  shasumFor,
} from "./build-linux-bundle";
import { parseBundleManifest } from "../src/machines/ssh/serverBundle";

const dirs: string[] = [];
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-bundle-test-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe("build-linux-bundle", () => {
  it("writes a manifest the server accepts, with the GitHub release first and OSS second", () => {
    const file = bundleFileName("x64", "0.8.0-abc");
    const manifest = createBundleManifest("0.8.0-abc", "0.8", [
      { arch: "x64", file, sha256: "a".repeat(64), size: 123 },
    ]);
    expect(manifest.bundles[0]?.urls).toEqual([
      `https://github.com/Anthonysu798/DJL/releases/download/v0.8/${file}`,
      `https://djl-china-releases.oss-accelerate.aliyuncs.com/releases/0.8/${file}`,
    ]);
    expect(parseBundleManifest(JSON.stringify(manifest))).toEqual(manifest);
    expect(() => bundleDownloadUrls("v0.8; rm", file)).toThrow();
  });

  it("names Bun assets and bundle files per arch", () => {
    expect(bunAssetName("arm64")).toBe("bun-linux-aarch64");
    expect(bunAssetName("x64")).toBe("bun-linux-x64-baseline");
    expect(bundleFileName("x64", "0.5.0-abc")).toBe("djl-server-linux-x64-0.5.0-abc.tar.gz");
  });

  it("finds an asset's checksum in SHASUMS256.txt", () => {
    const hash = "a".repeat(64);
    const shasums = `${"b".repeat(64)}  bun-linux-x64.zip\n${hash}  bun-linux-aarch64.zip\n`;
    expect(shasumFor(shasums, "bun-linux-aarch64.zip")).toBe(hash);
    expect(shasumFor(shasums, "bun-linux-aarch64-musl.zip")).toBeNull();
  });

  it("leaves out dependencies the headless Bun server never loads", () => {
    expect(BUNDLE_EXCLUDED_DEPENDENCIES).toEqual(["node-pty", "@huggingface/transformers"]);
  });

  it.skipIf(process.platform === "win32")(
    "launcher resolves its root through symlinks and passes arguments through",
    () => {
      const root = tempDir();
      fs.mkdirSync(path.join(root, "bin"));
      fs.mkdirSync(path.join(root, "runtime"));
      fs.writeFileSync(path.join(root, "bin/djl"), LAUNCHER_SCRIPT, { mode: 0o755 });
      fs.writeFileSync(
        path.join(root, "runtime/bun"),
        '#!/bin/sh\nprintf "%s|" "$DJL_BUNDLE_ROOT" "$@"\n',
        { mode: 0o755 },
      );
      const linkDir = tempDir();
      fs.symlinkSync(path.join(root, "bin/djl"), path.join(linkDir, "djl"));
      const out = execFileSync(path.join(linkDir, "djl"), ["serve", "--name", "my box"], {
        encoding: "utf8",
      });
      const realRoot = fs.realpathSync(root);
      expect(out).toBe(`${realRoot}|${realRoot}/server/dist/index.mjs|serve|--name|my box|`);
    },
  );

  it("lists musl packages, foreign koffi slices and type/map files for pruning", () => {
    const modules = tempDir();
    const make = (relative: string) => {
      const file = path.join(modules, relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, "x");
    };
    make("@img/sharp-linuxmusl-arm64/package.json");
    make("@img/sharp-linux-arm64/package.json");
    make("@napi-rs/canvas-linux-arm64-musl/index.node");
    make("koffi/build/koffi/linux_arm64/koffi.node");
    make("koffi/build/koffi/darwin_arm64/koffi.node");
    make("effect/dist/index.js");
    make("effect/dist/index.js.map");
    make("effect/dist/index.d.ts");
    const unused = listBundleUnusedPaths(modules, "arm64").map((p) => path.relative(modules, p));
    expect(unused.toSorted()).toEqual(
      [
        "@img/sharp-linuxmusl-arm64",
        "@napi-rs/canvas-linux-arm64-musl",
        "effect/dist/index.d.ts",
        "effect/dist/index.js.map",
        "koffi/build/koffi/darwin_arm64",
      ].toSorted(),
    );
  });
});
