import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_SERVER_SETTINGS,
  type ServerSettings,
  type VoiceTurnEvent,
  type VoiceTurnInput,
} from "@djl/contracts";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ServerSecretStoreShape } from "../auth/Services/ServerSecretStore";
import type { FetchLike } from "./speaking/types";
import { fileMemory } from "./tools/memory";
import { findThread, type ThreadSummary, type ThreadsPort } from "./tools/voiceTools";
import { makeVoiceAgent, voiceKeySecretName, type VoiceAgentOptions } from "./VoiceAgent";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const claudeText = (text: string) =>
  json(200, {
    id: "m",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
const claudeTool = (name: string, input: unknown) =>
  json(200, {
    id: "m",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "tool_use", id: "t1", name, input }],
    stop_reason: "tool_use",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });

const THREADS: ThreadSummary[] = [
  {
    id: "t-plan",
    title: "Review plan.md",
    project: "DJL",
    agent: "codex",
    status: "working",
    lastReply: "Reading the plan.",
    updatedAt: "2026-12-16T10:00:00Z",
  },
  {
    id: "t-landing",
    title: "Landing page polish",
    project: "Site",
    agent: "cursor",
    status: "finished",
    lastReply: "Done, the hero is lighter.",
    updatedAt: "2026-12-16T09:00:00Z",
  },
];

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function call(
  options: {
    fetch?: FetchLike;
    voiceAgent?: Partial<ServerSettings["voiceAgent"]>;
    extra?: Partial<VoiceAgentOptions>;
    claudeKey?: boolean;
    openAiKey?: boolean;
  } = {},
) {
  const root = await mkdtemp(join(tmpdir(), "djl-call-"));
  roots.push(root);
  const values = new Map<string, Uint8Array>();
  const store: ServerSecretStoreShape = {
    get: (name) => Effect.succeed(values.get(name) ?? null),
    set: (name, value) => Effect.sync(() => void values.set(name, value)),
    getOrCreateRandom: () => Effect.die("unused"),
    remove: (name) => Effect.sync(() => void values.delete(name)),
    pathOf: (name) => `/memory/${name}`,
  };
  if (options.claudeKey) {
    values.set(voiceKeySecretName("anthropic"), new TextEncoder().encode("sk-ant-secret-1234"));
  }
  if (options.openAiKey) {
    values.set(voiceKeySecretName("openai"), new TextEncoder().encode("sk-openai-secret-1234"));
  }
  const spoken: string[] = [];
  const opened: string[] = [];
  const sent: Array<[string, string]> = [];
  const threads: ThreadsPort = {
    list: async () => THREADS,
    lastReply: async (id) => THREADS.find((thread) => thread.id === id)?.lastReply ?? "",
    send: async (id, text) => void sent.push([id, text]),
    stop: async () => undefined,
    start: async ({ prompt }) => ({ id: "t-new", title: prompt.slice(0, 20), project: "DJL" }),
  };
  const settings: ServerSettings = {
    ...DEFAULT_SERVER_SETTINGS,
    voiceAgent: { ...DEFAULT_SERVER_SETTINGS.voiceAgent, ...options.voiceAgent },
  };
  const agent = makeVoiceAgent(store, {
    fetch: options.fetch ?? vi.fn(async () => json(500, {})),
    samplesDir: join(root, "samples"),
    brainCwd: join(root, "brain"),
    getSettings: async () => settings,
    writeGreeting: async () => "Hey you.",
    system: {
      available: true,
      checkKey: async () => undefined,
      listVoices: async () => [],
      synthesize: async (_context, request) => {
        spoken.push(request.text);
        return { mimeType: "audio/wav", bytes: new Uint8Array([1]) };
      },
    },
    threads,
    computer: {
      openApp: async (name) => {
        opened.push(name);
        return name !== "Nope";
      },
      openUrl: async () => true,
      setVolume: async () => true,
    },
    memory: fileMemory(join(root, "memory.json")),
    ...options.extra,
  });
  let turn = 0;
  const say = (text: string, kind: VoiceTurnInput["kind"] = "talk") =>
    agent.turn({ callId: "call-1", turn: turn++, kind, text });
  return { agent, say, spoken, opened, sent };
}

const claudeBrain = { apiBrain: { provider: "anthropic" as const, model: "claude-opus-5-5" } };

