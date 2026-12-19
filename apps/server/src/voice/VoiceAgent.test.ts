import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_SERVER_SETTINGS, type ServerSettings } from "@djl/contracts";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ServerSecretStoreShape } from "../auth/Services/ServerSecretStore";
import type { FetchLike, SpeakingAdapter } from "./speaking/types";
import { makeVoiceAgent, voiceKeySecretName, type VoiceAgentOptions } from "./VoiceAgent";

const KEY = "fake-key-0000-4f2a";

function memoryStore() {
  const values = new Map<string, Uint8Array>();
  const store: ServerSecretStoreShape = {
    get: (name) => Effect.succeed(values.get(name) ?? null),
    set: (name, value) => Effect.sync(() => void values.set(name, value)),
    getOrCreateRandom: () => Effect.die("unused"),
    remove: (name) => Effect.sync(() => void values.delete(name)),
    pathOf: (name) => `/memory/${name}`,
  };
  return { store, values };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const MINIMAX_VOICES = {
  system_voice: [{ voice_id: "English_Graceful_Lady", voice_name: "Graceful Lady" }],
  base_resp: { status_code: 0 },
};
const MINIMAX_AUDIO = { data: { audio: "494433", status: 2 }, base_resp: { status_code: 0 } };

function fakeSystem(): SpeakingAdapter & { available: boolean; spoken: string[] } {
  const spoken: string[] = [];
  return {
    available: true,
    spoken,
    checkKey: async () => undefined,
    listVoices: async () => [
      { id: "Daniel", name: "Daniel", languages: ["en_GB"], kind: "standard" },
    ],
    synthesize: async (_context, request) => {
      spoken.push(request.text);
      return { mimeType: "audio/wav", bytes: new Uint8Array([82, 73, 70, 70]) };
    },
  };
}

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function setup(
  options: {
    fetch?: FetchLike;
    voiceAgent?: Partial<ServerSettings["voiceAgent"]>;
    writeGreeting?: VoiceAgentOptions["writeGreeting"];
    extra?: Partial<VoiceAgentOptions>;
  } = {},
) {
  const root = await mkdtemp(join(tmpdir(), "djl-voice-"));
  roots.push(root);
  const { store, values } = memoryStore();
  const system = fakeSystem();
  const settings: ServerSettings = {
    ...DEFAULT_SERVER_SETTINGS,
    voiceAgent: { ...DEFAULT_SERVER_SETTINGS.voiceAgent, ...options.voiceAgent },
  };
  const writeGreeting = options.writeGreeting ?? vi.fn(async () => "Morning, Sam. What's up?");
  const agent = makeVoiceAgent(store, {
    fetch: options.fetch ?? vi.fn(async () => json(500, {})),
    samplesDir: join(root, "samples"),
    brainCwd: join(root, "brain"),
    getSettings: async () => settings,
    writeGreeting,
    system,
    ...options.extra,
  });
  return { agent, values, system, root, writeGreeting, settings };
}

export const neverContainsKey = (value: unknown) =>
  expect(JSON.stringify(value)).not.toContain(KEY);

describe("voice keys", () => {
  it("saves a key only after the provider accepts it, and shows its last four characters", async () => {
    const fetch = vi.fn(async () => json(200, MINIMAX_VOICES));
    const { agent, values } = await setup({ fetch });
    const result = await agent.connectKey({ provider: "minimax", apiKey: KEY });
    expect(result).toEqual({ provider: "minimax", connected: true, keyHint: "4f2a" });
    neverContainsKey(result);
    expect(new TextDecoder().decode(values.get(voiceKeySecretName("minimax")))).toBe(KEY);
    const status = await agent.getStatus();
    expect(status.keys).toEqual([
      { provider: "minimax", connected: true, keyHint: "4f2a" },
      { provider: "elevenlabs", connected: false },
      { provider: "anthropic", connected: false },
      { provider: "openai", connected: false },
    ]);
    neverContainsKey(status);
  });

  it("does not save a key the provider refuses, and says why", async () => {
    const fetch = vi.fn(async () => json(401, { detail: { status: "invalid_api_key" } }));
    const { agent, values } = await setup({ fetch });
    const result = await agent.connectKey({ provider: "elevenlabs", apiKey: KEY });
    expect(result).toEqual({ provider: "elevenlabs", connected: false, error: "invalid_key" });
    expect(values.size).toBe(0);
  });

  it("checks MiniMax keys on the China address when China is picked", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => json(200, MINIMAX_VOICES));
    const { agent } = await setup({ fetch, voiceAgent: { minimaxRegion: "china" } });
    await agent.connectKey({ provider: "minimax", apiKey: KEY });
    expect(fetch.mock.calls[0]![0]).toBe("https://api.minimax.cn/v1/get_voice");
  });

  it("forgets a key", async () => {
    const { agent, values } = await setup({ fetch: vi.fn(async () => json(200, MINIMAX_VOICES)) });
    await agent.connectKey({ provider: "minimax", apiKey: KEY });
    expect(await agent.removeKey({ provider: "minimax" })).toEqual({
      provider: "minimax",
      connected: false,
    });
    expect(values.size).toBe(0);
  });
});

