import { MessageId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import type { ChatMessage } from "~/types";

import { buildNextMessageSuggestionSource, isFreshNextMessageReply } from "./nextMessageSuggestion";

function message(
  id: string,
  role: ChatMessage["role"],
  text: string,
  extra: Partial<ChatMessage> = {},
): ChatMessage {
  return {
    id: MessageId.makeUnsafe(id),
    role,
    text,
    createdAt: "2026-11-30T10:00:00.000Z",
    streaming: false,
    ...extra,
  };
}

describe("buildNextMessageSuggestionSource", () => {
  it("uses the latest finished reply and the turns before it", () => {
    const source = buildNextMessageSuggestionSource([
      message("u1", "user", "Fix the login bug"),
      message("s1", "system", "tool output"),
      message("a1", "assistant", "Fixed. Want a test?", {
        completedAt: "2026-11-30T10:01:00.000Z",
      }),
    ]);

    expect(source).toEqual({
      replyMessageId: "a1",
      replyFinishedAt: "2026-11-30T10:01:00.000Z",
      conversation: "User: Fix the login bug\n\nAgent: Fixed. Want a test?",
    });
  });

  it("has nothing to suggest while the reply streams or when the user spoke last", () => {
    expect(
      buildNextMessageSuggestionSource([
        message("u1", "user", "Hi"),
        message("a1", "assistant", "Hel", { streaming: true }),
      ]),
    ).toBeNull();
    expect(
      buildNextMessageSuggestionSource([
        message("a1", "assistant", "Done."),
        message("u2", "user", "Next"),
      ]),
    ).toBeNull();
    expect(buildNextMessageSuggestionSource([])).toBeNull();
  });

  it("keeps only the last six turns and the end of long messages", () => {
    const messages = Array.from({ length: 10 }, (_, index) =>
      message(`m${index}`, index % 2 === 0 ? "user" : "assistant", `turn ${index}`),
    );
    messages[9] = message("m9", "assistant", `${"x".repeat(3_000)} the end`);

    const source = buildNextMessageSuggestionSource(messages);

    expect(source?.conversation.startsWith("User: turn 4")).toBe(true);
    expect(source?.conversation).not.toContain("turn 3");
    expect(source?.conversation.endsWith("the end")).toBe(true);
    expect(source?.conversation).toContain("Agent: …");
  });
});

describe("isFreshNextMessageReply", () => {
  const finishedAt = "2026-11-30T10:00:00.000Z";
  const finishedMs = Date.parse(finishedAt);

  it("accepts replies that just finished and rejects old or invalid ones", () => {
    expect(isFreshNextMessageReply(finishedAt, finishedMs + 5_000)).toBe(true);
    expect(isFreshNextMessageReply(finishedAt, finishedMs + 10 * 60_000)).toBe(false);
    expect(isFreshNextMessageReply("not a date", finishedMs)).toBe(false);
  });
});
