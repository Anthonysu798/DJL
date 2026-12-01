import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ProviderSessionStartInput } from "@djl/contracts";
import { ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { createLocalChatDriverFactory, listLocalChatModels } from "./localChat";
import type { NativeSink } from "./types";

const GiB = 1024 ** 3;

type Handler = (body: any, res: ServerResponse, req: IncomingMessage) => void;

interface FakeRuntime {
  readonly url: string;
  readonly requests: { path: string; body: any }[];
  on(route: string, handler: Handler): void;
}

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.closeAllConnections();
          server.close(() => resolve());
        }),
    ),
  );
});

async function fakeRuntime(): Promise<FakeRuntime> {
  const handlers = new Map<string, Handler>();
  const requests: { path: string; body: any }[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : undefined;
      const path = req.url ?? "";
      requests.push({ path, body });
      const handler = handlers.get(`${req.method} ${path}`);
      if (!handler) {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "not found" }));
        return;
      }
      handler(body, res, req);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    on: (route, handler) => void handlers.set(route, handler),
  };
}

/** A base URL nothing listens on. */
async function deadUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}`;
}

const json = (res: ServerResponse, value: unknown, status = 200) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(value));
};

const ndjson = (res: ServerResponse, lines: unknown[]) => {
  res.writeHead(200, { "content-type": "application/x-ndjson" });
  for (const line of lines) res.write(`${JSON.stringify(line)}\n`);
  res.end();
};

const ollamaLines = (parts: string[], counts = { prompt: 10, output: 5 }) => [
  ...parts.map((content) => ({ message: { role: "assistant", content }, done: false })),
  {
    message: { role: "assistant", content: "" },
    done: true,
    prompt_eval_count: counts.prompt,
    eval_count: counts.output,
  },
];

const start = (model: string): ProviderSessionStartInput => ({
  threadId: ThreadId.makeUnsafe("thread-local"),
  cwd: process.cwd(),
  runtimeMode: "approval-required",
  modelSelection: { provider: "localChat", model },
});

const turn = (input: string) => ({ threadId: ThreadId.makeUnsafe("thread-local"), input });

function sink() {
  const events: Record<string, any>[] = [];
  const s: NativeSink = {
    emit: (e) => void events.push(e),
    request: async () => "cancel",
    fail: () => {},
  };
  return { s, events };
}

const chatBodies = (runtime: FakeRuntime, path: string) =>
  runtime.requests.filter((request) => request.path === path).map((request) => request.body);

describe("Local chat driver", () => {
  it("streams Ollama NDJSON under one item id and keeps both turns in history", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) =>
      json(res, { model_info: { "qwen2.context_length": 32768 } }),
    );
    let reply = 0;
    ollama.on("POST /api/chat", (_body, res) =>
      ndjson(res, reply++ === 0 ? ollamaLines(["Hel", "lo"]) : ollamaLines(["Again"])),
    );
    const { s, events } = sink();
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/qwen3:1.7b"), s);

    await driver.send(turn("hi"));
    const deltas = events.filter((e) => e.type === "content.delta");
    expect(deltas.map((e) => e.payload.delta)).toEqual(["Hel", "lo"]);
    expect(deltas.every((e) => e.payload.streamKind === "assistant_text")).toBe(true);
    expect(new Set(deltas.map((e) => e.itemId)).size).toBe(1);
    expect(events.find((e) => e.type === "thread.token-usage.updated")?.payload.usage).toEqual({
      usedTokens: 15,
      inputTokens: 10,
      outputTokens: 5,
      maxTokens: 32768,
    });

    await driver.send(turn("again"));
    const [first, second] = chatBodies(ollama, "/api/chat");
    expect(first).toMatchObject({ model: "qwen3:1.7b", stream: true });
    expect(second.messages).toHaveLength(4);
    expect(second.messages.map((m: { role: string }) => m.role)).toEqual([
      "system",
      "user",
      "assistant",
      "user",
    ]);
    expect(second.messages[2].content).toBe("Hello");
    expect(second.messages[3].content).toBe("again");
  });

  it("sends num_ctx as the trained context capped at 64k, or 32k under 16 GiB", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) =>
      json(res, { model_info: { "llama.context_length": 131072 } }),
    );
    ollama.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["ok"])));

    const big = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/llama3.2:1b"), sink().s);
    await big.send(turn("hi"));
    const small = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 8 * GiB,
    })(start("ollama/llama3.2:1b"), sink().s);
    await small.send(turn("hi"));

    expect(chatBodies(ollama, "/api/chat").map((body) => body.options.num_ctx)).toEqual([
      65536, 32768,
    ]);
    expect(chatBodies(ollama, "/api/show")[0]).toEqual({ model: "llama3.2:1b" });
  });

  it("uses the cap alone when Ollama cannot report the trained context", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, { error: "boom" }, 500));
    ollama.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["ok"])));
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/tiny"), sink().s);
    await driver.send(turn("hi"));
    expect(chatBodies(ollama, "/api/chat")[0].options.num_ctx).toBe(65536);
  });

  it("streams LM Studio server-sent events", async () => {
    const lmStudio = await fakeRuntime();
    lmStudio.on("POST /v1/chat/completions", (_body, res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write('data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n');
      res.write('data: {"choices":[{"delta":{"content":"Hi "}}]}\n\n');
      res.write('data: {"choices":[{"delta":{"content":"there"}}]}\n\n');
      res.end("data: [DONE]\n\n");
    });
    const { s, events } = sink();
    const driver = await createLocalChatDriverFactory({ lmStudioBaseUrl: lmStudio.url })(
      start("lmstudio/qwen2.5-0.5b-instruct"),
      s,
    );
    await driver.send(turn("hello"));
    const deltas = events.filter((e) => e.type === "content.delta");
    expect(deltas.map((e) => e.payload.delta)).toEqual(["Hi ", "there"]);
    expect(new Set(deltas.map((e) => e.itemId)).size).toBe(1);
    expect(chatBodies(lmStudio, "/v1/chat/completions")[0]).toMatchObject({
      model: "qwen2.5-0.5b-instruct",
      stream: true,
    });
  });

  it("interrupts mid-stream, ends the turn interrupted, and keeps the partial reply", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, {}));
    let call = 0;
    ollama.on("POST /api/chat", (_body, res) => {
      if (call++ === 0) {
        res.writeHead(200, { "content-type": "application/x-ndjson" });
        res.write(`${JSON.stringify({ message: { content: "Partial" }, done: false })}\n`);
        return; // hold the stream open
      }
      ndjson(res, ollamaLines(["Next"]));
    });
    const { s, events } = sink();
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/tiny"), s);

    const sending = driver.send(turn("tell me a story"));
    await expect.poll(() => events.some((e) => e.type === "content.delta")).toBe(true);
    await driver.interrupt();
    await sending;
    expect(events.at(-1)).toEqual({ type: "turn.completed", payload: { state: "interrupted" } });

    await driver.send(turn("continue"));
    const second = chatBodies(ollama, "/api/chat")[1];
    expect(second.messages.slice(1)).toEqual([
      { role: "user", content: "tell me a story" },
      { role: "assistant", content: "Partial" },
      { role: "user", content: "continue" },
    ]);
  });

  it("fails with a plain message when Ollama stops mid-reply and keeps the partial reply", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, {}));
    let call = 0;
    ollama.on("POST /api/chat", (_body, res) => {
      if (call++ === 0) {
        res.writeHead(200, { "content-type": "application/x-ndjson" });
        res.write(`${JSON.stringify({ message: { content: "Half" }, done: false })}\n`);
        setTimeout(() => res.socket?.destroy(), 20);
        return;
      }
      ndjson(res, ollamaLines(["Rest"]));
    });
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/tiny"), sink().s);

    await expect(driver.send(turn("go"))).rejects.toThrow(
      "Ollama stopped before finishing the reply.",
    );
    await driver.send(turn("again"));
    expect(chatBodies(ollama, "/api/chat")[1].messages.slice(1)).toEqual([
      { role: "user", content: "go" },
      { role: "assistant", content: "Half" },
      { role: "user", content: "again" },
    ]);
  });

  it("drops a failed turn that produced nothing so a retry does not repeat it", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, {}));
    let call = 0;
    ollama.on("POST /api/chat", (_body, res) =>
      call++ === 0 ? json(res, { error: "out of memory" }, 500) : ndjson(res, ollamaLines(["ok"])),
    );
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/tiny"), sink().s);
    await expect(driver.send(turn("hi"))).rejects.toThrow("out of memory");
    await driver.send(turn("hi"));
    expect(chatBodies(ollama, "/api/chat")[1].messages.slice(1)).toEqual([
      { role: "user", content: "hi" },
    ]);
  });

  it("says Ollama isn't running when nothing answers", async () => {
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: await deadUrl(),
      totalMemoryBytes: 32 * GiB,
    })(start("ollama/tiny"), sink().s);
    await expect(driver.send(turn("hi"))).rejects.toThrow(
      "Ollama isn't running. Start it, then try again.",
    );
  });

  it("asks for the model when the runtime does not have it", async () => {
    const runtime = await fakeRuntime();
    runtime.on("POST /api/show", (_body, res) => json(res, { error: "not found" }, 404));
    runtime.on("POST /api/chat", (_body, res) =>
      json(res, { error: "model 'qwen3:1.7b' not found" }, 404),
    );
    runtime.on("POST /v1/chat/completions", (_body, res) =>
      json(res, { error: { message: "model not loaded" } }, 404),
    );
    const factory = createLocalChatDriverFactory({
      ollamaBaseUrl: runtime.url,
      lmStudioBaseUrl: runtime.url,
      totalMemoryBytes: 32 * GiB,
    });
    const ollama = await factory(start("ollama/qwen3:1.7b"), sink().s);
    await expect(ollama.send(turn("hi"))).rejects.toThrow(
      "Download qwen3:1.7b in Settings › Local Models.",
    );
    const lmStudio = await factory(start("lmstudio/gemma-3-1b"), sink().s);
    await expect(lmStudio.send(turn("hi"))).rejects.toThrow("Load gemma-3-1b in LM Studio.");
  });

  it("refuses a model that is not local before any request", async () => {
    const runtime = await fakeRuntime();
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: runtime.url,
      lmStudioBaseUrl: runtime.url,
    })(start("gpt-5-mini"), sink().s);
    await expect(driver.send(turn("hi"))).rejects.toThrow("gpt-5-mini is not a local model.");
    expect(runtime.requests).toEqual([]);
  });

  it("lists models from both runtimes as local text-only models", async () => {
    const runtime = await fakeRuntime();
    runtime.on("GET /api/tags", (_body, res) =>
      json(res, { models: [{ name: "qwen3:1.7b", size: 1, details: { family: "qwen3" } }] }),
    );
    runtime.on("GET /v1/models", (_body, res) =>
      json(res, { data: [{ id: "gemma-3-1b", object: "model" }] }),
    );
    const deps = { ollamaBaseUrl: runtime.url, lmStudioBaseUrl: runtime.url };
    const expected = [
      {
        slug: "ollama/qwen3:1.7b",
        name: "qwen3:1.7b",
        processingLocality: "local",
        supportsToolCalls: false,
        supportsAttachments: false,
      },
      {
        slug: "lmstudio/gemma-3-1b",
        name: "gemma-3-1b",
        processingLocality: "local",
        supportsToolCalls: false,
        supportsAttachments: false,
      },
    ];
    expect((await listLocalChatModels(deps)).models).toEqual(expected);
    const driver = await createLocalChatDriverFactory(deps)(start("ollama/qwen3:1.7b"), sink().s);
    expect((await driver.models()).models).toEqual(expected);
    // Building a driver to list models never calls a runtime by itself.
    expect(runtime.requests.map((request) => request.path).toSorted()).toEqual([
      "/api/show",
      "/api/show",
      "/api/tags",
      "/api/tags",
      "/v1/models",
      "/v1/models",
    ]);
  });

  it("leaves embedding-only models out of the list", async () => {
    const runtime = await fakeRuntime();
    runtime.on("GET /api/tags", (_body, res) =>
      json(res, {
        models: [
          { name: "qwen3:1.7b", details: { family: "qwen3" } },
          { name: "nomic-embed-text:latest", details: { family: "nomic-bert" } },
          { name: "bge-m3:latest", details: { family: "bert" } },
          { name: "all-minilm:latest", details: { family: "bert", families: ["bert"] } },
          { name: "mxbai-embed-large:latest", details: { family: "llama" } },
          { name: "gemma3:1b", details: { family: "gemma3" } },
        ],
      }),
    );
    // A current Ollama says what each model can do; an old one does not.
    runtime.on("POST /api/show", (body, res) =>
      body.model === "qwen3:1.7b"
        ? json(res, { capabilities: ["completion", "tools"] })
        : body.model === "bge-m3:latest"
          ? json(res, { capabilities: ["embedding"] })
          : json(res, { model_info: {} }),
    );
    runtime.on("GET /v1/models", (_body, res) =>
      json(res, {
        data: [{ id: "gemma-3-1b" }, { id: "text-embedding-nomic-embed-text-v1.5" }],
      }),
    );
    const result = await listLocalChatModels({
      ollamaBaseUrl: runtime.url,
      lmStudioBaseUrl: runtime.url,
    });
    expect(result.models.map((model) => model.slug)).toEqual([
      "ollama/qwen3:1.7b",
      "ollama/gemma3:1b",
      "lmstudio/gemma-3-1b",
    ]);
  });

  it.each([
    ["Ollama", "ollama/tiny", "/api/chat"],
    ["LM Studio", "lmstudio/tiny", "/v1/chat/completions"],
  ] as const)(
    "fails the turn in plain words when %s sends a line it cannot read, and closes the request",
    async (name, model, path) => {
      const runtime = await fakeRuntime();
      runtime.on("POST /api/show", (_body, res) => json(res, {}));
      let closed = false;
      runtime.on(`POST ${path}`, (_body, res) => {
        res.on("close", () => (closed = true));
        res.writeHead(200, { "content-type": "text/plain" });
        res.write(path === "/api/chat" ? "{not json\n" : "data: {not json\n\n");
        // Hold the stream open: DJL must close it.
      });
      const driver = await createLocalChatDriverFactory({
        ollamaBaseUrl: runtime.url,
        lmStudioBaseUrl: runtime.url,
        totalMemoryBytes: 32 * GiB,
      })(start(model), sink().s);
      await expect(driver.send(turn("hi"))).rejects.toThrow(
        `${name} sent a reply DJL could not read.`,
      );
      await expect.poll(() => closed).toBe(true);
    },
  );

  it("asks to start Ollama before an Ollama turn, never before an LM Studio one", async () => {
    const runtime = await fakeRuntime();
    runtime.on("POST /api/show", (_body, res) => json(res, {}));
    runtime.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["ok"])));
    runtime.on("POST /v1/chat/completions", (_body, res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n');
    });
    const ensured: string[] = [];
    const factory = createLocalChatDriverFactory({
      ollamaBaseUrl: runtime.url,
      lmStudioBaseUrl: runtime.url,
      totalMemoryBytes: 32 * GiB,
      ensureOllama: async (slug) => {
        ensured.push(slug);
        // Started before the chat request goes out.
        expect(runtime.requests.some((request) => request.path === "/api/chat")).toBe(false);
      },
    });
    await (await factory(start("ollama/tiny"), sink().s)).send(turn("hi"));
    await (await factory(start("lmstudio/tiny"), sink().s)).send(turn("hi"));
    expect(ensured).toEqual(["ollama/tiny"]);
  });

  it("says why Ollama could not start when nothing answers", async () => {
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: await deadUrl(),
      totalMemoryBytes: 32 * GiB,
      ensureOllama: async () => {
        throw new Error("Install Ollama from https://ollama.com/download, then try again.");
      },
    })(start("ollama/tiny"), sink().s);
    await expect(driver.send(turn("hi"))).rejects.toThrow(
      "Install Ollama from https://ollama.com/download, then try again.",
    );
  });

  it("still chats when starting Ollama fails but Ollama answers", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, {}));
    ollama.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["ok"])));
    const { s, events } = sink();
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
      ensureOllama: async () => {
        throw new Error("Local model management is available in the desktop app.");
      },
    })(start("ollama/tiny"), s);
    await driver.send(turn("hi"));
    expect(events.filter((e) => e.type === "content.delta").map((e) => e.payload.delta)).toEqual([
      "ok",
    ]);
  });

  it("does not chat when the session closed before the turn reached the driver", async () => {
    const ollama = await fakeRuntime();
    ollama.on("POST /api/show", (_body, res) => json(res, {}));
    ollama.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["late"])));
    const { s, events } = sink();
    const ensured: string[] = [];
    const driver = await createLocalChatDriverFactory({
      ollamaBaseUrl: ollama.url,
      totalMemoryBytes: 32 * GiB,
      ensureOllama: async (slug) => void ensured.push(slug),
    })(start("ollama/tiny"), s);
    // An interrupt between turn.started and send() closes the session with nothing to abort.
    await driver.interrupt();
    driver.close();
    await expect(driver.send(turn("hi"))).rejects.toThrow();
    expect(ollama.requests).toEqual([]);
    expect(ensured).toEqual([]);
    expect(events.filter((e) => e.type === "content.delta")).toEqual([]);
  });

  describe("DJL's old runtime", () => {
    const stateDirs: string[] = [];
    afterEach(async () => {
      await Promise.all(
        stateDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
      );
    });

    // A state folder with DJL's old runtime installed, and a process list where that copy
    // listens on the given runtime's port.
    async function legacyOn(runtimeUrl: string) {
      const stateDir = await mkdtemp(join(tmpdir(), "djl-local-chat-legacy-"));
      stateDirs.push(stateDir);
      const runtimes = join(stateDir, "local-models", "runtimes");
      await mkdir(runtimes, { recursive: true });
      const port = new URL(runtimeUrl).port;
      const legacyExecutable = join(runtimes, "ollama", "current", "ollama");
      return {
        stateDir,
        legacySystem: {
          platform: "darwin" as const,
          runCommand: async (command: string, args: ReadonlyArray<string>) =>
            command === "lsof"
              ? args.includes(`-iTCP:${port}`)
                ? "4242\n"
                : ""
              : `1 /sbin/launchd\n4242 ${legacyExecutable}\n`,
        },
      };
    }

    function chattyRuntime(runtime: FakeRuntime) {
      runtime.on("GET /api/tags", (_body, res) =>
        json(res, { models: [{ name: "qwen3:1.7b", details: { family: "qwen3" } }] }),
      );
      runtime.on("POST /api/show", (_body, res) => json(res, { capabilities: ["completion"] }));
      runtime.on("GET /v1/models", (_body, res) => json(res, { data: [{ id: "gemma-3-1b" }] }));
      runtime.on("POST /api/chat", (_body, res) => ndjson(res, ollamaLines(["old"])));
      runtime.on("POST /v1/chat/completions", (_body, res) => {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.end('data: {"choices":[{"delta":{"content":"old"}}]}\n\ndata: [DONE]\n\n');
      });
    }

    it.each([
      ["Ollama", "ollama/qwen3:1.7b", "lmstudio/gemma-3-1b"],
      ["LM Studio", "lmstudio/gemma-3-1b", "ollama/qwen3:1.7b"],
    ] as const)(
      "lists nothing from %s when DJL's old copy serves it, and refuses to chat",
      async (name, oldSlug, userSlug) => {
        const old = await fakeRuntime();
        const user = await fakeRuntime();
        chattyRuntime(old);
        chattyRuntime(user);
        const oldIsOllama = name === "Ollama";
        const deps = {
          ollamaBaseUrl: oldIsOllama ? old.url : user.url,
          lmStudioBaseUrl: oldIsOllama ? user.url : old.url,
          totalMemoryBytes: 32 * GiB,
          ...(await legacyOn(old.url)),
        };
        expect((await listLocalChatModels(deps)).models.map((model) => model.slug)).toEqual([
          userSlug,
        ]);

        const ensured: string[] = [];
        const driver = await createLocalChatDriverFactory({
          ...deps,
          ensureOllama: async (slug) => void ensured.push(slug),
        })(start(oldSlug), sink().s);
        expect((await driver.models()).models.map((model) => model.slug)).toEqual([userSlug]);
        await expect(driver.send(turn("hi"))).rejects.toThrow(
          `DJL's old copy of ${name} is still running. Remove it in Settings › Local Models.`,
        );
        expect(old.requests.filter((request) => request.path.includes("chat"))).toEqual([]);
        expect(ensured).toEqual([]);
      },
    );
  });

  it("leaves Ollama's cloud models out of the Local list", async () => {
    const runtime = await fakeRuntime();
    runtime.on("GET /api/tags", (_body, res) =>
      json(res, {
        models: [
          { name: "qwen3:1.7b", details: { family: "qwen3" } },
          {
            name: "gpt-oss:120b-cloud",
            remote_model: "gpt-oss:120b",
            remote_host: "https://ollama.com:443",
            details: { family: "gptoss" },
          },
          { name: "glm-4.6:cloud", details: { family: "glm4" } },
          { name: "deepseek-v3.1:671b-cloud", details: { family: "deepseek2" } },
          { name: "mirror:latest", remote_host: "https://ollama.com:443", details: {} },
        ],
      }),
    );
    runtime.on("POST /api/show", (_body, res) => json(res, { capabilities: ["completion"] }));
    const result = await listLocalChatModels({
      ollamaBaseUrl: runtime.url,
      lmStudioBaseUrl: await deadUrl(),
    });
    expect(result.models.map((model) => model.slug)).toEqual(["ollama/qwen3:1.7b"]);
  });

  it("lists nothing when neither runtime answers", async () => {
    const result = await listLocalChatModels({
      ollamaBaseUrl: await deadUrl(),
      lmStudioBaseUrl: await deadUrl(),
    });
    expect(result.models).toEqual([]);
  });
});
