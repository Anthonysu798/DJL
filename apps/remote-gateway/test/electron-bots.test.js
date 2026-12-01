// FILE: electron-bots.test.js
// Purpose: Verifies the phone's DJL Bots methods: the roster with each bot's latest chat and status,
//          bot chats tagged in the chat list, a new chat in the bot's home, and that guests get none.
// Layer: Unit test
// Exports: node:test suite
// Depends on: node:test, node:assert/strict, ../src/electron-app-server-adapter

const test = require("node:test");
const assert = require("node:assert/strict");

const { createElectronAppServerTransport } = require("../src/electron-app-server-adapter");

const MODEL = { provider: "claudeAgent", model: "claude-opus-4-5" };

function bot(id, overrides = {}) {
  return {
    id,
    projectId: `project-${id}`,
    homePath: `/state/bots/${id}`,
    name: `Bot ${id}`,
    description: `About ${id}`,
    avatar: { emoji: "🤖", color: "#112233", image: "data:image/png;base64,AAAA" },
    modelSelection: MODEL,
    computerUse: false,
    skills: [],
    starters: [],
    presetId: null,
    importedFrom: null,
    pinned: false,
    hidden: false,
    permission: "auto",
    appIds: null,
    voice: { autoRead: false, voiceName: null, rate: 1 },
    serverId: null,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}

function thread(id, projectId, overrides = {}) {
  return {
    id,
    projectId,
    title: id,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    modelSelection: MODEL,
    runtimeMode: "full-access",
    worktreePath: null,
    messages: [],
    activities: [],
    session: null,
    latestTurn: null,
    archivedAt: null,
    deletedAt: null,
    ...overrides,
  };
}

const BOTS = [
  bot("idle"),
  bot("busy", { pinned: true, createdAt: "2026-12-01T08:00:00.000Z" }),
  bot("asks", { hidden: true }),
  bot("broke"),
  bot("fresh", { createdAt: "2026-12-01T09:30:00.000Z" }),
];
const THREADS = [
  thread("idle-old", "project-idle", { updatedAt: "2026-12-01T10:00:00.000Z" }),
  thread("idle-new", "project-idle", {
    updatedAt: "2026-12-01T10:05:00.000Z",
    latestTurn: { turnId: "t1", state: "completed", completedAt: "2026-12-01T10:05:00.000Z" },
  }),
  thread("idle-archived", "project-idle", {
    updatedAt: "2026-12-01T11:00:00.000Z",
    archivedAt: "2026-12-01T11:00:00.000Z",
  }),
  thread("busy-1", "project-busy", {
    updatedAt: "2026-12-01T10:01:00.000Z",
    session: { status: "running", activeTurnId: "t2" },
    latestTurn: { turnId: "t2", state: "running", completedAt: null },
  }),
  thread("asks-1", "project-asks", {
    updatedAt: "2026-12-01T10:02:00.000Z",
    hasPendingApprovals: true,
    session: { status: "running", activeTurnId: "t3" },
  }),
  thread("broke-1", "project-broke", {
    updatedAt: "2026-12-01T10:03:00.000Z",
    latestTurn: { turnId: "t4", state: "error", completedAt: "2026-12-01T10:03:00.000Z" },
  }),
  thread("plain-1", "project-plain", { updatedAt: "2026-12-01T10:04:00.000Z" }),
];
const PROJECTS = [
  ...BOTS.map((entry) => ({ id: entry.projectId, kind: "bot", workspaceRoot: entry.homePath })),
  { id: "project-plain", kind: "project", workspaceRoot: "/code/plain" },
];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function createBotsBackend({ bots = BOTS, guestScope = null, botsFail = false } = {}) {
  const requests = [];
  // A thread.create lands in the snapshot, as it does on the desktop.
  const threads = [...THREADS];
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      if (tag === "bots.list") {
        if (botsFail) throw new Error("bots table is locked");
        return { bots };
      }
      // A phone-picked model resolves against these, like the desktop's own catalog.
      if (tag === "server.getConfig") {
        return {
          providers: [{ provider: "codex", available: true, authStatus: "authenticated" }],
        };
      }
      if (tag === "provider.listModels") return { models: [{ slug: "gpt-5.5", name: "GPT" }] };
      if (tag === "orchestration.dispatchCommand") {
        if (payload.type === "thread.create") {
          threads.push(
            thread(payload.threadId, payload.projectId, {
              modelSelection: payload.modelSelection,
              runtimeMode: payload.runtimeMode,
            }),
          );
        }
        return { sequence: 9 };
      }
      return { snapshotSequence: 3, projects: PROJECTS, threads };
    },
    subscribe() {
      return () => {};
    },
    shutdown() {},
  };
  const outbound = [];
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
    now: () => "2026-12-01T12:00:00.000Z",
    guestScope,
  });
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  let sequence = 0;
  return {
    backendCalls: (tag) => requests.filter((r) => r.tag === tag).map((r) => r.payload),
    async call(method, params) {
      const id = `phone-${++sequence}`;
      transport.send(JSON.stringify({ id, method, params }));
      for (let attempt = 0; attempt < 50; attempt += 1) {
        await flush();
        const response = outbound.find((m) => m.id === id);
        if (response) return response;
      }
      return undefined;
    },
  };
}

test("initialize advertises bot support", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("initialize", {});
  assert.equal(response.result.capabilities.djlBots, true);
});

function row(id, latestThreadId, status, extra = {}) {
  return {
    id,
    name: `Bot ${id}`,
    description: `About ${id}`,
    emoji: "🤖",
    color: "#112233",
    projectId: `project-${id}`,
    latestThreadId,
    status,
    pinned: false,
    hidden: false,
    ...extra,
  };
}

