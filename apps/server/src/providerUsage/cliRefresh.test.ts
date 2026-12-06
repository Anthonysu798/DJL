import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { __resetCliCredentialRefresher, makeCliCredentialRefresher } from "./cliRefresh";

const dirs: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  __resetCliCredentialRefresher();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("makeCliCredentialRefresher", () => {
  it("runs the Claude binary configured in settings, not the one on PATH", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "djl-cli-refresh-"));
    dirs.push(dir);
    const marker = path.join(dir, "ran.txt");
    const binary = path.join(dir, "my-claude");
    writeFileSync(binary, `#!/bin/sh\necho "$@" > "${marker}"\n`);
    chmodSync(binary, 0o755);
    // Nothing named `claude` on PATH: only the configured binary can run.
    vi.stubEnv("PATH", dir);

    const refresh = makeCliCredentialRefresher({ homeDir: dir, claudeBinaryPath: binary });

    await expect(refresh("claudeAgent")).resolves.toBe(true);
    expect(existsSync(marker)).toBe(true);
    expect(readFileSync(marker, "utf8").trim()).toBe("auth status");
  });
});
