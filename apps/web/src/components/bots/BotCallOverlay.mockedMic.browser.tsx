// BotCallOverlay with a stand-in microphone whose recordings end at once, so keyboard, focus and
// the moments between React renders can be tested without real audio.
import type { BotAvatar, BotVoice } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import type { AutoReadInput } from "~/bots/botAutoRead";

import { BotCallOverlay, type BotCallOverlayProps } from "./BotCallOverlay";
import "../../index.css";

const mic = vi.hoisted(() => ({ step: "listen" as "listen" | "end" }));

vi.mock("~/lib/voiceRecorder", async () => {
  const { useState } = await import("react");
  return {
    useVoiceRecorder: () => {
      const [isRecording, setIsRecording] = useState(false);
      return {
        isRecording,
        durationMs: 0,
        waveformLevels: [],
        startRecording: async () => setIsRecording(true),
        // The recording is ready immediately, before React renders the "Sending…" state.
        stopRecording: () => {
          setIsRecording(false);
          return Promise.resolve({
            audioBase64: "AAAA",
            mimeType: "audio/wav" as const,
            sampleRateHz: 16_000,
            durationMs: 500,
          });
        },
        cancelRecording: async () => setIsRecording(false),
      };
    },
  };
});
vi.mock("~/bots/botCall", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/bots/botCall")>()),
  stepUtterance: () => mic.step,
}));

afterEach(async () => {
  await cleanup();
  mic.step = "listen";
});

const avatar: BotAvatar = { emoji: "🔭", color: "#2563EB", image: null };
const voice: BotVoice = { autoRead: false, voiceName: null, rate: 1 };
const running: AutoReadInput = {
  latestTurn: { turnId: "t1", state: "running", completedAt: null, assistantMessageId: null },
  settled: false,
  messages: [],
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

const escapeOn = (target: EventTarget) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );

describe("BotCallOverlay (stand-in microphone)", () => {
  it("a transcription ready before React renders is still sent", async () => {
    mic.step = "end";
    const base = props();
    await render(<BotCallOverlay {...base} />);
    await vi.waitFor(() => expect(base.send).toHaveBeenCalledWith("hello"), { timeout: 3_000 });
  });

  it("Escape typed in another field is that field's; on the page it ends the call", async () => {
    const base = props();
    await render(
      <>
        <input aria-label="Elsewhere" />
        <BotCallOverlay {...base} />
      </>,
    );
    await expect.element(page.getByRole("dialog", { name: "Call with Scout" })).toBeVisible();
    const elsewhere = page.getByRole("textbox", { name: "Elsewhere" }).element() as HTMLElement;
    elsewhere.focus();
    escapeOn(elsewhere);
    expect(base.onClose).not.toHaveBeenCalled();

    elsewhere.blur();
    escapeOn(document.body);
    expect(base.onClose).toHaveBeenCalledTimes(1);
  });

  it("ending the call gives focus back to where it was", async () => {
    const base = props();
    const screen = (calling: boolean) => (
      <>
        <button type="button">Composer</button>
        {calling ? <BotCallOverlay {...base} /> : null}
      </>
    );
    const { rerender } = await render(screen(false));
    const composer = page.getByRole("button", { name: "Composer" }).element() as HTMLElement;
    composer.focus();
    await rerender(screen(true));
    const dialog = page.getByRole("dialog", { name: "Call with Scout" });
    await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
    await page.getByRole("button", { name: "End call" }).click();
    expect(document.activeElement).toBe(composer);

    // Closing it from outside (the chat closed it) does the same.
    await rerender(screen(false));
    await rerender(screen(true));
    await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
    await rerender(screen(false));
    await expect.poll(() => document.activeElement).toBe(composer);
  });
});
