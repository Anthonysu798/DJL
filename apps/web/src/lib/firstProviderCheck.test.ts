import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isFirstProviderCheckDone,
  resetFirstProviderCheckForTests,
  startFirstProviderCheck,
  subscribeFirstProviderCheck,
} from "./firstProviderCheck";

describe("first provider check", () => {
  afterEach(() => resetFirstProviderCheckForTests());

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

  it("counts a failed refresh as done, so nothing waits on it forever", async () => {
    startFirstProviderCheck(() => Promise.reject(new Error("offline")));
    await vi.waitFor(() => expect(isFirstProviderCheckDone()).toBe(true));
  });
});
