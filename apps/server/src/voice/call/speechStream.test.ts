import { describe, expect, it } from "vitest";

import { speechSplitter } from "./speechStream";

function feed(chunks: readonly string[], maxSentences = 4) {
  const splitter = speechSplitter({ maxSentences });
  const out: string[][] = [];
  for (const chunk of chunks) out.push(splitter.push(chunk));
  out.push(splitter.finish());
  return out;
}

describe("speaking a reply as it is written", () => {
  it("gives out each sentence as soon as it ends", () => {
    expect(feed(["Sure, ", "Sam. Brave's ", "open now! And", " that's it."])).toEqual([
      [],
      ["Sure, Sam."],
      ["Brave's open now!"],
      [],
      ["And that's it."],
    ]);
  });

  it("doesn't cut numbers, versions or prices in half", () => {
    expect(feed(["It costs $3.50 and runs ", "on v2.1 now."]).flat()).toEqual([
      "It costs $3.50 and runs on v2.1 now.",
    ]);
  });

  it("splits Chinese and Japanese sentences without spaces", () => {
    expect(feed(["好的。我现在", "打开。"]).flat()).toEqual(["好的。", "我现在打开。"]);
  });

  it("speaks plain words: no markdown, links or list marks", () => {
    expect(feed(["**Done.** See https://x.com/a.", "\n- first item\n"]).flat()).toEqual([
      "Done.",
      "See the link.",
      "first item",
    ]);
  });

  it("drops stock assistant lines and stops at the sentence cap", () => {
    expect(feed(["Great question! One. Two. Three. Four."], 2).flat()).toEqual(["One.", "Two."]);
  });

  it("never reads out the [Done] marker", () => {
    expect(feed(["Started it. [Done: Started Weather]"]).flat()).toEqual(["Started it."]);
  });

  it("counts the cap per part, so a search's answer isn't cut after 'Let me check'", () => {
    const parts = [
      "Let me check.\n",
      "Nothing good, trying again.\n",
      "Nvidia leads. Apple follows.",
    ];
    expect(feed(parts, 2).flat()).toEqual([
      "Let me check.",
      "Nothing good, trying again.",
      "Nvidia leads.",
      "Apple follows.",
    ]);
  });

  it("says a long first clause on its own so the voice starts sooner", () => {
    expect(feed(["It's 1:10 in the morning, Sam, so pretty late."]).flat()).toEqual([
      "It's 1:10 in the morning,",
      "Sam, so pretty late.",
    ]);
    expect(feed(["Sure, Sam. Brave, Safari, Arc."]).flat()).toEqual([
      "Sure, Sam.",
      "Brave, Safari, Arc.",
    ]);
  });
});
