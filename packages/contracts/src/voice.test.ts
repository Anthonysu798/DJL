import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DEFAULT_SERVER_SETTINGS, ServerSettings, ServerSettingsPatch } from "./settings";
import {
  VoiceConnectKeyInput,
  VoicePreviewInput,
  VoiceProviderInput,
  VOICE_KEY_PROVIDERS,
  defaultSpeakingModel,
} from "./voice";

describe("voice agent settings", () => {
  it("starts off, on the system voice, with no brain picked", () => {
    expect(DEFAULT_SERVER_SETTINGS.voiceAgent).toEqual({
      enabled: false,
      speaking: { provider: "system", voiceId: "", voiceName: "", model: "", speed: 1 },
      minimaxRegion: "international",
      hearing: "sameAsSpeaking",
      character: { name: "DJL", style: "friendly", instructions: "" },
      greeting: "",
      callMe: "",
      widget: true,
      wakeWord: true,
    });
    expect(DEFAULT_SERVER_SETTINGS.voiceAgent.brain).toBeUndefined();
    expect(DEFAULT_SERVER_SETTINGS.voiceAgent.apiBrain).toBeUndefined();
  });

  it("reads settings saved before the voice agent existed", () => {
    const decoded = Schema.decodeUnknownSync(ServerSettings)({ dictation: { engine: "apple" } });
    expect(decoded.voiceAgent).toEqual(DEFAULT_SERVER_SETTINGS.voiceAgent);
  });

  it("fills in what a partial save left out", () => {
    const decoded = Schema.decodeUnknownSync(ServerSettings)({
      voiceAgent: { speaking: { provider: "minimax", voiceId: "Wise_Woman" }, callMe: "Sam" },
    });
    expect(decoded.voiceAgent.speaking).toEqual({
      provider: "minimax",
      voiceId: "Wise_Woman",
      voiceName: "",
      model: "",
      speed: 1,
    });
    expect(decoded.voiceAgent.callMe).toBe("Sam");
    expect(decoded.voiceAgent.character.name).toBe("DJL");
  });

  it("keeps a picked brain", () => {
    const decoded = Schema.decodeUnknownSync(ServerSettings)({
      voiceAgent: { brain: { provider: "cursor", model: "composer-2.5" } },
    });
    expect(decoded.voiceAgent.brain).toEqual({ provider: "cursor", model: "composer-2.5" });
  });

  it("refuses speeds MiniMax and ElevenLabs cannot play", () => {
    const decode = Schema.decodeUnknownExit(ServerSettings);
    expect(decode({ voiceAgent: { speaking: { speed: 3 } } })._tag).toBe("Failure");
    expect(decode({ voiceAgent: { speaking: { speed: 0.2 } } })._tag).toBe("Failure");
    expect(decode({ voiceAgent: { speaking: { speed: 1.4 } } })._tag).toBe("Success");
  });

  it("accepts a patch that changes one voice field", () => {
    const patch = Schema.decodeUnknownSync(ServerSettingsPatch)({
      voiceAgent: { speaking: { voiceId: "abc" } },
    });
    expect(patch.voiceAgent?.speaking).toEqual({ voiceId: "abc" });
  });
});

describe("voice messages", () => {
  it("only stores keys for providers that need one", () => {
    expect(VOICE_KEY_PROVIDERS).toEqual(["minimax", "elevenlabs", "anthropic", "openai"]);
    const decode = Schema.decodeUnknownExit(VoiceConnectKeyInput);
    expect(decode({ provider: "minimax", apiKey: "sk-123" })._tag).toBe("Success");
    expect(decode({ provider: "system", apiKey: "sk-123" })._tag).toBe("Failure");
    expect(decode({ provider: "minimax", apiKey: "   " })._tag).toBe("Failure");
  });

  it("lists voices and plays samples for every speaking provider", () => {
    expect(Schema.is(VoiceProviderInput)({ provider: "system" })).toBe(true);
    expect(Schema.is(VoicePreviewInput)({ provider: "elevenlabs", voiceId: "v1" })).toBe(true);
    expect(Schema.is(VoicePreviewInput)({ provider: "elevenlabs", voiceId: "" })).toBe(false);
  });

  it("uses each provider's fast model unless one is picked", () => {
    expect(defaultSpeakingModel("minimax")).toBe("speech-2.8-turbo");
    expect(defaultSpeakingModel("elevenlabs")).toBe("eleven_v4_turbo");
    expect(defaultSpeakingModel("system")).toBe("");
  });
});
