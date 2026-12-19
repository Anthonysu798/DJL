import { describe, expect, it } from "vitest";

import { shouldSendWhileAsleep } from "./callLoop";

describe("listening while asleep", () => {
  it("only sends clips short enough to be a wake word", () => {
    expect(shouldSendWhileAsleep(2_000)).toBe(true);
    expect(shouldSendWhileAsleep(20_000)).toBe(false);
  });
});
