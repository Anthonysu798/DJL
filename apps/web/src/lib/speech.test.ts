import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isSpeechAvailable,
  readSpeakingKey,
  speak,
  stopSpeaking,
  toSpeakableText,
  SPEAKABLE_TEXT_LIMIT,
} from "./speech";

class FakeUtterance extends EventTarget {
  text: string;
  rate = 1;
  voice: { name: string } | null = null;
  constructor(text: string) {
    super();
    this.text = text;
  }
}

function stubSpeech(voices: Array<{ name: string }> = []) {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
    cancel: vi.fn(),
    getVoices: vi.fn(() => voices),
  };
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return { synth, spoken };
}

afterEach(() => {
  stopSpeaking();
  vi.unstubAllGlobals();
});

describe("toSpeakableText", () => {
  it("code blocks become code omitted", () => {
    expect(toSpeakableText("Run this:\n\n```bash\nrm -rf build\n```\n\nThen rebuild.")).toBe(
      "Run this: code omitted. Then rebuild.",
    );
    expect(toSpeakableText("~~~\nx\n~~~", { codeOmitted: "代码已省略" })).toBe("代码已省略.");
  });

  it("links read as their label", () => {
    expect(toSpeakableText("See [the docs](https://example.com/docs) and ![a chart](c.png).")).toBe(
      "See the docs and a chart.",
    );
    expect(toSpeakableText("Visit <https://example.com> now")).toBe(
      "Visit https://example.com now",
    );
  });

  it("removes markdown marks and reads tables as plain text", () => {
    const markdown = [
      "## Plan",
      "",
      "- **Bold** step with `npm test`",
      "* _second_ step",
      "1. ~~old~~ third",
      "> quoted",
      "",
      "| Name | Age |",
      "| --- | ---: |",
      "| Ada | 36 |",
      "",
      "---",
    ].join("\n");
    expect(toSpeakableText(markdown)).toBe(
      "Plan Bold step with npm test second step old third quoted Name, Age Ada, 36",
    );
    // Underscores inside words and spaced asterisks are not emphasis.
    expect(toSpeakableText("Set my_var_name to 2 * 3 * 4")).toBe("Set my_var_name to 2 * 3 * 4");
  });

  it("caps long text at a sentence boundary when it can", () => {
    const sentence = "This sentence is exactly fifty characters long ok. ";
    const text = toSpeakableText(sentence.repeat(200));
    expect(text.length).toBeLessThanOrEqual(SPEAKABLE_TEXT_LIMIT);
    expect(text.endsWith("ok.")).toBe(true);

    const noStops = toSpeakableText("word ".repeat(2000));
    expect(noStops.length).toBeLessThanOrEqual(SPEAKABLE_TEXT_LIMIT);
  });
});

describe("speak", () => {
  it("is unavailable without speechSynthesis", () => {
    expect(isSpeechAvailable()).toBe(false);
    stubSpeech();
    expect(isSpeechAvailable()).toBe(true);
  });

  it("uses the named voice and rate, and one speaker at a time", () => {
    const { synth, spoken } = stubSpeech([{ name: "Samantha" }, { name: "Daniel" }]);
    speak("First", { voiceName: "Daniel", rate: 1.5, key: "a" });
    expect(spoken[0]?.voice?.name).toBe("Daniel");
    expect(spoken[0]?.rate).toBe(1.5);
    expect(readSpeakingKey()).toBe("a");

    speak("Second", { voiceName: "Gone", rate: 9, key: "b" });
    // Starting a new read stops the previous one.
    expect(synth.cancel).toHaveBeenCalled();
    expect(spoken[1]?.voice).toBeNull();
    expect(spoken[1]?.rate).toBe(2);
    expect(readSpeakingKey()).toBe("b");

    // The cancelled first read ending late does not clear the second.
    spoken[0]?.dispatchEvent(new Event("end"));
    expect(readSpeakingKey()).toBe("b");
    spoken[1]?.dispatchEvent(new Event("end"));
    expect(readSpeakingKey()).toBeNull();
  });

  it("stopSpeaking with a prefix stops only matching reads", () => {
    const { synth } = stubSpeech();
    speak("Hello", { key: "thread-1:m1" });
    stopSpeaking("thread-2:");
    expect(readSpeakingKey()).toBe("thread-1:m1");
    stopSpeaking("thread-1:");
    expect(readSpeakingKey()).toBeNull();
    expect(synth.cancel).toHaveBeenCalled();
  });
});
