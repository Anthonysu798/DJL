import { describe, expect, it, vi } from "vitest";

import { elevenLabsSpeaking } from "./elevenLabs";
import { minimaxSpeaking } from "./minimax";
import { parseSayVoices, systemSpeaking } from "./systemVoice";
import { VoiceProviderError, type FetchLike } from "./types";

const KEY = "fake-voice-key-9a7c";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function recorder(...responses: Array<Response | Error>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetch: FetchLike = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (!next) throw new Error("no recorded reply left");
    if (next instanceof Error) throw next;
    return next;
  });
  return { fetch, calls };
}

async function codeOf(run: Promise<unknown>) {
  try {
    await run;
  } catch (error) {
    if (error instanceof VoiceProviderError) return error.code;
    throw error;
  }
  return "ok";
}

const MINIMAX_VOICES = {
  system_voice: [
    {
      voice_id: "English_Graceful_Lady",
      voice_name: "Graceful Lady",
      description: ["A calm, warm woman"],
    },
    { voice_id: "Chinese (Mandarin)_Reliable_Executive", voice_name: "Reliable Executive" },
  ],
  voice_cloning: [{ voice_id: "my-voice-1", description: [], created_time: "2026-12-01" }],
  voice_generation: [],
  base_resp: { status_code: 0, status_msg: "success" },
};

