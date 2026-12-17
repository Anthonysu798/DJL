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
  buildVoiceGreetingPrompt,
  buildVoiceReplyPrompt,
  decodeStructuredTextGenerationOutput,
  voiceReplyResult,
  sanitizeNextMessageSuggestion,
  sanitizeSpokenLine,
} from "./textGenerationShared.ts";

describe("voice call reply", () => {
  const reply = buildVoiceReplyPrompt({
    name: "DJL",
    style: "friendly",
    callMe: "Sam",
    instructions: "",
    localTime: "Wednesday 9pm",
    conversation: "User: open Brave",
    toolsText: "- open_app {name}",
  });
  const decode = (raw: string) =>
    Effect.runPromise(
      decodeStructuredTextGenerationOutput({
        schema: reply.outputSchemaJson,
        raw,
        operation: "voice reply",
        providerLabel: "Test provider",
      }),
    ).then(voiceReplyResult);

  it("takes a tool input the model wrote as an object, as free-text CLIs often do", async () => {
    await expect(
      decode('{"line":"Opening Brave.","tool":"open_app","input":{"name":"Brave"}}'),
    ).resolves.toEqual({ line: "Opening Brave.", tool: "open_app", toolInput: '{"name":"Brave"}' });
  });

  it("takes a plain answer that left out the tool keys", async () => {
    await expect(decode('{"line":"Pretty good, thanks."}')).resolves.toEqual({
      line: "Pretty good, thanks.",
    });
  });
});

describe("voice greeting", () => {
  it("asks for one short spoken hello in the picked character", () => {
    const { prompt, rawTextFallback } = buildVoiceGreetingPrompt({
      name: "DJL",
      style: "dryWit",
      callMe: "Sam",
      instructions: "Call projects by their nicknames.",
      localTime: "Tuesday 8:05 AM",
    });
    expect(prompt).toContain("DJL");
    expect(prompt).toContain("Sam");
    expect(prompt).toContain("dry");
    expect(prompt).toContain("Call projects by their nicknames.");
    expect(prompt).toContain("Tuesday 8:05 AM");
    expect(prompt).toMatch(/do not use any tools/i);
    expect(rawTextFallback).toEqual({ key: "line", maxWords: 30 });
  });

  it("leaves out the name when there is none", () => {
    const { prompt } = buildVoiceGreetingPrompt({
      name: "DJL",
      style: "friendly",
      callMe: "",
      instructions: "",
      localTime: "Tuesday 8:05 AM",
    });
    expect(prompt).not.toMatch(/user's name is/i);
  });

  it("cleans a line before it is spoken", () => {
    expect(sanitizeSpokenLine('  "**Morning, Sam!** Ready when you are 🚀"  ')).toBe(
      "Morning, Sam! Ready when you are",
    );
    expect(sanitizeSpokenLine("line: Hey there.\nSecond   line")).toBe("Hey there. Second line");
    expect(sanitizeSpokenLine("x".repeat(400))).toHaveLength(200);
  });
});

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
