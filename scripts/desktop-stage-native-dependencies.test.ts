import {
  chmodSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ensureDesktopStageExecutableHelpers,
  listDesktopStageUnusedPaths,
  omitDesktopSigningSecrets,
  pruneDesktopStageUnusedPaths,
  resolveDesktopStageInstallArgs,
  verifyDesktopStageNativeDependencies,
} from "./lib/desktop-stage-native-dependencies.ts";

type Target = {
  readonly platform: "linux" | "mac" | "win";
  readonly arch: "arm64" | "x64" | "universal";
};

function writePackage(
  stageAppDir: string,
  name: string,
  target: { readonly os: string; readonly cpu: string },
) {
  const packageDir = join(stageAppDir, "node_modules", ...name.split("/"));
  mkdirSync(packageDir, { recursive: true });
  writeFileSync(
    join(packageDir, "package.json"),
    JSON.stringify({ name, os: [target.os], cpu: [target.cpu] }),
  );
}

function writeMachO(filePath: string, arch: "arm64" | "x64") {
  mkdirSync(join(filePath, ".."), { recursive: true });
  const header = Buffer.alloc(32);
  header.writeUInt32LE(0xfeedfacf, 0);
  header.writeUInt32LE(arch === "x64" ? 0x01000007 : 0x0100000c, 4);
  writeFileSync(filePath, header);
}

function writeRequiredPackages(stageAppDir: string, target: Target) {
  const os = target.platform === "mac" ? "darwin" : target.platform === "win" ? "win32" : "linux";
  const arches = target.arch === "universal" ? (["arm64", "x64"] as const) : [target.arch];

  for (const arch of arches) {
    writePackage(stageAppDir, `@img/sharp-${os}-${arch}`, { os, cpu: arch });
    if (target.platform !== "win") {
      writePackage(stageAppDir, `@img/sharp-libvips-${os}-${arch}`, { os, cpu: arch });
    }
    const clipboardSuffix =
      target.platform === "win"
        ? `${os}-${arch}-msvc`
        : target.platform === "linux"
          ? `${os}-${arch}-gnu`
          : `${os}-${arch}`;
    writePackage(stageAppDir, `@mariozechner/clipboard-${clipboardSuffix}`, { os, cpu: arch });
    if (target.platform === "mac") {
      writePackage(stageAppDir, `@napi-rs/canvas-darwin-${arch}`, { os, cpu: arch });
      writePackage(stageAppDir, `@msgpackr-extract/msgpackr-extract-darwin-${arch}`, {
        os,
        cpu: arch,
      });
      const nodePtyRoot = join(stageAppDir, "node_modules", "node-pty");
      const nodePtyPrebuildRoot = join(nodePtyRoot, "prebuilds", `darwin-${arch}`);
      writeMachO(join(nodePtyPrebuildRoot, "pty.node"), arch);
      writeMachO(join(nodePtyPrebuildRoot, "spawn-helper"), arch);
      const onnxRoot = join(stageAppDir, "node_modules", "onnxruntime-node");
      mkdirSync(onnxRoot, { recursive: true });
      writeFileSync(
        join(onnxRoot, "package.json"),
        JSON.stringify({ name: "onnxruntime-node", version: "1.23.2" }),
      );
      const nativeRoot = join(onnxRoot, "bin", "napi-v6", "darwin", arch);
      writeMachO(join(nativeRoot, "onnxruntime_binding.node"), arch);
      writeMachO(join(nativeRoot, "libonnxruntime.1.23.2.dylib"), arch);
    }
  }
}

describe("resolveDesktopStageInstallArgs", () => {
  it("installs Intel macOS optional dependencies when cross-building on Apple Silicon", () => {
    expect(resolveDesktopStageInstallArgs({ platform: "mac", arch: "x64" })).toEqual([
      "install",
      "--frozen-lockfile",
      "--production",
      "--os",
      "darwin",
      "--cpu",
      "x64",
    ]);
  });

  it("installs both architectures for a universal macOS artifact", () => {
    expect(resolveDesktopStageInstallArgs({ platform: "mac", arch: "universal" })).toEqual([
      "install",
      "--frozen-lockfile",
      "--production",
      "--os",
      "darwin",
      "--cpu",
      "*",
    ]);
  });
});

