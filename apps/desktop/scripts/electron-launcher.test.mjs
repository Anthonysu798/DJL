import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import * as launcher from "./electron-launcher.mjs";

const temporaryDirectories = [];

function createIconFixture(contents) {
  const directory = mkdtempSync(join(tmpdir(), "djl-electron-launcher-"));
  temporaryDirectories.push(directory);
  const iconPath = join(directory, "icon.icns");
  writeFileSync(iconPath, contents);
  return iconPath;
}

function requireMetadataBuilder() {
  expect(launcher.buildMacLauncherMetadata).toBeTypeOf("function");
  return launcher.buildMacLauncherMetadata;
}

function metadataInput(iconPath) {
  return {
    appBundleId: "com.example.djl.dev",
    appDisplayName: "DJL (Dev)",
    iconPath,
    microphoneUsageDescription: "DJL needs microphone access.",
    sourceAppBundlePath: "/Applications/Electron.app",
    sourceAppMtimeMs: 1234,
  };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { force: true, recursive: true });
  }
});

describe("macOS Electron launcher cache metadata", () => {
  it("invalidates when the branded application identity changes", () => {
    const buildMetadata = requireMetadataBuilder();
    if (typeof buildMetadata !== "function") return;
    const iconPath = createIconFixture("djl-icon");
    const input = metadataInput(iconPath);

    const djlMetadata = buildMetadata(input);

    expect(
      buildMetadata({
        ...input,
        appDisplayName: "Another App (Dev)",
      }),
    ).not.toEqual(djlMetadata);
    expect(
      buildMetadata({
        ...input,
        appBundleId: "com.example.another.dev",
      }),
    ).not.toEqual(djlMetadata);
  });

  it("invalidates when icon bytes change without an mtime change", () => {
    const buildMetadata = requireMetadataBuilder();
    if (typeof buildMetadata !== "function") return;
    const iconPath = createIconFixture("old-djl-icon");
    const input = metadataInput(iconPath);
    const originalTimes = statSync(iconPath);

    const oldMetadata = buildMetadata(input);
    writeFileSync(iconPath, "new-djl-icon");
    utimesSync(iconPath, originalTimes.atime, originalTimes.mtime);

    expect(buildMetadata(input)).not.toEqual(oldMetadata);
  });
});

describe.runIf(process.platform === "darwin")("macOS Electron launcher signing", () => {
  function createSignedAppFixture() {
    const directory = mkdtempSync(join(tmpdir(), "djl-electron-launcher-sign-"));
    temporaryDirectories.push(directory);
    const appPath = join(directory, "Fixture.app");
    mkdirSync(join(appPath, "Contents", "MacOS"), { recursive: true });
    copyFileSync("/usr/bin/true", join(appPath, "Contents", "MacOS", "Fixture"));
    writeFileSync(
      join(appPath, "Contents", "Info.plist"),
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Fixture</string>
<key>CFBundleIdentifier</key><string>com.example.fixture</string>
</dict></plist>
`,
    );
    expect(spawnSync("codesign", ["--force", "--sign", "-", appPath]).status).toBe(0);
    return appPath;
  }

  const verify = (appPath) =>
    spawnSync("codesign", ["--verify", "--deep", "--strict", appPath], { encoding: "utf8" });

  it("re-signs a bundle whose Info.plist was patched so macOS trusts it for the microphone", () => {
    const appPath = createSignedAppFixture();
    spawnSync("plutil", [
      "-replace",
      "CFBundleIdentifier",
      "-string",
      "com.example.fixture.dev",
      join(appPath, "Contents", "Info.plist"),
    ]);
    expect(verify(appPath).status).not.toBe(0);

    launcher.signMacAppBundle(appPath);

    expect(verify(appPath).status).toBe(0);
    const details = spawnSync("codesign", ["-dv", appPath], { encoding: "utf8" });
    expect(details.stderr).toContain("Identifier=com.example.fixture.dev");
  });
});
