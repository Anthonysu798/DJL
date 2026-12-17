import { beforeEach, describe, expect, it } from "vitest";

import { withVoiceCallLines, type TimelineEntry } from "../session-logic";
import { MAX_CALL_LINES, linesFromTurn, useVoiceCallStore } from "./voiceCallStore";

const at = new Date("2026-12-16T22:00:00.000Z");
let next = 0;
const makeId = () => `id-${next++}`;

describe("voice call lines in a chat", () => {
  beforeEach(() => {
    next = 0;
    useVoiceCallStore.setState({ open: false, linesByThread: {}, threadId: null, mode: "full" });
  });

  it("keeps what you said and DJL's answer, skipping empty sides", () => {
    expect(linesFromTurn({ heard: "", reply: "Hey Sam!" }, at, makeId)).toEqual([
      { id: "id-0", who: "djl", text: "Hey Sam!", createdAt: at.toISOString() },
    ]);
    expect(
      linesFromTurn({ heard: " Open Brave ", reply: "Brave's open." }, at, makeId).map((line) => [
        line.who,
        line.text,
      ]),
    ).toEqual([
      ["you", "Open Brave"],
      ["djl", "Brave's open."],
    ]);
  });

  it("starts a composer call in chat mode for that chat", () => {
    useVoiceCallStore.getState().startCall({ threadId: "t-1" });
    expect(useVoiceCallStore.getState()).toMatchObject({
      open: true,
      mode: "chat",
      threadId: "t-1",
    });
    useVoiceCallStore.getState().closeCall();
    useVoiceCallStore.getState().startCall({ mode: "bar" });
    expect(useVoiceCallStore.getState()).toMatchObject({ mode: "bar", threadId: null });
  });

  it("keeps the newest lines when a chat has many", () => {
    const lines = Array.from({ length: MAX_CALL_LINES + 5 }, (_, index) => ({
      id: `l${index}`,
      who: "djl" as const,
      text: `${index}`,
      createdAt: at.toISOString(),
    }));
    useVoiceCallStore.getState().addLines("t-1", lines);
    const kept = useVoiceCallStore.getState().linesByThread["t-1"]!;
    expect(kept).toHaveLength(MAX_CALL_LINES);
    expect(kept[0]!.text).toBe("5");
  });

  it("puts call lines among the chat's entries in time order", () => {
    const message = (id: string, createdAt: string): TimelineEntry => ({
      id,
      kind: "provider-handoff",
      createdAt,
      handoff: {} as never,
    });
    const entries = [
      message("a", "2026-12-16T21:00:00.000Z"),
      message("b", "2026-12-16T23:00:00.000Z"),
    ];
    const merged = withVoiceCallLines(entries, [
      { id: "v1", who: "you", text: "Hello", createdAt: at.toISOString() },
      { id: "v2", who: "djl", text: "Hey!", createdAt: at.toISOString() },
    ]);
    expect(merged.map((entry) => entry.id)).toEqual(["a", "voice-call:v1", "voice-call:v2", "b"]);
    expect(withVoiceCallLines(entries, undefined)).toBe(entries);
  });
});
