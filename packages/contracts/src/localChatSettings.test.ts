import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_MODEL_BY_PROVIDER,
  MODEL_OPTIONS_BY_PROVIDER,
  PROVIDER_DISPLAY_NAMES,
} from "./model";
import { DEFAULT_SERVER_SETTINGS, ServerSettings, ServerSettingsPatch } from "./settings";

describe("Local chat provider contracts", () => {
  it("shows as Local, with no built-in models and no fixed default model", () => {
    expect(PROVIDER_DISPLAY_NAMES.localChat).toBe("Local");
    expect(MODEL_OPTIONS_BY_PROVIDER.localChat).toEqual([]);
    expect(Object.keys(DEFAULT_MODEL_BY_PROVIDER)).not.toContain("localChat");
  });

  it("is enabled by default in server settings", () => {
    expect(DEFAULT_SERVER_SETTINGS.providers.localChat).toEqual({ enabled: true });
  });

  it("accepts an enablement patch and nothing else", () => {
    const decode = (input: unknown) =>
      Schema.decodeUnknownSync(ServerSettingsPatch)(input, { onExcessProperty: "error" });
    expect(decode({ providers: { localChat: { enabled: false } } })).toEqual({
      providers: { localChat: { enabled: false } },
    });
    expect(() => decode({ providers: { localChat: { enabled: "no" } } })).toThrow();
  });

  it("still decodes settings JSON written before Local chat existed", () => {
    const legacy = JSON.stringify({
      providers: { djlCloud: { enabled: true } },
      localModels: { harnesses: { claudeAgent: false, codex: true, opencode: true } },
    });
    const settings = Schema.decodeUnknownSync(Schema.fromJsonString(ServerSettings))(legacy);
    expect(settings.providers.localChat).toEqual({ enabled: true });
    expect(settings.providers.djlCloud.enabled).toBe(true);
    // The old "use local models in Claude Code / Codex / OpenCode" toggles are gone.
    expect(Object.keys(settings)).not.toContain("localModels");
  });

  it("no longer accepts the retired local-model harness toggles in a patch", () => {
    const decode = (input: unknown) =>
      Schema.decodeUnknownSync(ServerSettingsPatch)(input, { onExcessProperty: "error" });
    expect(() => decode({ localModels: { harnesses: { codex: false } } })).toThrow();
  });
});
