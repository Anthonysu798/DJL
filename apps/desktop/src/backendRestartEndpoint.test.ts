// FILE: backendRestartEndpoint.test.ts
// Purpose: A backend that crashes comes back on the port the open window already dials.
// The renderer's transports pin the endpoint they were given, so a new port strands them on
// ECONNREFUSED until the window reloads.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, it, vi } from "vitest";

describe("restartBackendAfterCrash source behavior without Electron or a backend", () => {
  const source = readFileSync(new URL("./desktopMain.ts", import.meta.url), "utf8");
  const implementations = Array.from(
    source.matchAll(
      /^async function restartBackendAfterCrash\(reason: string\): Promise<void> \{\r?\n([\s\S]*?)^\}\r?$/gm,
    ),
  );
  const body = implementations[0]?.[1];
  if (implementations.length !== 1 || body === undefined) {
    throw new Error(
      "Expected exactly one restartBackendAfterCrash implementation in desktopMain.ts",
    );
  }

  // Execute the real function body, not desktopMain.ts startup, with only synthetic side effects.
  async function restartWith(backendPort: number) {
    const context = {
      reason: "backend exited unexpectedly",
      isQuitting: false,
      backendProcess: null,
      backendPort,
      backendHttpUrl: `http://127.0.0.1:${backendPort}`,
      cancelBackendReadinessWait: vi.fn(),
      reserveBackendEndpoint: vi.fn(async () => {
        context.backendPort = 61_000;
        context.backendHttpUrl = "http://127.0.0.1:61000";
      }),
      scheduleBackendRestart: vi.fn(),
      formatErrorMessage: String,
      startBackend: vi.fn(),
      ensureInitialBackendWindowOpen: vi.fn(),
    };
    await runInNewContext(`(async () => {\n${body}\n})()`, context);
    return context;
  }

  it("restarts on the port the window is already connected to", async () => {
    const result = await restartWith(52_884);

    expect(result.reserveBackendEndpoint).not.toHaveBeenCalled();
    expect(result.startBackend).toHaveBeenCalledTimes(1);
    expect(result.ensureInitialBackendWindowOpen).toHaveBeenCalledWith("http://127.0.0.1:52884");
  });

  it("reserves a port when none was ever reserved", async () => {
    const result = await restartWith(0);

    expect(result.reserveBackendEndpoint).toHaveBeenCalledTimes(1);
    expect(result.ensureInitialBackendWindowOpen).toHaveBeenCalledWith("http://127.0.0.1:61000");
  });
});
