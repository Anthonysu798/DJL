// FILE: textGenerationShared.test.ts
// Purpose: Verifies shared structured text-generation parsing helpers.
// Layer: Server git utility test
// Depends on: Effect schema decoding and automation completion prompt schemas.

import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import {
  buildAutomationCompletionEvaluationPrompt,
  buildAutomationIntentPrompt,
  buildNextMessageSuggestionPrompt,
  decodeStructuredTextGenerationOutput,
  sanitizeNextMessageSuggestion,
} from "./textGenerationShared.ts";

describe("textGenerationShared", () => {
  it("accepts out-of-range automation completion confidence for downstream clamping", async () => {
    const { outputSchemaJson } = buildAutomationCompletionEvaluationPrompt({
      automationName: "Watch PR",
      automationPrompt: "Check the PR.",
      stopWhen: "the PR is ready",
      runUserMessage: "Check the PR.",
      runAssistantText: "The PR is ready.",
    });

    const result = await Effect.runPromise(
      decodeStructuredTextGenerationOutput({
        schema: outputSchemaJson,
        raw: JSON.stringify({
          stopMatched: true,
          confidence: 1.2,
          reason: "The run says the PR is ready.",
        }),
        operation: "automation completion evaluation",
        providerLabel: "Test provider",
      }),
    );

    expect(result).toEqual({
      stopMatched: true,
      confidence: 1.2,
      reason: "The run says the PR is ready.",
    });
  });

  it("asks automation intent generation for detailed prompts without invented context", () => {
    const { prompt } = buildAutomationIntentPrompt({
      message: "every 6h check the site",
      nowIso: "2026-06-21T20:00:00.000Z",
    });

    expect(prompt).toContain("detailed, self-contained recurring instruction");
    expect(prompt).toContain("Do not invent repo-specific files, commands");
    expect(prompt).toContain("schedule, stop, or run-count scaffolding");
    expect(prompt).toContain("maxIterations: positive integer");
    expect(prompt).toContain("Task prompt quality checklist");
    expect(prompt).toContain("Decision gates");
    expect(prompt).toContain("commit/push only if there is an actual count change");
  });

  it("asks for a short next message in the user's language", () => {
    const { prompt } = buildNextMessageSuggestionPrompt({
      conversation: "User: 帮我修登录\nAgent: 已修好，要加测试吗？",
    });

    expect(prompt).toContain("same language the user writes in");
    expect(prompt).toContain("at most 20 words");
    expect(prompt).toContain("已修好，要加测试吗？");
  });

  it("cleans next-message suggestions to one unquoted line", () => {
    expect(sanitizeNextMessageSuggestion('  "Yes, add a test\n for it"  ')).toBe(
      "Yes, add a test for it",
    );
    expect(sanitizeNextMessageSuggestion("Suggestion: run the build")).toBe("run the build");
    expect(sanitizeNextMessageSuggestion("「好的，继续」")).toBe("好的，继续");
    expect(sanitizeNextMessageSuggestion("   ")).toBe("");
  });

  it("drops a suggestion that is too long instead of cutting it", () => {
    expect(sanitizeNextMessageSuggestion("word ".repeat(60))).toBe("");
  });
});
