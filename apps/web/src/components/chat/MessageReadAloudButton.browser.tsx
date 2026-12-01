import { Profiler } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { stopSpeaking } from "~/lib/speech";

import { MessageReadAloudButton } from "./MessageReadAloudButton";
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

describe("MessageReadAloudButton", () => {
  it("button speaks, second click stops", async () => {
    await render(
      <MessageReadAloudButton
        text={"Here is **the plan**:\n\n```ts\nrun()\n```\n\nSee [docs](https://x.dev)."}
        speechKey="thread-1:m1"
        voice={{ voiceName: "Daniel", rate: 1.25 }}
      />,
    );
    await page.getByRole("button", { name: "Read aloud" }).click();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    const utterance = synth.speak.mock.calls[0]![0];
    expect(utterance.text).toBe("Here is the plan: code omitted. See docs.");
    expect(utterance.voice?.name).toBe("Daniel");
    expect(utterance.rate).toBe(1.25);

    await page.getByRole("button", { name: "Stop reading" }).click();
    expect(synth.cancel).toHaveBeenCalled();
    await expect.element(page.getByRole("button", { name: "Read aloud" })).toBeVisible();
  });

  it("goes back to Read aloud when the reading ends", async () => {
    await render(<MessageReadAloudButton text="Hello there." speechKey="thread-1:m2" />);
    await page.getByRole("button", { name: "Read aloud" }).click();
    await expect.element(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
    synth.speak.mock.calls[0]![0]?.dispatchEvent(new Event("end"));
    await expect.element(page.getByRole("button", { name: "Read aloud" })).toBeVisible();
  });

  it("starting a read re-renders only that message's button", async () => {
    const renders = { a: 0, b: 0 };
    await render(
      <>
        <Profiler id="a" onRender={() => (renders.a += 1)}>
          <MessageReadAloudButton text="One." speechKey="thread-1:a" />
        </Profiler>
        <Profiler id="b" onRender={() => (renders.b += 1)}>
          <MessageReadAloudButton text="Two." speechKey="thread-1:b" />
        </Profiler>
      </>,
    );
    const before = { ...renders };
    await page.getByRole("button", { name: "Read aloud" }).first().click();
    await expect.element(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
    expect(renders.a).toBeGreaterThan(before.a);
    expect(renders.b).toBe(before.b);
  });

  it("is hidden when speech is unavailable", async () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("speechSynthesis", undefined);
    await render(<MessageReadAloudButton text="Hello." speechKey="thread-1:m3" />);
    expect(page.getByRole("button", { name: "Read aloud" }).elements()).toHaveLength(0);
  });
});