describe("omitDesktopSigningSecrets", () => {
  it("keeps signing, notarization and release credentials away from dependency code", () => {
    expect(
      omitDesktopSigningSecrets({
        PATH: "/usr/bin",
        DJL_STATS_URL: "https://stats.example",
        CSC_LINK: "certificate",
        CSC_KEY_PASSWORD: "password",
        WIN_CSC_LINK: "certificate",
        APPLE_API_KEY: "/tmp/AuthKey.p8",
        APPLE_API_KEY_ID: "key",
        APPLE_API_ISSUER: "issuer",
        AZURE_CLIENT_ID: "client",
        AZURE_TENANT_ID: "tenant",
        ACTIONS_ID_TOKEN_REQUEST_TOKEN: "oidc",
        ACTIONS_ID_TOKEN_REQUEST_URL: "https://oidc.example",
        ACTIONS_RUNTIME_TOKEN: "runtime",
        OSS_ACCESS_KEY_SECRET: "oss",
        GH_TOKEN: "token",
        GITHUB_TOKEN: "token",
      }),
    ).toEqual({ PATH: "/usr/bin", DJL_STATS_URL: "https://stats.example" });
  });
});

describe("ensureDesktopStageExecutableHelpers", () => {
  it("repairs Bun-installed macOS node-pty helper permissions", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    const helper = join(stageAppDir, "node_modules/node-pty/prebuilds/darwin-x64/spawn-helper");
    writeMachO(helper, "x64");
    chmodSync(helper, 0o644);

    ensureDesktopStageExecutableHelpers({ stageAppDir, platform: "mac", arch: "x64" });

    expect(statSync(helper).mode & 0o111).not.toBe(0);
  });
});

describe("verifyDesktopStageNativeDependencies", () => {
  it("accepts native packages whose manifests match the target", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "x64" });

    expect(() =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: "mac",
        arch: "x64",
      }),
    ).not.toThrow();
  });

  it("fails closed when a host-architecture install omits target packages", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "arm64" });

    expect(() =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: "mac",
        arch: "x64",
      }),
    ).toThrow(
      /sharp-darwin-x64.*sharp-libvips-darwin-x64.*clipboard-darwin-x64.*canvas-darwin-x64.*msgpackr-extract-darwin-x64/s,
    );
  });

  it("requires both native architectures for universal macOS artifacts", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "arm64" });

    expect(() =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: "mac",
        arch: "universal",
      }),
    ).toThrow(/darwin-x64/);
  });

  it("rejects an Intel ONNX binding whose Mach-O payload is ARM64", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "x64" });
    writeMachO(
      join(
        stageAppDir,
        "node_modules/onnxruntime-node/bin/napi-v6/darwin/x64/onnxruntime_binding.node",
      ),
      "arm64",
    );

    expect(() =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: "mac",
        arch: "x64",
      }),
    ).toThrow(/onnxruntime_binding\.node.*x64.*arm64/i);
  });

  it("rejects a host node-pty build that would shadow the target prebuild", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "x64" });
    writeMachO(join(stageAppDir, "node_modules/node-pty/build/Release/pty.node"), "arm64");

    expect(() =>
      verifyDesktopStageNativeDependencies({
        stageAppDir,
        platform: "mac",
        arch: "x64",
      }),
    ).toThrow(/node-pty.*build\/Release\/pty\.node.*x64.*arm64/is);
  });
});

// A stage with what the staged install really leaves behind for a target.
function writeUnusedRuntimeFiles(stageAppDir: string, onnxSlices: ReadonlyArray<string>) {
  writePackage(stageAppDir, "@anthropic-ai/claude-agent-sdk", { os: "any", cpu: "any" });
  writePackage(stageAppDir, "@anthropic-ai/claude-agent-sdk-darwin-arm64", {
    os: "darwin",
    cpu: "arm64",
  });
  writeFileSync(
    join(stageAppDir, "node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude"),
    Buffer.alloc(1024),
  );
  writePackage(stageAppDir, "onnxruntime-web", { os: "any", cpu: "any" });
  writeFileSync(join(stageAppDir, "node_modules/onnxruntime-web/ort.wasm"), Buffer.alloc(4096));
  for (const slice of onnxSlices) {
    const directory = join(stageAppDir, "node_modules/onnxruntime-node/bin/napi-v6", slice);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, "onnxruntime_binding.node"), Buffer.alloc(2048));
  }
}

const relativeTo = (root: string, paths: ReadonlyArray<string>) =>
  paths.map((path) => path.slice(root.length + 1)).toSorted();

