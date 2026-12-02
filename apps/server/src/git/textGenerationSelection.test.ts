import { describe, expect, it } from "vitest";

import { resolveChatTextGenerationInput } from "./textGenerationSelection";

const configured = { provider: "opencode", model: "openai/gpt-5" } as const;

describe("resolveChatTextGenerationInput", () => {
  it("uses the chat's own model when its provider can write text", () => {
    const codex = { provider: "codex", model: "gpt-5.5" } as const;
    expect(resolveChatTextGenerationInput(codex, configured, undefined)?.modelSelection).toEqual(
      codex,
    );
  });

  it("falls back to the configured writing model for other providers", () => {
    expect(
      resolveChatTextGenerationInput(
        { provider: "gemini", model: "auto-gemini-3" },
        configured,
        undefined,
      )?.modelSelection,
    ).toEqual(configured);
  });

  it("never sends a Local chat to a writing model", () => {
    expect(
      resolveChatTextGenerationInput(
        { provider: "localChat", model: "ollama/qwen3:0.6b" },
        configured,
        undefined,
      ),
    ).toBeNull();
  });

  it.each([
    { provider: "codex", model: "ollama/qwen3:0.6b" },
    { provider: "claudeAgent", model: "ollama/qwen3:0.6b" },
    { provider: "opencode", model: "ollama/qwen3:0.6b" },
    { provider: "opencode", model: "lmstudio/qwen/qwen3-4b" },
  ] as const)(
    "never sends an old local-model chat under $provider ($model) to a writing model",
    (threadSelection) => {
      expect(resolveChatTextGenerationInput(threadSelection, configured, undefined)).toBeNull();
    },
  );
});
