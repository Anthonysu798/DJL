import { describe, expect, it } from "vitest";

import { judgeHeard } from "./heardFilter";

const keep = (text: string, extra: { voicedMs?: number; language?: string } = {}) =>
  judgeHeard(text, { language: "en", voicedMs: 1500, ...extra });

describe("what the transcriber made up from noise", () => {
  it("keeps real sentences, in the app's language or a long one in another", () => {
    expect(keep("Start a new Cursor thread and ask how's the weather today")).toEqual({
      keep: true,
      text: "Start a new Cursor thread and ask how's the weather today",
    });
    expect(keep("오늘 날씨가 어때요? 내일은 비가 올까요?", { voicedMs: 2500 }).keep).toBe(true);
    expect(keep("打开浏览器", { language: "zh-Hans" }).keep).toBe(true);
  });

  it("drops empty results and filler sounds", () => {
    expect(keep("")).toMatchObject({ keep: false, reason: "empty" });
    expect(keep(" ... ")).toMatchObject({ keep: false, reason: "empty" });
    expect(keep("Hmm.")).toMatchObject({ keep: false, reason: "filler" });
    expect(keep("Um, uh, mm")).toMatchObject({ keep: false, reason: "filler" });
    expect(keep("음...")).toMatchObject({ keep: false, reason: "filler" });
  });

  it("drops the phrases transcribers invent from silence and noise", () => {
    for (const madeUp of [
      "Thank you.",
      "Thanks for watching!",
      "Bye.",
      "Goodbye!",
      "you",
      "그리고",
      "감사합니다.",
      "시청해주셔서 감사합니다",
      "ご視聴ありがとうございました",
      "谢谢观看",
      "Subtitles by the Amara.org community",
    ]) {
      expect(keep(madeUp).keep, madeUp).toBe(false);
    }
  });

  it("drops a lone word in another alphabet than the app's language", () => {
    expect(keep("나서")).toMatchObject({ keep: false, reason: "otherLanguage" });
    expect(keep("Whatever", { language: "ko" }).keep).toBe(false);
    expect(keep("Hello", { language: "fr" }).keep).toBe(true);
  });

  it("hears people who speak another language than their app", () => {
    expect(keep("Hey DJL", { language: "zh-Hans" }).keep).toBe(true);
    expect(keep("open Brave", { language: "ja" }).keep).toBe(true);
    expect(keep("오늘 날씨 어때", { language: "en" }).keep).toBe(true);
    expect(
      judgeHeard("好的", { language: "en", voicedMs: 600, spokenScripts: new Set(["han"]) }).keep,
    ).toBe(true);
  });

  it("drops hyphenated filler", () => {
    expect(keep("Mm-hmm.").keep).toBe(false);
    expect(keep("Uh-huh").keep).toBe(false);
  });

  it("keeps a short English command in an app set to another language", () => {
    expect(keep("Stop.", { language: "zh-Hans" }).keep).toBe(true);
    expect(keep("OK", { language: "ja" }).keep).toBe(true);
  });

  it("keeps a long sentence from a fast talker", () => {
    const fast =
      "okay so open the landing thread and tell the agent to make the hero lighter and ship it";
    expect(keep(fast, { voicedMs: 1600 }).keep).toBe(true);
  });

  it("drops a lone word from a short sound when DJL asked nothing", () => {
    expect(keep("Four.", { voicedMs: 270 })).toMatchObject({ keep: false, reason: "unasked" });
    expect(judgeHeard("Four.", { language: "en", voicedMs: 270, djlAsked: true }).keep).toBe(true);
    expect(keep("Four.", { voicedMs: 600 }).keep).toBe(true);
    expect(keep("Stop!", { voicedMs: 180 }).keep).toBe(true);
    expect(keep("네", { voicedMs: 180, language: "ko" }).keep).toBe(true);
  });

  it("keeps short answers", () => {
    const spokenScripts = new Set(["han", "kana", "hangul"]);
    for (const word of ["yes", "no", "stop", "okay", "うん", "네", "好"]) {
      expect(judgeHeard(word, { language: "en", voicedMs: 250, spokenScripts }).keep, word).toBe(
        true,
      );
    }
  });

  it("drops more words than fit in the time someone was actually talking", () => {
    const long =
      "and then we went over to the place where they make the thing and it was great fun";
    expect(keep(long, { voicedMs: 500 })).toMatchObject({ keep: false, reason: "tooMany" });
    expect(keep(long, { voicedMs: 4000 }).keep).toBe(true);
  });

  it("ignores a missing or broken voiced time", () => {
    expect(keep("Start a new thread about the landing page copy", { voicedMs: 0 }).keep).toBe(true);
  });

  it("trusts typed text and clips without timing", () => {
    expect(judgeHeard("Open Brave", {}).keep).toBe(true);
  });
});
