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

// The "microphone" is a real tone whose loudness the test sets, so the recorder, its levels and
// silence detection all run for real, and releasing the microphone can be observed.
let micTracks: MediaStreamTrack[] = [];
let micGain: GainNode | null = null;
const talk = () => micGain!.gain.setValueAtTime(0.5, 0);
const hush = () => micGain!.gain.setValueAtTime(0, 0);
beforeEach(async () => {
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  // Audio only runs after a click on the page, like the Call click in the app.
  await render(<button type="button">Start</button>);
  await page.getByRole("button", { name: "Start" }).click();
  await cleanup();
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockImplementation(async () => {
    const context = new AudioContext();
    await context.resume();
    const tone = context.createOscillator();
    micGain = context.createGain();
    micGain.gain.value = 0;
    const destination = context.createMediaStreamDestination();
    tone.connect(micGain).connect(destination);
    tone.start();
    micTracks.push(...destination.stream.getTracks());
    return destination.stream;
  });
});

function deferred<T>() {
  let resolve: ((value: T) => void) | undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve: (value: T) => resolve?.(value) };
}

/** Says something and stops, so the call hears an utterance end. */
async function sayAndStop() {
  await expect.poll(() => micGain !== null && micTracks.at(-1)?.readyState === "live").toBe(true);
  talk();
  await new Promise((resolve) => setTimeout(resolve, 600));
  hush();
}

afterEach(async () => {
  stopSpeaking();
  await cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  synth.speak.mockClear();
  synth.cancel.mockClear();
  micTracks = [];
  micGain = null;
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

  it("a transcription that lands after the call paused is never sent", async () => {
    const transcription = deferred<string>();
    const transcribe = vi.fn(() => transcription.promise);
    const base = props({ transcribe });
    const { rerender } = await render(<BotCallOverlay {...base} />);
    await sayAndStop();
    await expect.poll(() => transcribe.mock.calls.length, { timeout: 5_000 }).toBe(1);
    await rerender(<BotCallOverlay {...base} paused />);
    await expect.element(page.getByText("Waiting for your answer in the chat")).toBeInTheDocument();
    transcription.resolve("yes do it");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(base.send).not.toHaveBeenCalled();
  });

  it("sends what it heard, and a failed send says so", async () => {
    const send = vi.fn(async () => {
      throw new Error("socket closed");
    });
    await render(<BotCallOverlay {...props({ send })} />);
    await sayAndStop();
    await expect.poll(() => send.mock.calls.length, { timeout: 5_000 }).toBe(1);
    expect(send).toHaveBeenCalledWith("hello");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't send that to the chat. Say it again.");
  });

  it("Tab stays inside the full call", async () => {
    await render(
      <>
        <button type="button">Outside before</button>
        <div style={{ position: "relative", height: 600 }}>
          <BotCallOverlay {...props()} />
        </div>
        <button type="button">Outside after</button>
      </>,
    );
    const dialog = page.getByRole("dialog", { name: "Call with Scout" });
    await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
    for (const key of [
      "{Tab}",
      "{Tab}",
      "{Tab}",
      "{Shift>}{Tab}{/Shift}",
      "{Shift>}{Tab}{/Shift}",
    ]) {
      await userEvent.keyboard(key);
      expect(dialog.element().contains(document.activeElement)).toBe(true);
    }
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
