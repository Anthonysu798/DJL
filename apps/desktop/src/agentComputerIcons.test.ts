import { describe, expect, it } from "vitest";

import { cachedIconLookup } from "./agentComputerIcons";

describe("app icons for the preview", () => {
  it("remembers icons it found, and tries a failed lookup again", async () => {
    const answers: Array<string | null> = [null, "data:image/png;base64,AA=="];
    let lookups = 0;
    const icon = cachedIconLookup(async () => {
      lookups += 1;
      return answers.length > 0 ? answers.shift()! : "unexpected";
    });
    expect(await icon("com.apple.calculator")).toBeNull();
    expect(await icon("com.apple.calculator")).toBe("data:image/png;base64,AA==");
    expect(await icon("com.apple.calculator")).toBe("data:image/png;base64,AA==");
    expect(lookups).toBe(2);
  });
});
