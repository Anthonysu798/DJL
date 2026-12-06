import type { ServerProviderStatus } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FIRST_PROVIDER_CHECK_TIMEOUT_MS,
  isFirstProviderCheckDone,
  providerStatusesNeverChecked,
  resetFirstProviderCheckForTests,
  startFirstProviderCheck,
  subscribeFirstProviderCheck,
} from "./firstProviderCheck";

const status = (provider: ServerProviderStatus["provider"]): ServerProviderStatus => ({
  provider,
  status: "error",
  available: false,
  authStatus: "unknown",
  checkedAt: "2026-12-06T10:00:00.000Z",
});

describe("first provider check", () => {
  afterEach(() => {
    resetFirstProviderCheckForTests();
    vi.useRealTimers();
  });

  it("is outstanding until the first refresh lands, and asks for it only once", async () => {
    let land!: () => void;
    const refresh = vi.fn(() => new Promise<void>((resolve) => (land = resolve)));
    const listener = vi.fn();
    subscribeFirstProviderCheck(listener);

    expect(isFirstProviderCheckDone()).toBe(false);
    startFirstProviderCheck(refresh);
    startFirstProviderCheck(refresh);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(isFirstProviderCheckDone()).toBe(false);

    land();
    await vi.waitFor(() => expect(isFirstProviderCheckDone()).toBe(true));
    expect(listener).toHaveBeenCalledTimes(1);
    startFirstProviderCheck(refresh);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("counts a refresh that never answers as done after the timeout", async () => {
    vi.useFakeTimers();
    startFirstProviderCheck(() => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(FIRST_PROVIDER_CHECK_TIMEOUT_MS - 1);
    expect(isFirstProviderCheckDone()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isFirstProviderCheckDone()).toBe(true);
  });

  it("drops a check that was in flight when it is reset", async () => {
    let land!: () => void;
    startFirstProviderCheck(() => new Promise<void>((resolve) => (land = resolve)));
    resetFirstProviderCheckForTests();
    land();
    await Promise.resolve();
    await Promise.resolve();
    expect(isFirstProviderCheckDone()).toBe(false);
  });
});

describe("providerStatusesNeverChecked", () => {
  it("is true only while the server knows nothing beyond Local chat", () => {
    // A first launch: no saved statuses, the startup check still running.
    expect(providerStatusesNeverChecked([status("localChat")])).toBe(true);
    expect(providerStatusesNeverChecked([])).toBe(true);
    // Saved or checked statuses, even all failing (signed out, local-only), are an answer.
    expect(providerStatusesNeverChecked([status("localChat"), status("claudeAgent")])).toBe(false);
    expect(providerStatusesNeverChecked([status("codex")])).toBe(false);
  });
});