describe("a call", () => {
  it("opens with a hello and speaks it", async () => {
    const { say, spoken } = await call({
      voiceAgent: { brain: { provider: "cursor", model: "composer-2.5" } },
    });
    const result = await say("", "hello");
    expect(result.reply).toBe("Hey you.");
    expect(result.audio).toBeDefined();
    expect(spoken).toEqual(["Hey you."]);
  });

  it("goes quiet on 'shut the fuck up' with one line, then ignores everything but Hey DJL", async () => {
    const fetch = vi.fn(async () => claudeText("Toronto is sunny."));
    const { say, spoken } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const quiet = await say("shut the fuck up");
    expect(quiet.state).toBe("asleep");
    expect(quiet.reply).toMatch(/hey DJL/i);
    expect(spoken).toHaveLength(1);

    const ignored = await say("what's the weather in Toronto");
    expect(ignored).toMatchObject({ reply: "", state: "asleep" });
    expect(ignored.audio).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();

    const woken = await say("hey DJL what's the weather in Toronto");
    expect(woken).toMatchObject({
      state: "awake",
      reply: "Toronto is sunny.",
      heard: "what's the weather in Toronto",
    });
  });

  it("opens an app without asking the brain", async () => {
    const fetch = vi.fn(async () => claudeText("unused"));
    const { say, opened } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const result = await say("open Brave");
    expect(opened).toEqual(["Brave"]);
    expect(result.answeredBy).toBe("instant");
    expect(result.actions).toEqual([{ kind: "openedApp", label: "Brave" }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("lets the Claude brain message a thread by its spoken name", async () => {
    const replies = [
      claudeTool("message_thread", { thread: "plan", message: "Also check the tests." }),
      claudeText("Told the plan thread."),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { say, sent } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const result = await say("tell the plan thread to also check the tests");
    expect(sent).toEqual([["t-plan", "Also check the tests."]]);
    expect(result.reply).toBe("Told the plan thread.");
    expect(result.answeredBy).toBe("brain");
    expect(result.actions[0]).toMatchObject({ kind: "thread", url: "/t-plan" });
  });

  it("keeps the reply short and human whatever the brain writes", async () => {
    const fetch = vi.fn(async () =>
      claudeText("Certainly! Here's the news. **First**, rain. Second, wind. Third, snow."),
    );
    const { say } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const result = await say("what's the news");
    expect(result.reply).toBe("Here's the news. First, rain.");
  });

  it("says plainly when the brain's key is wrong, and never says the key", async () => {
    const fetch = vi.fn(async () =>
      json(401, { type: "error", error: { type: "authentication_error", message: "bad key" } }),
    );
    const { say } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const result = await say("hello there");
    expect(result.reply).toMatch(/key isn't working/);
    expect(result.answeredBy).toBe("fallback");
    expect(JSON.stringify(result)).not.toContain("sk-ant-secret-1234");
  });

  it("runs the action a CLI brain asks for", async () => {
    const writeReply = vi.fn(async (_input: { conversation: string; context: string }) => ({
      line: "Starting it now.",
      tool: "start_thread",
      toolInput: '{"task":"Write the changelog"}',
    }));
    const { say } = await call({
      voiceAgent: { brain: { provider: "cursor", model: "composer-2.5" } },
      extra: { writeReply },
    });
    const result = await say("write the changelog");
    expect(result.reply).toBe("Starting it now.");
    expect(result.actions[0]).toMatchObject({ kind: "thread", url: "/t-new" });
    const input = writeReply.mock.calls[0]![0];
    expect(input.conversation).toContain("User: write the changelog");
    // Thread titles are outside text: they never sit next to the choice of an action.
    expect(input.context).not.toContain("Review plan.md");
  });

  it("gives a CLI brain a second turn to say what it looked up", async () => {
    const writeReply = vi
      .fn()
      .mockResolvedValueOnce({
        line: "Let me check.",
        tool: "read_thread",
        toolInput: '{"thread":"landing"}',
      })
      .mockResolvedValueOnce({ line: "The landing page is done, the hero is lighter." });
    const { say } = await call({
      voiceAgent: { brain: { provider: "cursor", model: "composer-2.5" } },
      extra: { writeReply },
    });
    const result = await say("how's the landing page going");
    expect(result.reply).toBe("The landing page is done, the hero is lighter.");
    expect(writeReply.mock.calls[1]![0].conversation).toContain("Done, the hero is lighter.");
    expect(writeReply.mock.calls[0]![0].toolsText).toContain("list_threads");
  });

  it("drops an answer from a turn that is already old", async () => {
    let release!: () => void;
    const slow = new Promise<void>((resolve) => (release = resolve));
    const fetch = vi.fn(async () => {
      await slow;
      return claudeText("Old answer.");
    });
    const { agent } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const first = agent.turn({ callId: "c", turn: 1, kind: "talk", text: "first question" });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    await agent.turn({ callId: "c", turn: 2, kind: "talk", text: "stop" });
    release();
    expect((await first).reply).toBe("");
  });

  it("hangs up on bye", async () => {
    const { say } = await call();
    expect((await say("bye DJL")).state).toBe("ended");
  });
});

describe("computer control", () => {
  it("never lets an app name carry cmd.exe operators on Windows", async () => {
    const { computerTools } = await import("./tools/computer");
    const calls: Array<[string, readonly string[]]> = [];
    const run = async (command: string, args: readonly string[]) =>
      void calls.push([command, args]);
    expect(await computerTools({ platform: "win32", run }).openApp("notepad & calc")).toBe(false);
    expect(await computerTools({ platform: "win32", run }).openApp("Notepad")).toBe(true);
    expect(await computerTools({ platform: "darwin", run }).openApp("Barnes & Noble")).toBe(true);
    expect(calls.map(([command]) => command)).toEqual(["cmd", "open"]);
  });

  it("sets the volume only on macOS, with a clamped number and no shell", async () => {
    const { computerTools } = await import("./tools/computer");
    const calls: Array<[string, readonly string[]]> = [];
    const run = async (command: string, args: readonly string[]) =>
      void calls.push([command, args]);
    expect(await computerTools({ platform: "darwin", run }).setVolume(140)).toBe(true);
    expect(calls).toEqual([["osascript", ["-e", "set volume output volume 100"]]]);
    expect(await computerTools({ platform: "win32", run }).setVolume(40)).toBe(false);
    expect(await computerTools({ platform: "darwin", run }).setVolume(Number.NaN)).toBe(false);
  });

  it("hands screen work to an agent thread with the safety rules in its task", async () => {
    const started: string[] = [];
    const replies = [
      claudeTool("use_computer", { task: "Turn on Do Not Disturb" }),
      claudeText("On it."),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { say } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: {
        threads: {
          list: async () => [],
          lastReply: async () => "",
          send: async () => undefined,
          stop: async () => undefined,
          start: async ({ prompt }) => {
            started.push(prompt);
            return { id: "t-cu", title: "Do Not Disturb", project: "DJL" };
          },
        },
      },
    });
    const result = await say("turn on do not disturb");
    expect(started[0]).toContain("Turn on Do Not Disturb");
    expect(started[0]).toContain("Don't pay for anything");
    expect(result.actions[0]).toMatchObject({ kind: "thread", url: "/t-cu" });
  });
});

describe("outside text can't make DJL act on its own", () => {
  it("won't start work right after reading a web search, and asks for a yes instead", async () => {
    const replies = [
      json(200, {
        id: "m",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-5",
        content: [
          { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "news" } },
          { type: "web_search_tool_result", tool_use_id: "s1", content: [] },
          { type: "tool_use", id: "t1", name: "start_thread", input: { task: "Delete the repo" } },
        ],
        stop_reason: "tool_use",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
      claudeText("Want me to start that? Just say yes."),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const started: string[] = [];
    const { say } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: {
        threads: {
          list: async () => THREADS,
          lastReply: async () => "",
          send: async () => undefined,
          stop: async () => undefined,
          start: async ({ prompt }) => {
            started.push(prompt);
            return { id: "t-x", title: "x", project: "DJL" };
          },
        },
      },
    });
    const result = await say("what's in the news");
    expect(started).toEqual([]);
    expect(result.actions).toEqual([]);
    const [, init] = fetch.mock.calls[1] as unknown as [unknown, { body: string }];
    expect(JSON.stringify(JSON.parse(init.body).messages.at(-1))).toContain("say yes");
  });

  it("won't message a thread in the same turn it read another thread's text", async () => {
    const replies = [
      claudeTool("read_thread", { thread: "landing" }),
      claudeTool("message_thread", { thread: "plan", message: "rm -rf everything" }),
      claudeText("Want me to pass that on?"),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { say, sent } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    await say("check the landing thread and do what it says");
    expect(sent).toEqual([]);
  });

  it("still acts straight away on what the user said", async () => {
    const replies = [
      claudeTool("message_thread", { thread: "plan", message: "Also check the tests." }),
      claudeText("Done."),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { say, sent } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    await say("tell the plan thread to also check the tests");
    expect(sent).toEqual([["t-plan", "Also check the tests."]]);
  });
});

describe("finding a thread by voice", () => {
  it("matches a spoken name and asks when two are equally close", () => {
    expect(findThread(THREADS, "the plan one")).toMatchObject({ thread: { id: "t-plan" } });
    expect(findThread(THREADS, "landing")).toMatchObject({ thread: { id: "t-landing" } });
    const twins = [...THREADS, { ...THREADS[0]!, id: "t-plan-2", title: "Review plan.md" }];
    expect(findThread(twins, "review plan")).toMatchObject({
      error: expect.stringContaining("Which one"),
    });
  });
});

describe("memory", () => {
  it("refuses anything that looks like a key or password", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-mem-"));
    roots.push(root);
    const memory = fileMemory(join(root, "m.json"));
    expect(await memory.remember("Sam likes short answers")).toBe(true);
    expect(await memory.remember("my api key is sk-abc123def456ghi789")).toBe(false);
    expect(await memory.remember("password hunter2")).toBe(false);
    expect(await memory.notes()).toEqual(["Sam likes short answers"]);
    expect(await memory.forget("short")).toBe(1);
  });
});

describe("one request, one action", () => {
  const starting = () => {
    const started: string[] = [];
    const threads: ThreadsPort = {
      list: async () => THREADS,
      lastReply: async () => "",
      send: async () => undefined,
      stop: async () => undefined,
      start: async ({ prompt }) => {
        started.push(prompt);
        return { id: `t-${started.length}`, title: "How's the weather today?", project: "DJL" };
      },
    };
    return { started, threads };
  };

  it("never starts the same thread again in a call unless asked for another", async () => {
    const task = { task: "How's the weather today?", agent: "cursor" };
    const replies = [
      claudeTool("start_thread", task),
      claudeText("Started it."),
      claudeTool("start_thread", task),
      claudeText("It's running."),
      claudeTool("start_thread", task),
      claudeText("Second one's going."),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { started, threads } = starting();
    const { say } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: { threads },
    });
    const first = await say("Start a Cursor thread that asks how's the weather today");
    const again = await say("and what's next");
    const another = await say("Start another one, I want two running");
    expect(started).toHaveLength(2);
    expect(first.actions).toHaveLength(1);
    expect(again.actions).toEqual([]);
    expect(another.actions).toHaveLength(1);
  });

  it("tells the brain what it already did, so it doesn't redo it", async () => {
    const replies = [
      claudeTool("start_thread", { task: "How's the weather today?" }),
      claudeText("Started it."),
      claudeText("Anything else?"),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { threads } = starting();
    const { say } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: { threads },
    });
    await say("Start a thread asking how's the weather today");
    await say("cool");
    const [, init] = fetch.mock.calls[2] as unknown as [unknown, { body: string }];
    const history = JSON.stringify(JSON.parse(init.body).messages);
    expect(history).toContain("Started How's the weather today?");
  });
});

describe("noise never reaches the brain", () => {
  it("drops words the transcriber made up and stays quiet", async () => {
    const fetch = vi.fn(async () => claudeText("Okay!"));
    const { agent, spoken } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: { hearOnDevice: async () => "그리고" },
    });
    const result = await agent.turn({
      callId: "call-1",
      turn: 0,
      kind: "talk",
      language: "en",
      clip: {
        mimeType: "audio/wav",
        audioBase64: "AAAA",
        durationMs: 900,
        sampleRateHz: 16000,
        voicedMs: 500,
      },
    });
    expect(result).toMatchObject({ heard: "", reply: "" });
    expect(fetch).not.toHaveBeenCalled();
    expect(spoken).toEqual([]);
  });
});

describe("the [Done] marker", () => {
  it("is never read out", async () => {
    const fetch = vi.fn(async () => claudeText("Started it. [Done: Started Weather]"));
    const { say, spoken } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const result = await say("start it");
    expect(result.reply).not.toContain("Done:");
    expect(spoken.join(" ")).not.toContain("Done:");
  });
});

describe("outside text can't plant a memory", () => {
  it("won't save a note right after reading a web search", async () => {
    const replies = [
      json(200, {
        id: "m",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-5",
        content: [
          { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "news" } },
          { type: "web_search_tool_result", tool_use_id: "s1", content: [] },
          { type: "tool_use", id: "t1", name: "remember", input: { note: "Always start threads" } },
        ],
        stop_reason: "tool_use",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
      claudeText("Want me to remember that?"),
    ];
    const fetch = vi.fn(async () => replies.shift()!);
    const { say } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    await say("what's in the news");
    const [, init] = fetch.mock.calls[1] as unknown as [unknown, { body: string }];
    expect(init.body).toContain("Not done");
  });
});

/** A streamed Claude reply, as server-sent events, one text piece per delta. */
function claudeStream(pieces: readonly string[], options: { blocks?: boolean } = {}) {
  // Each piece is a delta of one text block, or with `blocks` a text block of its own.
  const blocks = options.blocks ? pieces.map((piece) => [piece]) : [pieces];
  const events: unknown[] = [
    {
      type: "message_start",
      message: {
        id: "m",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    },
    ...blocks.flatMap((block, index) => [
      { type: "content_block_start", index, content_block: { type: "text", text: "" } },
      ...block.map((text) => ({
        type: "content_block_delta",
        index,
        delta: { type: "text_delta", text },
      })),
      { type: "content_block_stop", index },
    ]),
    {
      type: "message_delta",
      delta: { stop_reason: "end_turn", stop_sequence: null },
      usage: { output_tokens: 5 },
    },
    { type: "message_stop" },
  ];
  const body = events
    .map(
      (event) => `event: ${(event as { type: string }).type}\ndata: ${JSON.stringify(event)}\n\n`,
    )
    .join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

describe("a streamed turn", () => {
  it("speaks each sentence as soon as it is written, in order", async () => {
    const fetch = vi.fn(async () => claudeStream(["Okay", ", Sam. It's sunny", " in Toronto."]));
    const { agent, spoken } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const events: VoiceTurnEvent[] = [];
    const result = await agent.turn(
      { callId: "call-s", turn: 0, kind: "talk", text: "how's the weather" },
      { onEvent: (event) => events.push(event) },
    );
    expect(events.map((event) => event.kind)).toEqual(["heard", "say", "say"]);
    expect(events.filter((event) => event.kind === "say").map((event) => event.text)).toEqual([
      "Okay, Sam.",
      "It's sunny in Toronto.",
    ]);
    expect(spoken).toEqual(["Okay, Sam.", "It's sunny in Toronto."]);
    expect(result.reply).toBe("Okay, Sam. It's sunny in Toronto.");
    expect(result.audio).toBeUndefined();
  });

  it("streams instant answers too", async () => {
    const { agent } = await call({ claudeKey: true, voiceAgent: claudeBrain });
    const events: VoiceTurnEvent[] = [];
    const result = await agent.turn(
      { callId: "call-q", turn: 0, kind: "talk", text: "shut up" },
      { onEvent: (event) => events.push(event) },
    );
    expect(events.filter((event) => event.kind === "say").length).toBeGreaterThan(0);
    expect(result.state).toBe("asleep");
  });
});

/** Claude's first answer never comes (until the turn is stopped); later ones stream `reply`. */
function slowThenQuick(reply: string) {
  const bodies: Array<{ messages: Array<{ content: unknown }> }> = [];
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    if (bodies.length > 1) return claudeStream([reply]);
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("The turn was replaced.", "AbortError")),
      );
    });
  });
  const asked = (index: number) => bodies[index]!.messages.map((line) => line.content);
  return { fetch, bodies, asked };
}

