import type { BotAvatar, BotVoice } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import type { AutoReadInput } from "~/bots/botAutoRead";
import { readSpeakingKey, stopSpeaking } from "~/lib/speech";

import { BotCallOverlay, type BotCallOverlayProps } from "./BotCallOverlay";
import "../../index.css";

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

// A real (silent) stream, so the recorder runs and releasing the microphone can be observed.
let micTracks: MediaStreamTrack[] = [];
beforeEach(() => {
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  // Headless Chromium keeps an AudioContext suspended until a click; the app's Call is one.
  vi.spyOn(AudioContext.prototype, "resume").mockResolvedValue(undefined);
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockImplementation(async () => {
    const stream = new AudioContext().createMediaStreamDestination().stream;
    micTracks.push(...stream.getTracks());
    return stream;
  });
});

afterEach(async () => {
  stopSpeaking();
  await cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  synth.speak.mockClear();
  synth.cancel.mockClear();
  micTracks = [];
});

const avatar: BotAvatar = { emoji: "🔭", color: "#2563EB", image: null };
const voice: BotVoice = { autoRead: false, voiceName: "Daniel", rate: 1.25 };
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
    {
      id: "m1",
      role: "assistant",
      text: "You have **two** meetings.",
      turnId: "t1",
      streaming: false,
    },
  ],
};

function props(overrides: Partial<BotCallOverlayProps> = {}): BotCallOverlayProps {
  return {
    threadId: "thread-1",
    name: "Scout",
    avatar,
    voice,
    paused: false,
    turn: running,
    transcribe: vi.fn(async () => "hello"),
    send: vi.fn(async () => true),
    onClose: vi.fn(),
    ...overrides,
  };
}

describe("BotCallOverlay", () => {
  it("End closes the overlay and stops speech", async () => {
    const base = props();
    const { rerender } = await render(<BotCallOverlay {...base} />);
    const dialog = page.getByRole("dialog", { name: "Call with Scout" });
    await expect.element(dialog).toBeInTheDocument();
    // Focus moves into the call.
    await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
    await expect.poll(() => micTracks.length).toBe(1);

    // The bot's answer is spoken with its voice; the microphone is off while it talks.
    await rerender(<BotCallOverlay {...base} turn={completed} />);
    await expect.poll(() => synth.speak.mock.calls.length).toBe(1);
    const utterance = synth.speak.mock.calls[0]![0];
    expect(utterance.text).toBe("You have two meetings.");
    expect(utterance.voice?.name).toBe("Daniel");
    expect(utterance.rate).toBe(1.25);
    expect(readSpeakingKey()).toBe("thread-1:call");
    await expect.element(page.getByText("You have two meetings.")).toBeInTheDocument();
    await expect.poll(() => micTracks.every((track) => track.readyState === "ended")).toBe(true);

    await page.getByRole("button", { name: "End call" }).click();
    expect(base.onClose).toHaveBeenCalledTimes(1);
    expect(synth.cancel).toHaveBeenCalled();
    expect(readSpeakingKey()).toBeNull();
  });

  it("Escape ends the call and releases the microphone", async () => {
    const base = props();
    await render(<BotCallOverlay {...base} />);
    await expect.poll(() => micTracks.length).toBe(1);
    await userEvent.keyboard("{Escape}");
    expect(base.onClose).toHaveBeenCalledTimes(1);
    await expect.poll(() => micTracks.every((track) => track.readyState === "ended")).toBe(true);
  });

  it("pauses for an approval and lets the chat take the answer", async () => {
    const base = props({ paused: true });
    const { rerender } = await render(<BotCallOverlay {...base} />);
    await expect.element(page.getByText("Waiting for your answer in the chat")).toBeInTheDocument();
    expect(micTracks).toHaveLength(0);
    await rerender(<BotCallOverlay {...base} paused={false} />);
    await expect.element(page.getByText("Listening…")).toBeInTheDocument();
    await expect.poll(() => micTracks.length).toBe(1);
  });

  it("Mute releases the microphone and Unmute takes it again", async () => {
    await render(<BotCallOverlay {...props()} />);
    await expect.poll(() => micTracks.length).toBe(1);
    await page.getByRole("button", { name: "Mute" }).click();
    await expect.poll(() => micTracks[0]!.readyState).toBe("ended");
    await page.getByRole("button", { name: "Unmute" }).click();
    await expect.poll(() => micTracks.length).toBe(2);
  });
});
