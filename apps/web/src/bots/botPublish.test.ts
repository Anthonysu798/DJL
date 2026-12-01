import { describe, expect, it } from "vitest";

import { publishUrl } from "./botPublish";

describe("publishUrl", () => {
  it("opens the community repository's new-file page in the bots folder", () => {
    expect(publishUrl("scout.djlbot.md")).toBe(
      "https://github.com/Anthonysu798/djl-bots/new/main/bots?filename=scout.djlbot.md",
    );
  });

  it("publishUrl encodes the file name", () => {
    expect(publishUrl("my bot & co?#.djlbot.md")).toBe(
      "https://github.com/Anthonysu798/djl-bots/new/main/bots?filename=my%20bot%20%26%20co%3F%23.djlbot.md",
    );
    expect(publishUrl("侦察兵.djlbot.md")).toBe(
      `https://github.com/Anthonysu798/djl-bots/new/main/bots?filename=${encodeURIComponent("侦察兵.djlbot.md")}`,
    );
  });
});
