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
    // A longer closing fence still closes; a shorter one does not.
    expect(toSpeakableText("````md\n```\nnested\n```\n`````\nAfter.")).toBe("code omitted. After.");
    // Backticks in the middle of a line never open a block.
    expect(toSpeakableText("Use ``` for blocks.\nrm stays.")).toContain("rm stays.");
  });

  it("indented code blocks in list items are omitted too", () => {
    const text = toSpeakableText("1. Step\n   ```bash\n   rm -rf x\n   ```\n2. Done");
    expect(text).toBe("Step code omitted. Done");
    expect(text).not.toContain("rm");
  });

  it("keeps text that only looks like a tag", () => {
    expect(toSpeakableText("if a<b and c>d then <b>stop</b>")).toBe("if a<b and c>d then stop");
    expect(toSpeakableText('Hi<br/>there <span class="x" data-id=7>you</span>')).toBe(
      "Hi there you",
    );
  });

  // Each builds a pathological input of about n characters.
  const pathological: Record<string, (n: number) => string> = {
    dashes: (n) => `${"-".repeat(n)}x`,
    brackets: (n) => "[".repeat(n),
    linkOpen: (n) => "[a](".repeat(n / 4),
    tagOpen: (n) => "<a".repeat(n / 2),
    tagAttributes: (n) => "<a x=1 y".repeat(n / 8),
    autolink: (n) => "<http:x".repeat(n / 7),
    italics: (n) => " *a".repeat(n / 3),
    underscores: (n) => " _a".repeat(n / 3),
    bold: (n) => "**a ".repeat(n / 4),
    strike: (n) => "~~a ".repeat(n / 4),
    ticks: (n) => "`a ".repeat(n / 3),
    quotes: (n) => `${"> ".repeat(n / 2)}x`,
    rule: (n) => `${"* ".repeat(n / 2)}x`,
    spaces: (n) => `a${" ".repeat(n)}b`,
    fences: (n) => "```\n".repeat(n / 4),
    indentedFences: (n) => "   ```x\n".repeat(n / 8),
    backtickRun: (n) => "`".repeat(n),
    tildeRun: (n) => "~".repeat(n),
  };

  /** The fastest of a few runs, in ms, so one slow run on a busy machine doesn't count. */
  function fastestRun(input: string): number {
    let fastest = Infinity;
    for (let run = 0; run < 3; run += 1) {
      const started = performance.now();
      toSpeakableText(input);
      fastest = Math.min(fastest, performance.now() - started);
    }
    return fastest;
  }

  it("stays fast on pathological input", () => {
    for (const [name, build] of Object.entries(pathological)) {
      const elapsed = fastestRun(build(1_000_000));
      expect({ name, fast: elapsed < 500 }).toEqual({ name, fast: true });
    }
  });

  it("grows linearly: 4x the input takes well under 16x the time", () => {
    // Both sizes stay under the parse limit, so this measures the patterns themselves.
    for (const [name, build] of Object.entries(pathological)) {
      const small = fastestRun(build(4_000));
      const large = fastestRun(build(16_000));
      expect({ name, linear: large < 8 * small + 5 }).toEqual({ name, linear: true });
    }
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

  it("onEnd runs once when a read finishes, is stopped, or is replaced", () => {
    const { spoken } = stubSpeech();
    const ends = { a: vi.fn(), b: vi.fn(), c: vi.fn(), d: vi.fn() };

    speak("A", { key: "a", onEnd: ends.a });
    spoken[0]?.dispatchEvent(new Event("end"));
    spoken[0]?.dispatchEvent(new Event("end"));
    expect(ends.a).toHaveBeenCalledTimes(1);

    const b = speak("B", { key: "b", onEnd: ends.b });
    b.stop();
    b.stop();
    expect(ends.b).toHaveBeenCalledTimes(1);

    speak("C", { key: "c", onEnd: ends.c });
    // A new read replaces C: C's onEnd runs before D is reading.
    ends.c.mockImplementation(() => expect(readSpeakingKey()).toBeNull());
    speak("D", { key: "d", onEnd: ends.d });
    expect(ends.c).toHaveBeenCalledTimes(1);
    // The browser's late end for the cancelled C does not run it again.
    spoken[2]?.dispatchEvent(new Event("end"));
    expect(ends.c).toHaveBeenCalledTimes(1);
    expect(readSpeakingKey()).toBe("d");

    stopSpeaking();
    expect(ends.d).toHaveBeenCalledTimes(1);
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
