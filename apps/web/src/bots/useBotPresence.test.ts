import { describe, expect, it } from "vitest";

import type { AppState } from "~/store";

import { deriveBotPresence } from "./botPresence";
import { createLatestBotThreadSelector } from "./useBotPresence";

describe("createLatestBotThreadSelector", () => {
  it("a pane with no bot reads nothing from the store and is idle", () => {
    const select = createLatestBotThreadSelector(null, deriveBotPresence);
    // A state without chat summaries would throw if the selector scanned it.
    expect(select({} as AppState)).toBe("idle");
  });
});
