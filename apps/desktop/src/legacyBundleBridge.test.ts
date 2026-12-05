import { describe, expect, it } from "vitest";

import {
  currentDjlDesignatedRequirement,
  installCurrentDjlOverLegacyBundle,
  parseMacUpdateManifest,
  resolveRunningAppBundle,
  selectMacUpdateZip,
  type LegacyBundleBridgeDeps,
} from "./legacyBundleBridge";

const MANIFEST = `version: 0.8.0
files:
  - url: ../releases/0.8.0/DJL-0.8.0-arm64.zip
    sha512: armsha==
    size: 11
  - url: ../releases/0.8.0/DJL-0.8.0-arm64.dmg
    sha512: armdmg==
    size: 99
  - url: ../releases/0.8.0/DJL-0.8.0-x64.zip
    sha512: x64sha==
    size: 22
releaseDate: '2026-12-05T12:29:59.297Z'
`;

const PRIMARY = "https://oss.example/stable/desktop-mac.yml";
const FALLBACK = "https://github.com/Anthonysu798/DJL/releases/latest/download/desktop-mac.yml";

function harness(overrides: Partial<LegacyBundleBridgeDeps> = {}) {
  const paths = new Set(["/Applications/DJL.app"]);
  const calls: string[] = [];
  let tempCount = 0;
  const deps: LegacyBundleBridgeDeps = {
    manifestUrls: [PRIMARY, FALLBACK],
    execPath: "/Applications/DJL.app/Contents/MacOS/DJL",
    isArm64Mac: true,
    tmpdir: "/tmp",
    fetchText: async (url) => {
      calls.push(`fetch ${url}`);
      return MANIFEST;
    },
    download: async (url, destination) => {
      calls.push(`download ${url} -> ${destination}`);
      paths.add(destination);
    },
    fileSize: async () => 11,
    sha512Base64: async () => "armsha==",
    run: async (command, args) => {
      calls.push(`${command} ${args.join(" ")}`);
      if (command === "/usr/bin/ditto") paths.add(`${args[3]}/DJL.app`);
    },
    makeTempDir: async (parent, prefix) => {
      tempCount += 1;
      const dir = `${parent}/${prefix}${tempCount}`;
      paths.add(dir);
      return dir;
    },
    exists: async (path) => paths.has(path),
    rename: async (from, to) => {
      if (!paths.has(from)) throw new Error(`missing ${from}`);
      calls.push(`rename ${from} -> ${to}`);
      paths.delete(from);
      paths.add(to);
    },
    remove: async (path) => {
      calls.push(`remove ${path}`);
      for (const existing of paths) {
        if (existing === path || existing.startsWith(`${path}/`)) paths.delete(existing);
      }
    },
    log: () => undefined,
    ...overrides,
  };
  return { deps, calls, paths };
}

describe("legacy bundle bridge manifest handling", () => {
  it("parses electron-builder mac manifests", () => {
    const manifest = parseMacUpdateManifest(MANIFEST);
    expect(manifest.version).toBe("0.8.0");
    expect(manifest.files).toHaveLength(3);
    expect(manifest.files[2]).toEqual({
      url: "../releases/0.8.0/DJL-0.8.0-x64.zip",
      sha512: "x64sha==",
      size: 22,
    });
  });

  it("rejects manifests without files or with incomplete entries", () => {
    expect(() => parseMacUpdateManifest("version: 1.0.0\n")).toThrow(/lists no files/);
    expect(() =>
      parseMacUpdateManifest("version: 1.0.0\nfiles:\n  - url: a.zip\n    size: 3\n"),
    ).toThrow(/incomplete/);
  });

  it("picks the zip for the Mac's architecture", () => {
    const { files } = parseMacUpdateManifest(MANIFEST);
    expect(selectMacUpdateZip(files, true).url).toContain("arm64.zip");
    expect(selectMacUpdateZip(files, false).url).toContain("x64.zip");
  });

  it("requires DJL's identifier and team, not the legacy identifier", () => {
    const requirement = currentDjlDesignatedRequirement();
    expect(requirement).toContain('identifier "app.djl.desktop"');
    expect(requirement).toContain('certificate leaf[subject.OU] = "U76N9JSK4M"');
    expect(requirement).not.toContain("synara");
  });

  it("finds the running bundle from the executable path", () => {
    expect(resolveRunningAppBundle("/Applications/DJL.app/Contents/MacOS/DJL")).toBe(
      "/Applications/DJL.app",
    );
    expect(resolveRunningAppBundle("/usr/local/bin/electron")).toBeNull();
  });
});

