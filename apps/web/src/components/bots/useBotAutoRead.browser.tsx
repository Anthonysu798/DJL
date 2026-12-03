import type { BotVoice } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "vitest-browser-react";

import { type AutoReadInput } from "~/bots/botAutoRead";
import { useBotAutoRead } from "~/bots/useBotAutoRead";
import { readSpeakingKey, stopSpeaking } from "~/lib/speech";

class FakeUtterance extends EventTarget {
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  constructor(readonly text: string) {
    super();
  }
}

const synth = {
  speak: vi.fn<(utterance: FakeUtterance) => void>(),
  cancel: vi.fn(),
  getVoices: vi.fn(() => [{ name: "Daniel" }] as SpeechSynthesisVoice[]),
};

beforeEach(() => {
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
});

afterEach(async () => {
  stopSpeaking();
  await cleanup();
  vi.unstubAllGlobals();
  synth.speak.mockClear();
  synth.cancel.mockClear();
});

const voice: BotVoice = { autoRead: true, voiceName: "Daniel", rate: 1.5 };
const running: AutoReadInput = {
  latestTurn: { turnId: "t1", state: "running", completedAt: null, assistantMessageId: null },
  settled: false,
  messages: [],
};
const completed: AutoReadInput = {
  latestTurn: {
    turnId: "t1",
    state: "completed",
    completedAt: "2026-12-01T10:00:05.000Z",
    assistantMessageId: "m1",
  },
  settled: true,
  messages: [
    { id: "m1", role: "assistant", text: "Done. See `out.txt`.", turnId: "t1", streaming: false },
  ],
};

type Props = AutoReadInput & { threadId: string; voice: BotVoice | null };

describe("useBotAutoRead", () => {
  it("speaks a turn that completes while open with the bot's voice, once, and stops on close", async () => {
    const { rerender, unmount } = await renderHook((props?: Props) => useBotAutoRead(props!), {
      initialProps: { threadId: "thread-1", voice, ...running },
    });
    expect(synth.speak).not.toHaveBeenCalled();
    await rerender({ threadId: "thread-1", voice, ...completed });
    expect(synth.speak).toHaveBeenCalledTimes(1);
    const utterance = synth.speak.mock.calls[0]![0];
    expect(utterance.text).toBe("Done. See out.txt.");
    expect(utterance.voice?.name).toBe("Daniel");
    expect(utterance.rate).toBe(1.5);
    expect(readSpeakingKey()).toBe("thread-1:m1");

    await rerender({ threadId: "thread-1", voice: { ...voice }, ...completed });
    expect(synth.speak).toHaveBeenCalledTimes(1);

    await unmount();
    expect(readSpeakingKey()).toBeNull();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it("stays quiet for history and when auto-read is off", async () => {
    const { rerender } = await renderHook((props?: Props) => useBotAutoRead(props!), {
      initialProps: { threadId: "thread-1", voice, ...completed },
    });
    await rerender({ threadId: "thread-1", voice: { ...voice, autoRead: false }, ...running });
    await rerender({ threadId: "thread-1", voice: { ...voice, autoRead: false }, ...completed });
    // Turning auto-read on afterwards does not read the turn that already ended.
    await rerender({ threadId: "thread-1", voice, ...completed });
    expect(synth.speak).not.toHaveBeenCalled();
  });
});