describe("voices and samples", () => {
  it("asks for a key before listing a provider's voices", async () => {
    const { agent } = await setup();
    expect(await agent.listVoices({ provider: "minimax" })).toEqual({
      voices: [],
      error: "not_connected",
    });
  });

  it("lists the system voices with no key", async () => {
    const { agent } = await setup();
    const result = await agent.listVoices({ provider: "system" });
    expect(result.voices.map((voice) => voice.id)).toEqual(["Daniel"]);
  });

  it("makes a MiniMax sample once and keeps it", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.endsWith("/get_voice") ? json(200, MINIMAX_VOICES) : json(200, MINIMAX_AUDIO),
    );
    const { agent, root } = await setup({ fetch });
    await agent.connectKey({ provider: "minimax", apiKey: KEY });
    const first = await agent.preview({ provider: "minimax", voiceId: "English_Graceful_Lady" });
    const second = await agent.preview({ provider: "minimax", voiceId: "English_Graceful_Lady" });
    expect(first.audio).toEqual({ mimeType: "audio/mpeg", audioBase64: "SUQz" });
    expect(second).toEqual(first);
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/t2a_v2"))).toHaveLength(1);
    expect(await readdir(join(root, "samples"))).toHaveLength(1);
    neverContainsKey(first);
  });

  it("plays ElevenLabs' own free sample without sending the key there", async () => {
    const fetch = vi.fn(async (url: string, _init: RequestInit) => {
      if (url.includes("/v2/voices"))
        return json(200, {
          voices: [
            {
              voice_id: "v-rachel",
              name: "Rachel",
              category: "premade",
              preview_url: "https://storage.googleapis.com/eleven-public-prod/rachel.mp3",
            },
          ],
          has_more: false,
        });
      return new Response(new Uint8Array([9, 9]), { status: 200 });
    });
    const { agent } = await setup({ fetch });
    await agent.connectKey({ provider: "elevenlabs", apiKey: KEY });
    const result = await agent.preview({ provider: "elevenlabs", voiceId: "v-rachel" });
    expect(result.audio).toEqual({ mimeType: "audio/mpeg", audioBase64: "CQk=" });
    const sampleCall = fetch.mock.calls.find(([url]) => String(url).includes("rachel.mp3"))!;
    neverContainsKey(sampleCall[1]);
    expect(fetch.mock.calls.some(([url]) => String(url).includes("/text-to-speech/"))).toBe(false);
  });

  it("explains a provider failure instead of throwing", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.endsWith("/get_voice") && fetch.mock.calls.length === 1
        ? json(200, MINIMAX_VOICES)
        : json(200, { base_resp: { status_code: 1008 } }),
    );
    const { agent } = await setup({ fetch });
    await agent.connectKey({ provider: "minimax", apiKey: KEY });
    expect(await agent.preview({ provider: "minimax", voiceId: "English_Graceful_Lady" })).toEqual({
      error: "no_quota",
    });
  });
});

describe("Try it", () => {
  it("lets the picked brain write the hello, then speaks it", async () => {
    const { agent, system, writeGreeting } = await setup({
      voiceAgent: { brain: { provider: "cursor", model: "composer-2.5" }, callMe: "Sam" },
    });
    const result = await agent.tryIt();
    expect(result).toMatchObject({
      line: "Morning, Sam. What's up?",
      source: "brain",
      audio: { mimeType: "audio/wav", audioBase64: "UklGRg==" },
    });
    expect(result.brainMs).toBeGreaterThanOrEqual(0);
    expect(system.spoken).toEqual(["Morning, Sam. What's up?"]);
    expect(writeGreeting).toHaveBeenCalledWith(
      expect.objectContaining({ cwd: expect.stringContaining("brain") }),
    );
  });

  it("says the saved greeting without asking the brain", async () => {
    const { agent, writeGreeting } = await setup({
      voiceAgent: { greeting: "Yo! Let's build.", brain: { provider: "cursor", model: "auto" } },
    });
    const result = await agent.tryIt();
    expect(result).toMatchObject({ line: "Yo! Let's build.", source: "fixed", brainMs: 0 });
    expect(writeGreeting).not.toHaveBeenCalled();
  });

  it("still speaks when the brain fails, and says why", async () => {
    const { agent } = await setup({
      voiceAgent: { brain: { provider: "cursor", model: "auto" }, callMe: "Sam" },
      writeGreeting: async () => {
        throw new Error("Cursor Agent request timed out.");
      },
    });
    const result = await agent.tryIt();
    expect(result).toMatchObject({
      line: "Hey Sam! What are we working on?",
      source: "fixed",
      brainError: "Cursor Agent request timed out.",
    });
    expect(result.audio).toBeDefined();
  });

  it("asks for a key and a voice before speaking through a provider", async () => {
    const { agent } = await setup({
      voiceAgent: {
        speaking: { ...DEFAULT_SERVER_SETTINGS.voiceAgent.speaking, provider: "minimax" },
      },
    });
    const result = await agent.tryIt();
    expect(result).toMatchObject({ source: "fixed", error: "not_connected" });
    expect(result.audio).toBeUndefined();
  });
});
