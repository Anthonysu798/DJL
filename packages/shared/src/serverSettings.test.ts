import { DEFAULT_SERVER_SETTINGS, type ServerSettings } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { applyServerSettingsPatch } from "./serverSettings";

const withBrain: ServerSettings = {
  ...DEFAULT_SERVER_SETTINGS,
  voiceAgent: {
    ...DEFAULT_SERVER_SETTINGS.voiceAgent,
    brain: { provider: "cursor", model: "composer-2.5", options: { fastMode: true } },
  },
};

describe("voice agent brain patches", () => {
  it("replaces the brain instead of mixing two providers' options", () => {
    const next = applyServerSettingsPatch(withBrain, {
      voiceAgent: { brain: { provider: "codex", model: "gpt-5.4-mini" } },
    });
    expect(next.voiceAgent.brain).toEqual({ provider: "codex", model: "gpt-5.4-mini" });
  });

  it("turns the brain off with null", () => {
    const next = applyServerSettingsPatch(withBrain, { voiceAgent: { brain: null } });
    expect(next.voiceAgent).not.toHaveProperty("brain");
  });

  it("keeps the brain when the patch does not mention it", () => {
    const next = applyServerSettingsPatch(withBrain, { voiceAgent: { callMe: "Sam" } });
    expect(next.voiceAgent.brain).toEqual(withBrain.voiceAgent.brain);
    expect(next.voiceAgent.callMe).toBe("Sam");
  });

  it("sets and clears the API brain on its own", () => {
    const set = applyServerSettingsPatch(withBrain, {
      voiceAgent: { apiBrain: { provider: "anthropic", model: "claude-opus-5-5" } },
    });
    expect(set.voiceAgent.apiBrain).toEqual({ provider: "anthropic", model: "claude-opus-5-5" });
    expect(set.voiceAgent.brain).toEqual(withBrain.voiceAgent.brain);
    const cleared = applyServerSettingsPatch(set, { voiceAgent: { apiBrain: null } });
    expect(cleared.voiceAgent).not.toHaveProperty("apiBrain");
  });
});