describe("MiniMax speaking", () => {
  it("lists system and cloned voices with their languages", async () => {
    const { fetch, calls } = recorder(json(200, MINIMAX_VOICES));
    const voices = await minimaxSpeaking.listVoices({ key: KEY, fetch, region: "international" });
    expect(calls[0]!.url).toBe("https://api.minimax.io/v1/get_voice");
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ voice_type: "all" });
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`);
    expect(voices).toEqual([
      {
        id: "English_Graceful_Lady",
        name: "Graceful Lady",
        languages: ["English"],
        description: "A calm, warm woman",
        kind: "standard",
      },
      {
        id: "Chinese (Mandarin)_Reliable_Executive",
        name: "Reliable Executive",
        languages: ["Chinese (Mandarin)"],
        kind: "standard",
      },
      { id: "my-voice-1", name: "my-voice-1", languages: [], kind: "mine" },
    ]);
  });

  it("uses the China address for China keys", async () => {
    const { fetch, calls } = recorder(json(200, MINIMAX_VOICES));
    await minimaxSpeaking.listVoices({ key: KEY, fetch, region: "china" });
    expect(calls[0]!.url).toBe("https://api.minimax.cn/v1/get_voice");
  });

  it("turns the hex audio into mp3 bytes", async () => {
    // Streamed: pieces first, then the whole clip in the last event.
    const events = [
      { data: { audio: "4944", status: 1 }, base_resp: { status_code: 0 } },
      { data: { audio: "494433", status: 2 }, base_resp: { status_code: 0 } },
    ];
    const { fetch, calls } = recorder(
      new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""), {
        headers: { "content-type": "text/event-stream" },
      }),
    );
    const audio = await minimaxSpeaking.synthesize(
      { key: KEY, fetch, region: "international" },
      { voiceId: "English_Graceful_Lady", text: "Hi Sam", model: "", speed: 1.2 },
    );
    expect(audio.mimeType).toBe("audio/mpeg");
    expect([...audio.bytes]).toEqual([0x49, 0x44, 0x33]);
    expect(calls[0]!.url).toBe("https://api.minimax.io/v1/t2a_v2");
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toMatchObject({
      model: "speech-2.8-turbo",
      text: "Hi Sam",
      stream: true,
      output_format: "hex",
      voice_setting: { voice_id: "English_Graceful_Lady", speed: 1.2 },
      audio_setting: { format: "mp3" },
    });
  });

  it("explains a failure while speaking", async () => {
    const speak = (reply: Response) =>
      codeOf(
        minimaxSpeaking.synthesize(
          { key: KEY, fetch: recorder(reply).fetch, region: "international" },
          { voiceId: "English_Graceful_Lady", text: "Hi", model: "", speed: 1 },
        ),
      );
    expect(await speak(json(200, { base_resp: { status_code: 1008 } }))).toBe("no_quota");
    expect(await speak(json(200, { data: { audio: "49", status: 1 } }))).toBe("unknown");
  });

  it("explains every failure", async () => {
    const check = (reply: Response | Error) =>
      codeOf(minimaxSpeaking.checkKey({ key: KEY, fetch: recorder(reply).fetch, region: "china" }));
    expect(await check(json(200, MINIMAX_VOICES))).toBe("ok");
    expect(await check(json(200, { base_resp: { status_code: 1004 } }))).toBe("invalid_key");
    expect(await check(json(200, { base_resp: { status_code: 2049 } }))).toBe("invalid_key");
    expect(await check(json(401, {}))).toBe("invalid_key");
    expect(await check(json(200, { base_resp: { status_code: 1008 } }))).toBe("no_quota");
    expect(await check(json(200, { base_resp: { status_code: 1002 } }))).toBe("rate_limited");
    expect(await check(json(200, { base_resp: { status_code: 1039 } }))).toBe("rate_limited");
    expect(await check(json(503, {}))).toBe("network");
    expect(await check(new TypeError("fetch failed"))).toBe("network");
    expect(await check(new DOMException("timed out", "TimeoutError"))).toBe("network");
  });

  it("fails cleanly when the audio is cut off", async () => {
    const { fetch } = recorder(json(200, { data: { status: 1 }, base_resp: { status_code: 0 } }));
    expect(
      await codeOf(
        minimaxSpeaking.synthesize(
          { key: KEY, fetch, region: "international" },
          { voiceId: "v", text: "Hi", model: "", speed: 1 },
        ),
      ),
    ).toBe("unknown");
  });
});

const ELEVEN_PAGE_1 = {
  voices: [
    {
      voice_id: "v-rachel",
      name: "Rachel",
      category: "premade",
      labels: { accent: "american", description: "calm" },
      preview_url: "https://storage.googleapis.com/eleven-public-prod/rachel.mp3",
      verified_languages: [{ language: "en", model_id: "eleven_v4_turbo" }],
    },
  ],
  has_more: true,
  next_page_token: "page-2",
};
const ELEVEN_PAGE_2 = {
  voices: [{ voice_id: "v-mine", name: "Me", category: "cloned", labels: {} }],
  has_more: false,
  next_page_token: null,
};

describe("ElevenLabs speaking", () => {
  it("lists every page of voices and keeps their free samples", async () => {
    const { fetch, calls } = recorder(json(200, ELEVEN_PAGE_1), json(200, ELEVEN_PAGE_2));
    const voices = await elevenLabsSpeaking.listVoices({ key: KEY, fetch });
    expect(calls[0]!.url).toBe("https://api.elevenlabs.io/v2/voices?page_size=100");
    expect(calls[1]!.url).toBe(
      "https://api.elevenlabs.io/v2/voices?page_size=100&next_page_token=page-2",
    );
    expect((calls[0]!.init.headers as Record<string, string>)["xi-api-key"]).toBe(KEY);
    expect(voices).toEqual([
      {
        id: "v-rachel",
        name: "Rachel",
        languages: ["en", "american"],
        description: "calm",
        kind: "standard",
        sampleUrl: "https://storage.googleapis.com/eleven-public-prod/rachel.mp3",
      },
      { id: "v-mine", name: "Me", languages: [], kind: "mine" },
    ]);
  });

  it("speaks with the picked model and speed", async () => {
    const { fetch, calls } = recorder(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const audio = await elevenLabsSpeaking.synthesize(
      { key: KEY, fetch },
      { voiceId: "v-rachel", text: "Hi Sam", model: "eleven_flash_v2_5", speed: 0.9 },
    );
    expect(calls[0]!.url).toBe(
      "https://api.elevenlabs.io/v1/text-to-speech/v-rachel?output_format=mp3_44100_128",
    );
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({
      text: "Hi Sam",
      model_id: "eleven_flash_v2_5",
      voice_settings: { speed: 0.9 },
    });
    expect(audio).toEqual({ mimeType: "audio/mpeg", bytes: new Uint8Array([1, 2, 3]) });
  });

  it("explains every failure", async () => {
    const check = (reply: Response | Error) =>
      codeOf(elevenLabsSpeaking.checkKey({ key: KEY, fetch: recorder(reply).fetch }));
    expect(await check(json(200, ELEVEN_PAGE_2))).toBe("ok");
    expect(await check(json(401, { detail: { status: "invalid_api_key" } }))).toBe("invalid_key");
    expect(await check(json(401, { detail: { status: "quota_exceeded" } }))).toBe("no_quota");
    expect(await check(json(402, {}))).toBe("no_quota");
    expect(await check(json(429, {}))).toBe("rate_limited");
    expect(await check(json(500, {}))).toBe("network");
    expect(await check(new TypeError("fetch failed"))).toBe("network");
  });

  it("refuses a voice id that would change the address", async () => {
    const { fetch } = recorder();
    expect(
      await codeOf(
        elevenLabsSpeaking.synthesize(
          { key: KEY, fetch },
          { voiceId: "../v1/user", text: "Hi", model: "", speed: 1 },
        ),
      ),
    ).toBe("unknown");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("system voice", () => {
  it("reads the Mac's installed voices", () => {
    const listing = [
      "Albert              en_US    # Hello! My name is Albert.",
      "Daniel              en_GB    # Hello! My name is Daniel.",
      "Eddy (English (UK)) en_GB    # Hello! My name is Eddy.",
      "Tingting            zh_CN    # 你好，我叫婷婷。",
      "",
    ].join("\n");
    expect(parseSayVoices(listing)).toEqual([
      { id: "Albert", name: "Albert", languages: ["en_US"], kind: "standard" },
      { id: "Daniel", name: "Daniel", languages: ["en_GB"], kind: "standard" },
      {
        id: "Eddy (English (UK))",
        name: "Eddy (English (UK))",
        languages: ["en_GB"],
        kind: "standard",
      },
      { id: "Tingting", name: "Tingting", languages: ["zh_CN"], kind: "standard" },
    ]);
  });

  it("lists a voice once even when the Mac repeats it", () => {
    const listing = "Aman (English (India)) en_IN    # Hi\nAman (English (India)) en_IN    # Hi\n";
    expect(parseSayVoices(listing)).toHaveLength(1);
  });

  it("reads the Mac's voice list once, not before every line", async () => {
    const runs: string[][] = [];
    const speaking = systemSpeaking({
      platform: "darwin",
      run: async (args) => {
        runs.push(args);
        return args[1] === "?" ? "Daniel  en_GB  # Hi\n" : "";
      },
      readOutput: async () => new Uint8Array([1]),
    });
    const context = { key: "", fetch: vi.fn() };
    const request = { voiceId: "Daniel", text: "Hi", model: "", speed: 1 };
    await speaking.synthesize(context, request);
    await speaking.synthesize(context, request);
    await speaking.listVoices(context);
    expect(runs.filter((args) => args[1] === "?")).toHaveLength(1);
  });

  it("passes the text in a file and the voice as one argument", async () => {
    const runs: string[][] = [];
    const speaking = systemSpeaking({
      platform: "darwin",
      run: async (args) => {
        runs.push(args);
        if (args[0] === "-v" && args[1] === "?") return "Daniel  en_GB  # Hi\n";
        return "";
      },
      readOutput: async () => new Uint8Array([82, 73, 70, 70]),
    });
    const audio = await speaking.synthesize(
      { key: "", fetch: vi.fn() },
      { voiceId: "Daniel", text: "-rf hello; rm", model: "", speed: 1.5 },
    );
    expect(audio.mimeType).toBe("audio/wav");
    const speak = runs.at(-1)!;
    expect(speak).toContain("-f");
    expect(speak).not.toContain("-rf hello; rm");
    expect(speak.slice(speak.indexOf("-v"), speak.indexOf("-v") + 2)).toEqual(["-v", "Daniel"]);
    expect(speak.slice(speak.indexOf("-r"), speak.indexOf("-r") + 2)).toEqual(["-r", "263"]);
  });

  it("refuses voices the Mac does not have", async () => {
    const speaking = systemSpeaking({
      platform: "darwin",
      run: async () => "Daniel  en_GB  # Hi\n",
      readOutput: async () => new Uint8Array(),
    });
    expect(
      await codeOf(
        speaking.synthesize(
          { key: "", fetch: vi.fn() },
          { voiceId: "Nobody", text: "Hi", model: "", speed: 1 },
        ),
      ),
    ).toBe("unknown");
  });

  it("is not offered off the Mac yet", async () => {
    const speaking = systemSpeaking({
      platform: "linux",
      run: async () => "",
      readOutput: async () => new Uint8Array(),
    });
    expect(speaking.available).toBe(false);
    expect(await codeOf(speaking.listVoices({ key: "", fetch: vi.fn() }))).toBe("unsupported");
  });
});
