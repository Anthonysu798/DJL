import { describe, expect, it } from "vitest";

import { matchInstant } from "./instant";
import { guardSpeech } from "./speechGuard";

describe("speech guard", () => {
  it("keeps at most two sentences", () => {
    expect(guardSpeech("Brave is open. I also checked mail. And the weather.", [])).toBe(
      "Brave is open. I also checked mail.",
    );
  });

  it("strips markdown, code, links and lists", () => {
    expect(
      guardSpeech(
        "**Done!** Run `bun test` in ~/code/app or see https://x.com/a.\n- one\n- two",
        [],
      ),
    ).toBe("Done! Run it in your project or see the link.");
  });

  it("drops stock assistant phrases", () => {
    expect(guardSpeech("Certainly! I'd be happy to help. Brave is open.", [])).toBe(
      "Brave is open.",
    );
    expect(guardSpeech("As an AI, I can't feel tired, but I'm ready.", [])).toBe("I'm ready.");
  });

  it("does not repeat the line it just said", () => {
    expect(guardSpeech("Brave is open.", ["Brave is open."])).toBe("Brave is open, again.");
  });

  it("cuts long rambling sentences at a word", () => {
    const long = `${"word ".repeat(80)}end.`;
    const spoken = guardSpeech(long, []);
    expect(spoken.split(" ").length).toBeLessThanOrEqual(41);
  });
});

describe("instant actions", () => {
  it("hears 'shut up' in its many forms, rude ones too", () => {
    for (const phrase of [
      "shut the fuck up",
      "Shut up!",
      "be quiet",
      "go to sleep",
      "stop talking",
      "闭嘴",
      "安静",
      "cállate",
      "tais-toi",
      "黙って",
      "조용히 해",
    ]) {
      expect(matchInstant(phrase, { asleep: false })?.kind, phrase).toBe("sleep");
    }
  });

  it("only wakes on 'Hey DJL' while asleep", () => {
    expect(matchInstant("hey DJL what's up", { asleep: true })).toEqual({
      kind: "wake",
      rest: "what's up",
    });
    expect(matchInstant("hey d j l", { asleep: true })?.kind).toBe("wake");
    expect(matchInstant("hey deejay el", { asleep: true })?.kind).toBe("wake");
    expect(matchInstant("what's the weather", { asleep: true })).toEqual({ kind: "ignore" });
  });

  it("hangs up on goodbye", () => {
    expect(matchInstant("bye DJL", { asleep: false })?.kind).toBe("end");
    expect(matchInstant("hang up", { asleep: false })?.kind).toBe("end");
    expect(matchInstant("end the call", { asleep: false })?.kind).toBe("end");
    expect(matchInstant("再见 DJL", { asleep: false })?.kind).toBe("end");
  });

  it("stops talking on a bare stop", () => {
    expect(matchInstant("stop", { asleep: false })?.kind).toBe("stop");
    expect(matchInstant("wait", { asleep: false })?.kind).toBe("stop");
  });

  it("opens an app without asking the brain", () => {
    expect(matchInstant("open Brave", { asleep: false })).toEqual({
      kind: "openApp",
      name: "Brave",
    });
    expect(matchInstant("Launch Visual Studio Code please", { asleep: false })).toEqual({
      kind: "openApp",
      name: "Visual Studio Code",
    });
    expect(matchInstant("打开 Safari", { asleep: false })).toEqual({
      kind: "openApp",
      name: "Safari",
    });
  });

  it("leaves everything else to the brain", () => {
    expect(matchInstant("what's the news in Toronto", { asleep: false })).toBeNull();
    expect(matchInstant("stop the Codex thread on plan.md", { asleep: false })).toBeNull();
    expect(matchInstant("open the news about Toronto and tell me", { asleep: false })).toBeNull();
  });
});

describe("a stray word never ends the call", () => {
  it("needs DJL's name or a clear 'hang up' to say goodbye", () => {
    for (const stray of [
      "goodbye",
      "bye",
      "안녕",
      "안녕히 계세요",
      "再见",
      "拜拜",
      "またね",
      "bye bye",
    ]) {
      expect(matchInstant(stray, { asleep: false })?.kind).not.toBe("end");
    }
  });
});

describe("goodbye with DJL's name spelled out", () => {
  it("still hangs up", () => {
    expect(matchInstant("Bye, D.J.L.", { asleep: false })?.kind).toBe("end");
  });
});
