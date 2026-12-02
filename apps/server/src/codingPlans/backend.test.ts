import { findCodingPlan } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { buildClaudeBackendEnv, modelBackendKey, parseModelBackend } from "./backend";

const PLAN_KEY = "fake-key-0000-9876";
const inherited = {
  HOME: "/tmp/home",
  PATH: "/usr/bin",
  ANTHROPIC_BASE_URL: "https://corp-proxy.example",
  ANTHROPIC_API_KEY: "sk-user-own",
  CLAUDE_CODE_OAUTH_TOKEN: "oauth-user",
};

describe("parseModelBackend", () => {
  it("routes plan and normal slugs", () => {
    expect(parseModelBackend("claude-sonnet-4-6")).toEqual({
      kind: "default",
      model: "claude-sonnet-4-6",
    });
    const plan = parseModelBackend("plan/zai-coding-plan/glm-5.3");
    expect(plan.kind === "plan" && plan.plan.id).toBe("zai-coding-plan");
    expect(plan.kind === "plan" && plan.model).toBe("glm-5.3");
    expect(() => parseModelBackend("plan/unknown/x")).toThrow(/Unknown coding plan/);
    expect(modelBackendKey(plan)).toBe("plan:zai-coding-plan");
  });

  it("sends a chat that used a local model to Local chat", () => {
    expect(() => parseModelBackend("ollama/hf.co/org/model:q4")).toThrow(
      "This chat used a local model. Continue in a new Local chat.",
    );
  });
});

describe("buildClaudeBackendEnv", () => {
  it("leaves a normal Claude session's env untouched", () => {
    expect(buildClaudeBackendEnv(inherited, parseModelBackend("claude-opus-4-6"))).toBeUndefined();
  });

  it("routes a Z.AI plan session to its endpoint with its token and model tiers", () => {
    const result = buildClaudeBackendEnv(
      inherited,
      parseModelBackend("plan/zai-coding-plan/glm-5.3"),
      PLAN_KEY,
    )!;
    const plan = findCodingPlan("zai-coding-plan")!;
    expect(result.env).toMatchObject({
      HOME: "/tmp/home",
      PATH: "/usr/bin",
      ANTHROPIC_BASE_URL: plan.baseUrl,
      ANTHROPIC_AUTH_TOKEN: PLAN_KEY,
      ANTHROPIC_API_KEY: "",
      ANTHROPIC_MODEL: "glm-5.3",
      ANTHROPIC_DEFAULT_OPUS_MODEL: "glm-5.3[1m]",
      ANTHROPIC_DEFAULT_SONNET_MODEL: "glm-5.3[1m]",
      ANTHROPIC_DEFAULT_HAIKU_MODEL: "glm-5.3-flash[1m]",
      API_TIMEOUT_MS: "3000000",
    });
    expect(result.env.CLAUDE_CODE_OAUTH_TOKEN).toBeUndefined();
    expect(result.settingsEnv.ANTHROPIC_BASE_URL).toBe(plan.baseUrl);
    expect(result.settingsEnv.ANTHROPIC_AUTH_TOKEN).toBe(PLAN_KEY);
    // The caller's env object is not mutated, so a later normal session sees none of this.
    expect(inherited.ANTHROPIC_BASE_URL).toBe("https://corp-proxy.example");
  });

  it("uses ANTHROPIC_API_KEY for Kimi, as Kimi documents", () => {
    const result = buildClaudeBackendEnv(
      inherited,
      parseModelBackend("plan/kimi-for-coding/k3.1-pro"),
      PLAN_KEY,
    )!;
    expect(result.env.ANTHROPIC_API_KEY).toBe(PLAN_KEY);
    expect(result.env.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
    expect(result.env.ANTHROPIC_BASE_URL).toBe("https://api.kimi.ai/coding/");
  });

  it("refuses a plan session without a saved key", () => {
    expect(() =>
      buildClaudeBackendEnv(inherited, parseModelBackend("plan/zai-coding-plan/glm-5.3")),
    ).toThrow(/not connected/);
  });
});

describe("plan context window", () => {
  it("uses the documented window for Kimi plan models", () => {
    const result = buildClaudeBackendEnv(
      inherited,
      parseModelBackend("plan/kimi-for-coding/k3.1-pro"),
      PLAN_KEY,
    )!;
    expect(result.env.CLAUDE_CODE_MAX_CONTEXT_TOKENS).toBe("262144");
  });
});
