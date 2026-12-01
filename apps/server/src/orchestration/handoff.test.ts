import { describe, expect, it } from "vitest";
import { MessageId, ThreadId } from "@djl/contracts";
import { buildHandoffBootstrapText, buildProviderSwitchBootstrapText } from "./handoff";

const message = (text: string, index: number) => ({
  id: MessageId.makeUnsafe(`message-${index}`),
  role: "user" as const,
  text,
  source: "handoff-import" as const,
  streaming: false,
  createdAt: "2026-09-08T00:00:00.000Z",
  updatedAt: "2026-09-08T00:00:00.000Z",
  turnId: null,
});
const thread = (texts: string[]) => ({
  title: "Agent mode",
  branch: "main",
  worktreePath: null,
  handoff: {
    sourceThreadId: ThreadId.makeUnsafe("source"),
    sourceProvider: "codex" as const,
    importedAt: "2026-09-08T00:00:00.000Z",
    bootstrapStatus: "pending" as const,
    mode: "new-thread" as const,
  },
  messages: texts.map(message),
});

describe("Agent mode context", () => {
  it("keeps complete messages when the transcript fits the budget", () => {
    const original = "Requirement detail. ".repeat(200) + "CRITICAL FINAL CONSTRAINT";
    expect(buildHandoffBootstrapText(thread([original]), 10_000)).toContain(original);
  });

  it("keeps the latest instruction when earlier history exceeds the budget", () => {
    const history = Array.from({ length: 100 }, () => "Old context. ".repeat(100));
    const result = buildHandoffBootstrapText(thread([...history, "LATEST: fix the login"]), 2_000);
    expect(result!.length).toBeLessThanOrEqual(2_000);
    expect(result).toContain("LATEST: fix the login");
    expect(result).toContain("excerpt");
  });

  it("respects tiny and zero budgets", () => {
    for (const budget of [0, 1, 2, 10]) {
      expect(
        (buildHandoffBootstrapText(thread(["hello"]), budget) ?? "").length,
      ).toBeLessThanOrEqual(budget);
    }
  });
});

describe("in-thread provider switch context", () => {
  const switched = (
    messages: ReadonlyArray<{ text: string; source?: "native" | "handoff-import" }>,
  ) => ({
    title: "Agent mode",
    branch: "main",
    worktreePath: null,
    handoff: {
      sourceThreadId: ThreadId.makeUnsafe("thread-1"),
      sourceProvider: "codex" as const,
      sourceModelSelection: { provider: "codex" as const, model: "gpt-5-codex" },
      importedAt: "2026-12-01T00:00:00.000Z",
      bootstrapStatus: "pending" as const,
      mode: "in-place" as const,
      switchId: "switch-1",
    },
    messages: messages.map((entry, index) => ({
      ...message(entry.text, index),
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      source: entry.source ?? ("native" as const),
    })),
  });

  it("names the previous provider and model and carries every earlier message", () => {
    const thread = switched([
      { text: "IMPORTED QUESTION", source: "handoff-import" },
      { text: "IMPORTED ANSWER", source: "handoff-import" },
      { text: "FIRST NATIVE MESSAGE" },
      { text: "NATIVE ANSWER" },
      { text: "CURRENT MESSAGE" },
    ]);
    const result = buildProviderSwitchBootstrapText(
      thread,
      "message-4",
      10_000,
      "/state/handoff-context/a.b.json",
    );
    expect(result).toContain("Codex");
    expect(result).toContain("GPT-5 Codex");
    expect(result).toContain("IMPORTED QUESTION");
    expect(result).toContain("FIRST NATIVE MESSAGE");
    expect(result).toContain("NATIVE ANSWER");
    expect(result).not.toContain("CURRENT MESSAGE");
    expect(result).toContain(JSON.stringify("/state/handoff-context/a.b.json"));
  });

  it("keeps the latest earlier message within a small budget", () => {
    const history = Array.from({ length: 50 }, () => ({ text: "Old context. ".repeat(100) }));
    const thread = switched([...history, { text: "LATEST DECISION" }, { text: "CURRENT" }]);
    const result = buildProviderSwitchBootstrapText(thread, "message-51", 2_000);
    expect(result!.length).toBeLessThanOrEqual(2_000);
    expect(result).toContain("LATEST DECISION");
  });

  it("returns nothing when there is no earlier conversation", () => {
    expect(
      buildProviderSwitchBootstrapText(switched([{ text: "ONLY" }]), "message-0", 10_000),
    ).toBe(null);
  });
});