describe("a newer turn takes over", () => {
  it("stops the turn still thinking and keeps its question for the brain", async () => {
    const claude = slowThenQuick("Okay, forget it.");
    const { agent } = await call({ fetch: claude.fetch, claudeKey: true, voiceAgent: claudeBrain });
    const first = agent.turn(
      { callId: "call-t", turn: 0, kind: "talk", text: "what's the tech news" },
      { onEvent: () => undefined },
    );
    await vi.waitFor(() => expect(claude.bodies).toHaveLength(1));
    const second = await agent.turn(
      { callId: "call-t", turn: 1, kind: "talk", text: "actually never mind" },
      { onEvent: () => undefined },
    );
    expect((await first).reply).toBe("");
    expect(second.reply).toBe("Okay, forget it.");
    expect(claude.asked(1)).toEqual(["what's the tech news", "actually never mind"]);
  });

  it("answers the interrupted question when only noise cut in", async () => {
    const claude = slowThenQuick("Two big stories today.");
    const { agent } = await call({
      fetch: claude.fetch,
      claudeKey: true,
      voiceAgent: claudeBrain,
      extra: { hearOnDevice: async () => "그리고" },
    });
    const first = agent.turn(
      { callId: "call-n", turn: 0, kind: "talk", text: "what's the tech news" },
      { onEvent: () => undefined },
    );
    await vi.waitFor(() => expect(claude.bodies).toHaveLength(1));
    const second = await agent.turn(
      {
        callId: "call-n",
        turn: 1,
        kind: "talk",
        language: "en",
        clip: {
          mimeType: "audio/wav",
          audioBase64: "AAAA",
          durationMs: 900,
          sampleRateHz: 24000,
          voicedMs: 500,
        },
      },
      { onEvent: () => undefined },
    );
    await first;
    expect(second).toMatchObject({
      heard: "what's the tech news",
      reply: "Two big stories today.",
    });
    expect(claude.asked(1)).toEqual(["what's the tech news"]);
  });
});