describe("listDesktopStageUnusedPaths", () => {
  const allSlices = ["darwin/arm64", "darwin/x64", "linux/x64", "win32/x64"];

  it("lists the bundled claude binary, onnxruntime-web and foreign ONNX slices for an arm64 Mac", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, allSlices);

    expect(
      relativeTo(
        stageAppDir,
        listDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" }),
      ),
    ).toEqual([
      "node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64",
      "node_modules/onnxruntime-node/bin/napi-v6/darwin/x64",
      "node_modules/onnxruntime-node/bin/napi-v6/linux/x64",
      "node_modules/onnxruntime-node/bin/napi-v6/win32/x64",
      "node_modules/onnxruntime-web",
    ]);
  });

  it("keeps both darwin ONNX slices for a universal Mac", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, allSlices);

    const unused = relativeTo(
      stageAppDir,
      listDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "universal" }),
    );

    expect(unused).not.toContain("node_modules/onnxruntime-node/bin/napi-v6/darwin/arm64");
    expect(unused).not.toContain("node_modules/onnxruntime-node/bin/napi-v6/darwin/x64");
  });

  it("keeps win32/x64 for Windows x64", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, allSlices);

    const unused = relativeTo(
      stageAppDir,
      listDesktopStageUnusedPaths({ stageAppDir, platform: "win", arch: "x64" }),
    );

    expect(unused).not.toContain("node_modules/onnxruntime-node/bin/napi-v6/win32/x64");
    expect(unused).toContain("node_modules/onnxruntime-node/bin/napi-v6/darwin/arm64");
  });

  it("never lists the Claude Agent SDK itself", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, allSlices);

    expect(
      relativeTo(
        stageAppDir,
        listDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" }),
      ),
    ).not.toContain("node_modules/@anthropic-ai/claude-agent-sdk");
  });
});

describe("pruneDesktopStageUnusedPaths", () => {
  it("removes the listed paths and reports their size", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, ["darwin/arm64", "linux/x64"]);

    const { removedBytes } = pruneDesktopStageUnusedPaths({
      stageAppDir,
      platform: "mac",
      arch: "arm64",
    });

    expect(listDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" })).toEqual(
      [],
    );
    expect(
      existsSync(join(stageAppDir, "node_modules/onnxruntime-node/bin/napi-v6/darwin/arm64")),
    ).toBe(true);
    expect(existsSync(join(stageAppDir, "node_modules/@anthropic-ai/claude-agent-sdk"))).toBe(true);
    // The claude stand-in (1024) and the Linux binding (2048), plus the two package manifests.
    expect(removedBytes).toBeGreaterThanOrEqual(1024 + 2048);
  });

  it("makes verification reject a stage that still carries a pruned package", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "arm64" });
    writePackage(stageAppDir, "@anthropic-ai/claude-agent-sdk-darwin-arm64", {
      os: "darwin",
      cpu: "arm64",
    });

    expect(() =>
      verifyDesktopStageNativeDependencies({ stageAppDir, platform: "mac", arch: "arm64" }),
    ).toThrow(/claude-agent-sdk-darwin-arm64 must not be packaged/);
  });
});

describe("onnxruntime-web stub", () => {
  // @huggingface/transformers lists onnxruntime-web as a regular dependency, and
  // electron-builder refuses to package when a regular dependency is missing.
  it("replaces onnxruntime-web with a manifest-only stub that keeps its name and version", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeUnusedRuntimeFiles(stageAppDir, ["darwin/arm64"]);
    writeFileSync(
      join(stageAppDir, "node_modules/onnxruntime-web/package.json"),
      JSON.stringify({
        name: "onnxruntime-web",
        version: "1.26.0-dev.20260416-b7804b056c",
        main: "dist/ort.node.min.js",
        dependencies: { protobufjs: "^7.2.4" },
      }),
    );

    pruneDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" });

    const stubDir = join(stageAppDir, "node_modules/onnxruntime-web");
    expect(readdirSync(stubDir)).toEqual(["package.json"]);
    const manifest = JSON.parse(readFileSync(join(stubDir, "package.json"), "utf8"));
    expect(manifest.name).toBe("onnxruntime-web");
    expect(manifest.version).toBe("1.26.0-dev.20260416-b7804b056c");
    expect(manifest.dependencies).toBeUndefined();
    expect(manifest.main).toBeUndefined();
  });

  it("does not list a stubbed onnxruntime-web, so verification passes after the prune", () => {
    const stageAppDir = mkdtempSync(join(tmpdir(), "djl-native-stage-"));
    writeRequiredPackages(stageAppDir, { platform: "mac", arch: "arm64" });
    writePackage(stageAppDir, "onnxruntime-web", { os: "any", cpu: "any" });
    writeFileSync(join(stageAppDir, "node_modules/onnxruntime-web/ort.wasm"), Buffer.alloc(16));

    pruneDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" });

    expect(listDesktopStageUnusedPaths({ stageAppDir, platform: "mac", arch: "arm64" })).toEqual(
      [],
    );
    expect(() =>
      verifyDesktopStageNativeDependencies({ stageAppDir, platform: "mac", arch: "arm64" }),
    ).not.toThrow();
  });
});