describe("installCurrentDjlOverLegacyBundle", () => {
  it("downloads, verifies and swaps in the current bundle", async () => {
    const { deps, calls, paths } = harness();

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result).toEqual({
      status: "installed",
      version: "0.8.0",
      bundlePath: "/Applications/DJL.app",
    });
    expect(calls).toContain(
      "download https://oss.example/releases/0.8.0/DJL-0.8.0-arm64.zip -> /tmp/djl-legacy-bridge-1/update.zip",
    );
    const verify = calls.findIndex((call) => call.startsWith("/usr/bin/codesign --verify"));
    const assess = calls.findIndex((call) => call.startsWith("/usr/sbin/spctl --assess"));
    const swap = calls.findIndex((call) => call.startsWith("rename /Applications/DJL.app ->"));
    expect(verify).toBeGreaterThan(-1);
    expect(assess).toBeGreaterThan(verify);
    expect(swap).toBeGreaterThan(assess);
    expect(paths.has("/Applications/DJL.app")).toBe(true);
    // The old bundle and both temporary directories are gone.
    expect([...paths]).toEqual(["/Applications/DJL.app"]);
  });

  it("falls back to the next manifest when the first cannot be read", async () => {
    const { deps, calls } = harness({
      fetchText: async (url) => {
        if (url === PRIMARY) throw new Error("timeout");
        return MANIFEST.replaceAll("../releases/0.8.0/", "");
      },
    });

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result.status).toBe("installed");
    expect(calls).toContain(
      "download https://github.com/Anthonysu798/DJL/releases/latest/download/DJL-0.8.0-arm64.zip -> /tmp/djl-legacy-bridge-1/update.zip",
    );
  });

  it("refuses a download whose checksum does not match", async () => {
    const { deps, calls, paths } = harness({ sha512Base64: async () => "tampered==" });

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result).toMatchObject({ status: "failed", stage: "verify-download" });
    expect(calls.some((call) => call.startsWith("rename"))).toBe(false);
    expect([...paths]).toEqual(["/Applications/DJL.app"]);
  });

  it("refuses a bundle that is not DJL's signed and notarized app", async () => {
    const { deps, calls } = harness({
      run: async (command, args) => {
        if (command === "/usr/bin/ditto") return;
        if (command === "/usr/bin/codesign") throw new Error("failed to satisfy requirement");
        void args;
      },
      exists: async () => true,
    });

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result).toMatchObject({ status: "failed", stage: "verify-signature" });
    expect(calls.some((call) => call.startsWith("rename"))).toBe(false);
  });

  it("puts the legacy bundle back when the new one cannot take its place", async () => {
    let renames = 0;
    const { deps, calls, paths } = harness();
    const rename = deps.rename;

    const result = await installCurrentDjlOverLegacyBundle({
      ...deps,
      rename: async (from, to) => {
        renames += 1;
        if (renames === 2) throw new Error("permission denied");
        await rename(from, to);
      },
    });

    expect(result).toMatchObject({ status: "failed", stage: "replace" });
    expect(paths.has("/Applications/DJL.app")).toBe(true);
    expect(calls.filter((call) => call.startsWith("rename"))).toEqual([
      "rename /Applications/DJL.app -> /Applications/.djl-legacy-bridge-2/legacy.app",
      "rename /Applications/.djl-legacy-bridge-2/legacy.app -> /Applications/DJL.app",
    ]);
  });

  it("keeps the name of a renamed install", async () => {
    const { deps, calls, paths } = harness({
      execPath: "/Applications/DJL 2.app/Contents/MacOS/DJL",
    });
    paths.add("/Applications/DJL 2.app");

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result).toMatchObject({ status: "installed", bundlePath: "/Applications/DJL 2.app" });
    expect(calls).toContain(
      "rename /Applications/.djl-legacy-bridge-2/DJL.app -> /Applications/DJL 2.app",
    );
  });

  it("does nothing when running from a translocated copy", async () => {
    const { deps, calls } = harness({
      execPath: "/private/var/folders/x/AppTranslocation/ABC/d/DJL.app/Contents/MacOS/DJL",
    });

    const result = await installCurrentDjlOverLegacyBundle(deps);

    expect(result).toMatchObject({ status: "failed", stage: "locate" });
    expect(calls).toEqual([]);
  });
});