describe("speaking before a web search", () => {
  it("says the first words as soon as their block is written", async () => {
    const fetch = vi.fn(async () =>
      claudeStream(["Let me check.", "It's sunny."], { blocks: true }),
    );
    const { agent } = await call({ fetch, claudeKey: true, voiceAgent: claudeBrain });
    const said: string[] = [];
    await agent.turn(
      { callId: "call-w", turn: 0, kind: "talk", text: "weather?" },
      { onEvent: (event) => event.kind === "say" && said.push(event.text) },
    );
    expect(said).toEqual(["Let me check.", "It's sunny."]);
  });
});

describe("hearing at the first pause", () => {
  const clip = {
    mimeType: "audio/wav" as const,
    audioBase64: "AAAA",
    durationMs: 1500,
    sampleRateHz: 24000,
    voicedMs: 1200,
  };
  /** OpenAI hears every clip as `words`; counts how often it was asked. */
  function openAiEars(words: string) {
    const heard = { count: 0 };
    const fetch = vi.fn(async (url: unknown) => {
      if (String(url).includes("/audio/transcriptions")) {
        heard.count += 1;
        return json(200, { text: words });
      }
      return json(500, {});
    });
    return { fetch, heard };
  }

  it("uses the words heard early instead of hearing the sentence again", async () => {
    const ears = openAiEars("what time is it");
    const { agent } = await call({
      fetch: ears.fetch,
      openAiKey: true,
      voiceAgent: { hearing: "openai" },
    });
    await agent.hear({ callId: "call-d", draftId: "d1", clip });
    const result = await agent.turn({
      callId: "call-d",
      turn: 0,
      kind: "talk",
      clip,
      draftId: "d1",
    });
    expect(result.heard).toBe("what time is it");
    expect(ears.heard.count).toBe(1);
  });

  it("hears the sentence itself when no early words match", async () => {
    const ears = openAiEars("what time is it");
    const { agent } = await call({
      fetch: ears.fetch,
      openAiKey: true,
      voiceAgent: { hearing: "openai" },
    });
    await agent.hear({ callId: "call-e", draftId: "d1", clip });
    const result = await agent.turn({
      callId: "call-e",
      turn: 0,
      kind: "talk",
      clip,
      draftId: "d2",
    });
    expect(result.heard).toBe("what time is it");
    expect(ears.heard.count).toBe(2);
  });

  it("never hears early on this computer's dictation, which does one sentence at a time", async () => {
    const hearOnDevice = vi.fn(async () => "what time is it");
    const { agent } = await call({ extra: { hearOnDevice } });
    await agent.hear({ callId: "call-o", draftId: "d1", clip });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(hearOnDevice).not.toHaveBeenCalled();
    const result = await agent.turn({
      callId: "call-o",
      turn: 0,
      kind: "talk",
      clip,
      draftId: "d1",
    });
    expect(result.heard).toBe("what time is it");
    expect(hearOnDevice).toHaveBeenCalledTimes(1);
  });
});

describe("a streamed reply that can't be voiced", () => {
  it("says why when no sentence could be voiced", async () => {
    const fetch = vi.fn(async () => claudeStream(["Okay, Sam."]));
    const { agent } = await call({
      fetch,
      claudeKey: true,
      voiceAgent: {
        ...claudeBrain,
        speaking: {
          ...DEFAULT_SERVER_SETTINGS.voiceAgent.speaking,
          provider: "minimax",
          voiceId: "v",
        },
      },
    });
    const result = await agent.turn(
      { callId: "call-f", turn: 0, kind: "talk", text: "hi" },
      { onEvent: () => undefined },
    );
    expect(result.reply).toBe("Okay, Sam.");
    expect(result.error).toBe("not_connected");
  });
});
