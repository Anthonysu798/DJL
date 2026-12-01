import { type ServerProviderStatus, ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { isBotCallAvailable, useBotCallStore } from "./botCallStore";

const status = (overrides: Partial<ServerProviderStatus> = {}): ServerProviderStatus => ({
  provider: "codex",
  status: "ready",
  available: true,
  authStatus: "authenticated",
  checkedAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

afterEach(() => useBotCallStore.getState().close());

describe("botCallStore", () => {
  it("open remembers the chat and close forgets it", () => {
    expect(useBotCallStore.getState().openThreadId).toBeNull();
    useBotCallStore.getState().open(ThreadId.makeUnsafe("t-1"));
    expect(useBotCallStore.getState().openThreadId).toBe("t-1");
    useBotCallStore.getState().close();
    expect(useBotCallStore.getState().openThreadId).toBeNull();
  });
});

describe("isBotCallAvailable", () => {
  it("needs voice transcription to be reported available", () => {
    expect(isBotCallAvailable([status({ voiceTranscriptionAvailable: true })])).toBe(true);
    expect(isBotCallAvailable([status({ voiceTranscriptionAvailable: false })])).toBe(false);
    expect(isBotCallAvailable([status()])).toBe(false);
    expect(isBotCallAvailable([])).toBe(false);
  });

  it("reads the voice provider, not others", () => {
    expect(
      isBotCallAvailable([status({ provider: "claudeAgent", voiceTranscriptionAvailable: true })]),
    ).toBe(false);
  });
});
