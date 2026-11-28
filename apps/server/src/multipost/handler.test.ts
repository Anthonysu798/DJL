import { describe, expect, it } from "vitest";
import { multiPostRequestActor } from "./handler";

describe("multiPostRequestActor", () => {
  it("only the bridge's remote-owner header changes who is asking", () => {
    expect(multiPostRequestActor(undefined)).toBe("ui");
    expect(multiPostRequestActor("")).toBe("ui");
    expect(multiPostRequestActor("remote-owner")).toBe("remote-owner");
    for (const value of ["ui", "agent", "REMOTE-OWNER"])
      expect(() => multiPostRequestActor(value)).toThrow(/Unknown MultiPost caller/);
  });
});
