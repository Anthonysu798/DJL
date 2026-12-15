import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ensureOwnerToken,
  readOwnerToken,
  readReadyFile,
  removeReadyFile,
  servePaths,
  serverVersion,
  writeReadyFile,
} from "./serveFiles";

let baseDir: string;
beforeEach(() => {
  baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-serve-files-"));
});
afterEach(() => {
  fs.rmSync(baseDir, { recursive: true, force: true });
});

const mode = (file: string) => fs.statSync(file).mode & 0o777;

describe("owner token", () => {
  it("is made once, kept private, and reused on later starts", () => {
    const first = ensureOwnerToken(baseDir);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    const { dir, ownerToken } = servePaths(baseDir);
    expect(ownerToken).toBe(path.join(baseDir, "serve", "owner-token"));
    if (process.platform !== "win32") {
      expect(mode(ownerToken)).toBe(0o600);
      expect(mode(dir)).toBe(0o700);
    }
    expect(ensureOwnerToken(baseDir)).toBe(first);
    expect(readOwnerToken(baseDir)).toBe(first);
  });

  it("replaces a damaged token file", () => {
    fs.mkdirSync(path.join(baseDir, "serve"), { recursive: true });
    fs.writeFileSync(servePaths(baseDir).ownerToken, "nope");
    expect(ensureOwnerToken(baseDir)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("ready.json", () => {
  it("holds what the SSH installer reads and goes away on clean exit", () => {
    const ready = {
      pid: process.pid,
      port: 3995,
      host: "127.0.0.1",
      version: "1.2.3",
      machineName: "vps",
      startedAt: "2026-12-13T00:00:00.000Z",
    };
    writeReadyFile(baseDir, ready);
    const file = servePaths(baseDir).ready;
    expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual(ready);
    if (process.platform !== "win32") expect(mode(file)).toBe(0o600);
    expect(readReadyFile(baseDir)).toEqual(ready);
    removeReadyFile(baseDir);
    expect(fs.existsSync(file)).toBe(false);
  });

  it("is left alone when another process wrote it", () => {
    writeReadyFile(baseDir, {
      pid: process.pid + 1,
      port: 1,
      host: "127.0.0.1",
      version: "x",
      machineName: "m",
      startedAt: "t",
    });
    removeReadyFile(baseDir);
    expect(readReadyFile(baseDir)?.pid).toBe(process.pid + 1);
  });
});

describe("serverVersion", () => {
  it("prefers the bundle's VERSION file", () => {
    fs.writeFileSync(path.join(baseDir, "VERSION"), "0.9.1\n");
    expect(serverVersion({ DJL_BUNDLE_ROOT: baseDir })).toBe("0.9.1");
    expect(serverVersion({})).toMatch(/^\d+\.\d+/);
  });
});