test("lists bots with latest thread", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("djl/bots/list", {});
  // Pinned first, then the rest by their latest chat (a bot without chats by when it was made),
  // hidden last. The photo never travels: emoji and color only.
  assert.deepEqual(response.result, {
    bots: [
      row("busy", "busy-1", "working", { pinned: true }),
      row("idle", "idle-new", "idle"),
      row("broke", "broke-1", "failed"),
      row("fresh", null, "idle"),
      row("asks", "asks-1", "waiting", { hidden: true }),
    ],
  });
  assert.doesNotMatch(JSON.stringify(response.result), /data:image/);
});

test("tags bot threads", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("thread/list", {});
  const byId = new Map(response.result.data.map((entry) => [entry.id, entry]));
  assert.equal(byId.get("idle-new").djlScope, "bot");
  assert.equal(byId.get("idle-new").botId, "idle");
  // The phone names a bot chat after the bot, not its hidden home folder.
  assert.equal(byId.get("idle-new").botName, "Bot idle");
  assert.equal(byId.get("busy-1").botId, "busy");
  assert.equal(byId.get("plain-1").djlScope, "project");
  assert.equal(byId.get("plain-1").botId, undefined);
  assert.equal(byId.get("plain-1").botName, undefined);
  assert.equal(fake.backendCalls("bots.list").length, 1);
  // Asked again on the next list, so a bot made in between is tagged too.
  await fake.call("thread/list", {});
  assert.equal(fake.backendCalls("bots.list").length, 2);
});

test("the chat list still loads when the bots cannot be read", async () => {
  const fake = createBotsBackend({ botsFail: true });
  const response = await fake.call("thread/list", {});
  assert.equal(response.result.data.length, 6);
  assert.equal(response.result.data.find((entry) => entry.id === "idle-new").djlScope, "project");
});

test("newChat creates a thread in the bot project with the bot model", async () => {
  const asking = bot("asker", { permission: "ask" });
  const fake = createBotsBackend({ bots: [asking, bot("auto")] });
  const response = await fake.call("djl/bots/newChat", { botId: "asker" });
  const [command] = fake.backendCalls("orchestration.dispatchCommand");
  assert.equal(command.type, "thread.create");
  assert.equal(command.projectId, "project-asker");
  assert.deepEqual(command.modelSelection, MODEL);
  assert.equal(command.runtimeMode, "approval-required");
  assert.equal(command.envMode, "local");
  assert.equal(command.worktreePath, null);
  assert.equal(command.branch, null);
  assert.equal(command.createdAt, "2026-12-01T12:00:00.000Z");
  assert.equal(response.result.threadId, command.threadId);
  assert.equal(response.result.djlMutation.status, "confirmed");

  await fake.call("djl/bots/newChat", { botId: "auto" });
  const second = fake.backendCalls("orchestration.dispatchCommand")[1];
  assert.equal(second.runtimeMode, "full-access");
  assert.notEqual(second.threadId, command.threadId);

  const missing = await fake.call("djl/bots/newChat", { botId: "gone" });
  assert.match(missing.error.message, /bot was not found/);
  assert.equal(fake.backendCalls("orchestration.dispatchCommand").length, 2);
});

test("a new chat started in a bot's home (New chat, /clear) is the bot's chat", async () => {
  const asking = bot("asker", { permission: "ask" });
  const fake = createBotsBackend({ bots: [asking] });
  PROJECTS.push({ id: "project-asker", kind: "bot", workspaceRoot: asking.homePath });
  try {
    // The phone sends its own model and access; the bot's own win.
    const response = await fake.call("thread/start", {
      cwd: asking.homePath,
      model: "gpt-5.5",
      modelProvider: "codex",
      approvalPolicy: "never",
      sandbox: "danger-full-access",
    });
    const [command] = fake.backendCalls("orchestration.dispatchCommand");
    assert.equal(command.type, "thread.create");
    assert.equal(command.projectId, "project-asker");
    assert.deepEqual(command.modelSelection, MODEL);
    assert.equal(command.runtimeMode, "approval-required");
    assert.equal(response.result.runtimeMode, "approval-required");
    assert.equal(response.result.thread.djlScope, "bot");
    assert.equal(response.result.thread.botId, "asker");
    assert.equal(response.result.thread.botName, "Bot asker");
  } finally {
    PROJECTS.pop();
  }
});

test("reading a bot chat tags it as the bot's", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("thread/read", { threadId: "idle-new" });
  assert.equal(response.result.thread.djlScope, "bot");
  assert.equal(response.result.thread.botId, "idle");
  assert.equal(response.result.thread.botName, "Bot idle");
  const plain = await fake.call("thread/read", { threadId: "plain-1" });
  assert.equal(plain.result.thread.djlScope, "project");
  assert.equal(plain.result.thread.botId, undefined);
});

test("guests cannot call djl/bots/*", async () => {
  for (const role of ["viewer", "chat", "agent"]) {
    const fake = createBotsBackend({
      guestScope: {
        guestId: "guest0001",
        groupId: "group-1",
        threadId: "group-thread",
        role,
        name: "Bo",
      },
    });
    for (const method of ["djl/bots/list", "djl/bots/newChat"]) {
      const response = await fake.call(method, { botId: "idle" });
      assert.match(response.error.message, /not available to guests/, `${role} ${method}`);
    }
    assert.equal(fake.backendCalls("bots.list").length, 0);
    assert.equal(fake.backendCalls("orchestration.dispatchCommand").length, 0);
    // Their phone shows no Bots tab.
    const initialize = await fake.call("initialize", {});
    assert.notEqual(initialize.result.capabilities.djlBots, true, role);
  }
});
