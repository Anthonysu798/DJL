import { describe, expect, it } from "vitest";

import { readBotHandoffMessage } from "./botHandoff";

describe("readBotHandoffMessage", () => {
  const handoff = {
    id: "bot-handoff-h1-b0b-n0nce",
    text: "From SEO coach (another of your bots):\n\nWrite a post about mugs.",
    dispatchOrigin: "agent" as const,
  };

  it("reads the sending bot and the task from a handed-off message", () => {
    expect(readBotHandoffMessage(handoff)).toEqual({
      fromBotId: "b0b",
      fromBotName: "SEO coach",
      task: "Write a post about mugs.",
    });
  });

  it("is null for the person's own messages, even ones that look like a handoff", () => {
    expect(readBotHandoffMessage({ ...handoff, dispatchOrigin: undefined })).toBeNull();
    expect(readBotHandoffMessage({ ...handoff, dispatchOrigin: "user" })).toBeNull();
    expect(readBotHandoffMessage({ ...handoff, id: "message-1" })).toBeNull();
    expect(readBotHandoffMessage({ ...handoff, text: "Write a post." })).toBeNull();
  });
});
