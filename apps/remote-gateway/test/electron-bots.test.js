// FILE: electron-bots.test.js
// Purpose: Verifies the phone's DJL Bots methods: the roster with each bot's latest chat and status,
//          bot chats tagged in the chat list, a new chat in the bot's home, a bot's settings,
//          memory, routines and nightly tidy-up, and that guests get none of it.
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
    session: { status: "running", activeTurnId: "turn-3" },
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

// What bots.listPresets answers: two of the desktop's templates.
const PRESETS = [
  {
    id: "seo",
    emoji: "📈",
    mascot: "owl",
    color: "#0EA5E9",
    plugins: ["semrush", "wordpress", "zapier", "gone"],
    routines: [
      { id: "weeklyAudit", when: { kind: "weekly", day: 1, time: "09:00" } },
      { id: "weeklyBriefs", when: { kind: "weekly", day: 5, time: "10:00" } },
    ],
  },
  { id: "writer", emoji: "✍️", mascot: "fox", color: "#D97706", plugins: [], routines: [] },
];

function catalogPlugin(id, displayName, apps = []) {
  return { id, name: id, displayName, builtIn: false, apps };
}

// plugins.getSnapshot: Semrush added but not signed in, WordPress added and signed in, Zapier not
// added; "gone" is not in this catalog.
const PLUGINS_SNAPSHOT = {
  sources: [
    {
      plugins: [
        catalogPlugin("semrush", "Semrush", [{ id: "semrush", auth: "oauth" }]),
        catalogPlugin("wordpress", "WordPress", [{ id: "wp", auth: "apiKey" }]),
        catalogPlugin("zapier", "Zapier", [{ id: "zapier", auth: "oauth" }]),
      ],
    },
  ],
  installed: [
    { pluginId: "semrush", enabled: true },
    { pluginId: "wordpress", enabled: true },
  ],
  connections: [
    { pluginId: "semrush", appId: "semrush", state: "expired" },
    { pluginId: "wordpress", appId: "wp", state: "connected" },
  ],
};

function createBotsBackend({
  bots = BOTS,
  guestScope = null,
  botsFail = false,
  automations = [],
  runs = [],
  extraThreads = [],
  approvals = [],
  profile = {},
  presets = PRESETS,
  pluginsSnapshot = PLUGINS_SNAPSHOT,
  pluginsFail = false,
  openScreen = null,
} = {}) {
  const requests = [];
  // A thread.create lands in the snapshot, as it does on the desktop.
  const threads = [...THREADS, ...extraThreads];
  // bots.update and automation.* change these, as the desktop's tables would.
  const botRows = bots.map((entry) => ({ ...entry }));
  const definitions = automations.map((entry) => ({ ...entry }));
  const approvalRows = approvals.map((entry) => ({ ...entry }));
  let savedProfile = { ...profile };
  let created = 0;
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      if (tag === "bots.list") {
        if (botsFail) throw new Error("bots table is locked");
        return { bots: botRows };
      }
      if (tag === "bots.update") {
        const index = botRows.findIndex((entry) => entry.id === payload.botId);
        const { botId: _botId, soul: _soul, ...fields } = payload;
        botRows[index] = { ...botRows[index], ...fields };
        return botRows[index];
      }
      if (tag === "bots.readHome" || tag === "bots.writeMemory") {
        const entry = botRows.find((candidate) => candidate.id === payload.botId);
        return {
          botId: entry.id,
          homePath: entry.homePath,
          soul: `Soul of ${entry.id}`,
          memory: payload.memory ?? `Memory of ${entry.id}`,
        };
      }
      if (tag === "bots.approvals.list") return { approvals: approvalRows };
      if (tag === "bots.listPresets") return { presets };
      if (tag === "plugins.getSnapshot") {
        if (pluginsFail) throw new Error("catalog is offline");
        return pluginsSnapshot;
      }
      if (tag === "bots.createFromPreset") {
        const made = bot("made", { name: payload.name, presetId: payload.presetId });
        botRows.push(made);
        return { bot: made, routines: payload.routines.map(({ id }) => ({ id, ok: true })) };
      }
      if (tag === "bots.profile.get") return savedProfile;
      if (tag === "bots.profile.set") {
        // Like the desktop: empty fields are left out.
        savedProfile = Object.fromEntries(Object.entries(payload).filter(([, value]) => value));
        return savedProfile;
      }
      if (tag === "bots.approvals.resolve") {
        const entry = approvalRows.find((candidate) => candidate.id === payload.id);
        if (!entry || entry.status !== "pending")
          throw new Error(`This draft was already ${entry?.status ?? "gone"}.`);
        Object.assign(entry, {
          status: payload.action === "approve" ? "approved" : "skipped",
          finalBody: payload.action === "approve" ? (payload.body ?? entry.body) : null,
          resolvedAt: "2026-12-01T12:00:00.000Z",
        });
        return entry;
      }
      if (tag === "automation.list") {
        return {
          definitions: definitions.filter(
            (entry) => !payload.projectId || entry.projectId === payload.projectId,
          ),
          runs: runs.filter((entry) => !payload.projectId || entry.projectId === payload.projectId),
        };
      }
      if (tag === "automation.create") {
        created += 1;
        const definition = {
          id: `auto-new-${created}`,
          ...payload,
          nextRunAt: "2026-12-02T03:00:00.000Z",
          createdAt: `2026-12-01T12:00:0${created}.000Z`,
        };
        definitions.push(definition);
        return definition;
      }
      if (tag === "automation.update") {
        const index = definitions.findIndex((entry) => entry.id === payload.id);
        definitions[index] = { ...definitions[index], ...payload };
        return definitions[index];
      }
      if (tag === "automation.delete") {
        definitions.splice(
          definitions.findIndex((entry) => entry.id === payload.id),
          1,
        );
        return undefined;
      }
      if (tag === "automation.runNow") return { run: { id: "run-1" } };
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
    openScreen,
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
  assert.equal(response.result.capabilities.djlBotSettings, true);
  assert.equal(response.result.capabilities.djlBotApprovals, true);
  assert.equal(response.result.capabilities.djlBotProfile, true);
  assert.equal(response.result.capabilities.djlBotCreate, true);
});

function row(id, latestThreadId, status, extra = {}) {
  return {
    id,
    name: `Bot ${id}`,
    description: `About ${id}`,
    emoji: "🤖",
    color: "#112233",
    mascot: null,
    projectId: `project-${id}`,
    latestThreadId,
    status,
    pinned: false,
    hidden: false,
    presetId: null,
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
    for (const method of [
      "djl/bots/list",
      "djl/bots/newChat",
      "djl/bots/get",
      "djl/bots/update",
      "djl/bots/memory/write",
      "djl/bots/routines/create",
      "djl/bots/routines/update",
      "djl/bots/routines/runNow",
      "djl/bots/routines/delete",
      "djl/bots/tidy",
      "djl/bots/approvals/list",
      "djl/bots/approvals/resolve",
      "djl/bots/profile/get",
      "djl/bots/profile/set",
      "djl/bots/templates",
      "djl/bots/create",
      "djl/bots/openPlugin",
    ]) {
      const response = await fake.call(method, {
        id: "approval-1",
        action: "approve",
        botId: "idle",
        routineId: "auto-idle",
        name: "Taken",
        memory: "x",
        enabled: true,
        instruction: "Hi",
        when: { kind: "daily", time: "09:00" },
        timezone: "UTC",
        confirmFullAccess: true,
        presetId: "seo",
        routines: [],
        pluginId: "semrush",
      });
      assert.match(response.error.message, /not available to guests/, `${role} ${method}`);
    }
    assert.equal(fake.backendCalls("bots.list").length, 0);
    assert.equal(fake.backendCalls("orchestration.dispatchCommand").length, 0);
    for (const tag of [
      "bots.update",
      "bots.readHome",
      "bots.writeMemory",
      "automation.list",
      "automation.create",
      "automation.update",
      "automation.delete",
      "automation.runNow",
      "bots.approvals.list",
      "bots.approvals.resolve",
      "bots.profile.get",
      "bots.profile.set",
      "bots.listPresets",
      "bots.createFromPreset",
      "plugins.getSnapshot",
    ])
      assert.equal(fake.backendCalls(tag).length, 0, `${role} ${tag}`);
    // Their phone shows no Bots tab and no bot settings.
    const initialize = await fake.call("initialize", {});
    assert.notEqual(initialize.result.capabilities.djlBots, true, role);
    assert.notEqual(initialize.result.capabilities.djlBotSettings, true, role);
    assert.notEqual(initialize.result.capabilities.djlBotApprovals, true, role);
    assert.notEqual(initialize.result.capabilities.djlBotProfile, true, role);
    assert.notEqual(initialize.result.capabilities.djlBotCreate, true, role);
  }
});

// The web's TIDY_MEMORY_PROMPT (apps/web/src/bots/botRoutines.ts), word for word.
const TIDY_PROMPT = [
  "[djl:tidy-memory]",
  "Tidy your memory file, MEMORY.md.",
  "Merge lines that say the same thing into one, and drop duplicates.",
  "Drop lines that are stale: out of date, replaced by a newer line, or no longer true.",
  "Keep every dated fact, with its date.",
  "Never add new facts, and change no other file.",
  "When you are done, reply with one short line saying what you changed.",
].join("\n");

function automation(id, projectId, overrides = {}) {
  return {
    id,
    projectId,
    name: `Routine ${id}`,
    prompt: `Do ${id}`,
    schedule: { type: "daily", timeOfDay: "09:00", timezone: "Asia/Shanghai" },
    enabled: true,
    nextRunAt: "2026-12-02T01:00:00.000Z",
    createdAt: "2026-12-01T08:00:00.000Z",
    ...overrides,
  };
}

test("get returns a bot's settings, soul, memory, tidy and routines", async () => {
  const thinking = bot("idle", {
    permission: "ask",
    computerUse: true,
    starters: ["Plan my day"],
    voice: { autoRead: true, voiceName: "Samantha", rate: 1.3 },
    modelSelection: {
      provider: "claudeAgent",
      model: "claude-opus-4-5",
      options: { effort: "high" },
    },
  });
  const fake = createBotsBackend({
    bots: [thinking, bot("fresh")],
    automations: [
      automation("later", "project-idle", { createdAt: "2026-12-01T09:00:00.000Z" }),
      automation("tidy", "project-idle", { prompt: TIDY_PROMPT, name: "Tidy memory" }),
      automation("first", "project-idle", {
        createdAt: "2026-12-01T07:00:00.000Z",
        enabled: false,
      }),
      automation("other", "project-plain"),
    ],
  });
  const response = await fake.call("djl/bots/get", { botId: "idle" });
  assert.deepEqual(response.result, {
    bot: {
      ...row("idle", "idle-new", "idle"),
      permission: "ask",
      computerUse: true,
      voice: { autoRead: true, rate: 1.3 },
      model: { provider: "claudeAgent", model: "claude-opus-4-5", effort: "high" },
      starters: ["Plan my day"],
    },
    soul: "Soul of idle",
    memory: "Memory of idle",
    tidy: true,
    // Oldest first, the tidy-up left out (it has its own switch).
    routines: [
      {
        id: "first",
        name: "Routine first",
        prompt: "Do first",
        schedule: { type: "daily", timeOfDay: "09:00", timezone: "Asia/Shanghai" },
        enabled: false,
        nextRunAt: "2026-12-02T01:00:00.000Z",
      },
      {
        id: "later",
        name: "Routine later",
        prompt: "Do later",
        schedule: { type: "daily", timeOfDay: "09:00", timezone: "Asia/Shanghai" },
        enabled: true,
        nextRunAt: "2026-12-02T01:00:00.000Z",
      },
    ],
  });
  assert.doesNotMatch(JSON.stringify(response.result), /data:image/);

  // No effort set, no tidy-up, no routines.
  const fresh = await fake.call("djl/bots/get", { botId: "fresh" });
  assert.deepEqual(fresh.result.bot.model, {
    provider: "claudeAgent",
    model: "claude-opus-4-5",
    effort: null,
  });
  assert.equal(fresh.result.bot.latestThreadId, null);
  assert.equal(fresh.result.tidy, false);
  assert.deepEqual(fresh.result.routines, []);

  const missing = await fake.call("djl/bots/get", { botId: "gone" });
  assert.match(missing.error.message, /bot was not found/);
});

test("get recognizes the first build's tidy-up and a paused one is off", async () => {
  const legacy = TIDY_PROMPT.slice("[djl:tidy-memory]".length + 1);
  const fake = createBotsBackend({
    automations: [automation("tidy", "project-idle", { prompt: legacy })],
  });
  const on = await fake.call("djl/bots/get", { botId: "idle" });
  assert.equal(on.result.tidy, true);
  assert.deepEqual(on.result.routines, []);

  const paused = createBotsBackend({
    automations: [automation("tidy", "project-idle", { prompt: TIDY_PROMPT, enabled: false })],
  });
  assert.equal((await paused.call("djl/bots/get", { botId: "idle" })).result.tidy, false);
});

test("get adds each routine's two latest reported results, newest first", async () => {
  const run = (id, automationId, at, result) => ({
    id,
    automationId,
    projectId: "project-idle",
    status: "succeeded",
    scheduledFor: at,
    startedAt: at,
    finishedAt: at,
    result: result && { outcome: "findings", unread: true, archivedAt: null, ...result },
  });
  const fake = createBotsBackend({
    automations: [automation("leads", "project-idle"), automation("quiet", "project-idle")],
    runs: [
      run("r1", "leads", "2026-12-01T09:00:00.000Z", {
        headline: "Oldest",
        summary: "Old.",
        severity: "info",
        metrics: [{ label: "Leads", value: 8 }],
      }),
      run("r2", "leads", "2026-12-03T09:00:00.000Z", {
        outcome: "needs-attention",
        headline: "12 leads, 2 refunds",
        summary: "Two refunds.",
        severity: "error",
        metrics: [
          { label: "Leads", value: 12 },
          { label: "Revenue", value: 900, unit: "USD" },
        ],
      }),
      // A run that reported nothing is skipped; it is not a result.
      run("r3", "leads", "2026-12-04T09:00:00.000Z", { summary: null }),
      run("r4", "leads", "2026-12-02T09:00:00.000Z", {
        headline: "10 leads",
        summary: null,
        metrics: [{ label: "Leads", value: 10 }],
      }),
      run("r5", "quiet", "2026-12-04T09:00:00.000Z", null),
    ],
  });
  const { routines } = (await fake.call("djl/bots/get", { botId: "idle" })).result;
  const leads = routines.find((entry) => entry.id === "leads");
  assert.deepEqual(leads.lastResults, [
    {
      headline: "12 leads, 2 refunds",
      summary: "Two refunds.",
      severity: "error",
      metrics: [
        { label: "Leads", value: 12 },
        { label: "Revenue", value: 900, unit: "USD" },
      ],
      at: "2026-12-03T09:00:00.000Z",
    },
    {
      headline: "10 leads",
      summary: null,
      severity: "info",
      metrics: [{ label: "Leads", value: 10 }],
      at: "2026-12-02T09:00:00.000Z",
    },
  ]);
  // A routine with no reported result keeps the old shape.
  assert.equal("lastResults" in routines.find((entry) => entry.id === "quiet"), false);
});

test("update maps the phone's fields onto bots.update", async () => {
  const fake = createBotsBackend();
  const emoji = await fake.call("djl/bots/update", { botId: "idle", emoji: "🦊" });
  // The color stays and an uploaded photo goes, so the new emoji shows.
  assert.deepEqual(fake.backendCalls("bots.update")[0], {
    botId: "idle",
    avatar: { emoji: "🦊", color: "#112233", image: null, mascot: null },
  });
  assert.equal(emoji.result.bot.emoji, "🦊");
  assert.equal(emoji.result.bot.latestThreadId, "idle-new");
  assert.equal(emoji.result.bot.permission, "auto");

  await fake.call("djl/bots/update", { botId: "idle", color: "#AABBCC" });
  assert.deepEqual(fake.backendCalls("bots.update")[1].avatar, {
    emoji: "🦊",
    color: "#AABBCC",
    image: null,
    mascot: null,
  });

  // Voice settings merge into the current voice, the rate kept to 0.5–2.
  await fake.call("djl/bots/update", { botId: "idle", autoRead: true });
  assert.deepEqual(fake.backendCalls("bots.update")[2].voice, {
    autoRead: true,
    voiceName: null,
    rate: 1,
  });
  await fake.call("djl/bots/update", { botId: "idle", rate: 3 });
  assert.deepEqual(fake.backendCalls("bots.update")[3].voice, {
    autoRead: true,
    voiceName: null,
    rate: 2,
  });
  const slow = await fake.call("djl/bots/update", { botId: "idle", rate: 0.1 });
  assert.equal(fake.backendCalls("bots.update")[4].voice.rate, 0.5);
  assert.deepEqual(slow.result.bot.voice, { autoRead: true, rate: 0.5 });

  // The model's effort goes under its provider's own key.
  const model = await fake.call("djl/bots/update", {
    botId: "idle",
    model: { provider: "codex", model: "gpt-5.5", effort: "high" },
  });
  assert.deepEqual(fake.backendCalls("bots.update")[5].modelSelection, {
    provider: "codex",
    model: "gpt-5.5",
    options: { reasoningEffort: "high" },
  });
  assert.deepEqual(model.result.bot.model, { provider: "codex", model: "gpt-5.5", effort: "high" });
  await fake.call("djl/bots/update", {
    botId: "idle",
    model: { provider: "claudeAgent", model: "claude-opus-4-5" },
  });
  assert.deepEqual(fake.backendCalls("bots.update")[6].modelSelection, {
    provider: "claudeAgent",
    model: "claude-opus-4-5",
  });

  // The rest pass through as they are.
  await fake.call("djl/bots/update", {
    botId: "idle",
    name: "  Scout  ",
    description: "Finds things",
    pinned: true,
    hidden: false,
    permission: "ask",
    computerUse: true,
    soul: "Be kind.",
  });
  assert.deepEqual(fake.backendCalls("bots.update")[7], {
    botId: "idle",
    name: "Scout",
    description: "Finds things",
    pinned: true,
    hidden: false,
    permission: "ask",
    computerUse: true,
    soul: "Be kind.",
  });
});

test("update picks a mascot and keeps it until a new emoji is picked", async () => {
  const fake = createBotsBackend();
  // A mascot replaces the uploaded photo; the emoji and color stay underneath.
  const fox = await fake.call("djl/bots/update", { botId: "idle", mascot: "fox" });
  assert.deepEqual(fake.backendCalls("bots.update")[0].avatar, {
    emoji: "🤖",
    color: "#112233",
    image: null,
    mascot: "fox",
  });
  assert.equal(fox.result.bot.mascot, "fox");
  assert.equal((await fake.call("djl/bots/get", { botId: "idle" })).result.bot.mascot, "fox");
  const listed = (await fake.call("djl/bots/list", {})).result.bots;
  assert.equal(listed.find((entry) => entry.id === "idle").mascot, "fox");

  // A color, or the same emoji again, keeps the mascot on its new tile.
  await fake.call("djl/bots/update", { botId: "idle", color: "#AABBCC", emoji: "🤖" });
  assert.equal(fake.backendCalls("bots.update")[1].avatar.mascot, "fox");
  // A different emoji means the person picked an emoji.
  const emoji = await fake.call("djl/bots/update", { botId: "idle", emoji: "🦉" });
  assert.equal(fake.backendCalls("bots.update")[2].avatar.mascot, null);
  assert.equal(emoji.result.bot.mascot, null);

  // Null clears it outright, and a mascot sent with an emoji wins.
  await fake.call("djl/bots/update", { botId: "idle", mascot: "owl", emoji: "🐼" });
  assert.deepEqual(fake.backendCalls("bots.update")[3].avatar, {
    emoji: "🐼",
    color: "#AABBCC",
    image: null,
    mascot: "owl",
  });
  await fake.call("djl/bots/update", { botId: "idle", mascot: null });
  assert.equal(fake.backendCalls("bots.update")[4].avatar.mascot, null);
});

test("update saves a buddy the phone picks, with its colour", async () => {
  const fake = createBotsBackend();
  const nimbus = await fake.call("djl/bots/update", {
    botId: "idle",
    mascot: "nimbus",
    color: "#2082fa",
  });
  assert.equal(nimbus.error, undefined);
  assert.deepEqual(fake.backendCalls("bots.update")[0].avatar, {
    emoji: "🤖",
    color: "#2082fa",
    image: null,
    mascot: "nimbus",
  });
  const unknown = await fake.call("djl/bots/update", { botId: "idle", mascot: "gizmo" });
  assert.match(unknown.error.message, /Pick one of the mascots/);
});

test("update refuses bad input before it reaches the computer", async () => {
  const fake = createBotsBackend();
  for (const params of [
    { name: "   " },
    { name: "Two\nlines" },
    { name: "x".repeat(65) },
    { description: 5 },
    { emoji: "" },
    { color: "red" },
    { mascot: "griffin" },
    { mascot: 3 },
    { pinned: "yes" },
    { permission: "maybe" },
    { computerUse: 1 },
    { autoRead: "on" },
    { rate: "fast" },
    { model: { provider: "codex" } },
    { model: "gpt-5.5" },
    { soul: 7 },
  ]) {
    const response = await fake.call("djl/bots/update", { botId: "idle", ...params });
    assert.ok(response.error?.message, JSON.stringify(params));
  }
  assert.equal(fake.backendCalls("bots.update").length, 0);
  const missing = await fake.call("djl/bots/update", { botId: "gone", name: "Scout" });
  assert.match(missing.error.message, /bot was not found/);
});

test("memory/write saves the bot's memory", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("djl/bots/memory/write", {
    botId: "idle",
    memory: "- Likes tea",
  });
  assert.equal(response.result.ok, true);
  assert.deepEqual(fake.backendCalls("bots.writeMemory"), [
    { botId: "idle", memory: "- Likes tea" },
  ]);
  const bad = await fake.call("djl/bots/memory/write", { botId: "idle", memory: null });
  assert.ok(bad.error.message);
  assert.equal(fake.backendCalls("bots.writeMemory").length, 1);
});

test("routines/create builds the web's routine into the bot's latest home chat", async () => {
  const asking = bot("idle", { permission: "ask" });
  // A newer chat in a worktree does not count: a routine continues a chat in the bot's home.
  const worktree = thread("idle-worktree", "project-idle", {
    updatedAt: "2026-12-01T11:30:00.000Z",
    worktreePath: "/worktrees/idle",
  });
  const fake = createBotsBackend({ bots: [asking], extraThreads: [worktree] });
  const response = await fake.call("djl/bots/routines/create", {
    botId: "idle",
    instruction:
      "  Check the news\n  and   send me the top three stories every morning, please, thanks  ",
    when: { kind: "daily", time: "09:30" },
    timezone: "Asia/Shanghai",
    confirmFullAccess: false,
  });
  // buildBotRoutineInput(bot, threadId, instruction, when, timezone, consent)
  assert.deepEqual(fake.backendCalls("automation.create"), [
    {
      projectId: "project-idle",
      sourceThreadId: null,
      name: "Check the news and send me the top three stories every…",
      prompt: "Check the news\n  and   send me the top three stories every morning, please, thanks",
      schedule: { type: "daily", timeOfDay: "09:30", timezone: "Asia/Shanghai" },
      enabled: true,
      modelSelection: MODEL,
      runtimeMode: "approval-required",
      interactionMode: "default",
      worktreeMode: "auto",
      mode: "heartbeat",
      targetThreadId: "idle-new",
      maxIterations: null,
      stopOnError: false,
      completionPolicy: { type: "none" },
      acknowledgedRisks: [],
    },
  ]);
  assert.deepEqual(response.result.routine, {
    id: "auto-new-1",
    name: "Check the news and send me the top three stories every…",
    prompt: "Check the news\n  and   send me the top three stories every morning, please, thanks",
    schedule: { type: "daily", timeOfDay: "09:30", timezone: "Asia/Shanghai" },
    enabled: true,
    nextRunAt: "2026-12-02T03:00:00.000Z",
  });
  assert.equal(fake.backendCalls("orchestration.dispatchCommand").length, 0);
});

test("routines/create keeps a name the phone sends (a routine idea's)", async () => {
  const asking = bot("idle", { permission: "ask" });
  const fake = createBotsBackend({ bots: [asking] });
  const response = await fake.call("djl/bots/routines/create", {
    botId: "idle",
    instruction: "Check my website's SEO (the address is in your memory; if it isn't, ask me).",
    name: "  Weekly SEO check ",
    when: { kind: "weekly", day: 1, time: "09:00" },
    timezone: "Asia/Shanghai",
    confirmFullAccess: false,
  });
  assert.equal(fake.backendCalls("automation.create")[0].name, "Weekly SEO check");
  assert.equal(response.result.routine.name, "Weekly SEO check");
});

test("routines/create turns every kind of when into the web's schedule", async () => {
  const fake = createBotsBackend({ bots: [bot("idle", { permission: "ask" })] });
  const cases = [
    [
      { kind: "weekdays", time: "08:00" },
      { type: "weekdays", timeOfDay: "08:00", timezone: "UTC" },
    ],
    [
      { kind: "weekly", day: 0, time: "18:15" },
      { type: "weekly", dayOfWeek: 0, timeOfDay: "18:15", timezone: "UTC" },
    ],
    [
      { kind: "every", hours: 6 },
      { type: "interval", everySeconds: 21600 },
    ],
    [
      { kind: "once", at: "2026-12-02T17:30:00.000Z" },
      { type: "once", runAt: "2026-12-02T17:30:00.000Z" },
    ],
  ];
  for (const [when, schedule] of cases) {
    const response = await fake.call("djl/bots/routines/create", {
      botId: "idle",
      instruction: "Ping",
      when,
      timezone: "UTC",
    });
    assert.deepEqual(response.result.routine.schedule, schedule, when.kind);
  }
});

// Runs [body] with this computer's clock in [zone].
async function inZone(zone, body) {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  try {
    await body();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

test("a once routine is a wall time on this computer's clock", async () => {
  await inZone("America/Toronto", async () => {
    const fake = createBotsBackend({ bots: [bot("idle", { permission: "ask" })] });
    const response = await fake.call("djl/bots/routines/create", {
      botId: "idle",
      instruction: "Ping",
      when: { kind: "once", date: "2026-12-02", time: "12:30" },
    });
    const [input] = fake.backendCalls("automation.create");
    assert.deepEqual(input.schedule, { type: "once", runAt: "2026-12-02T17:30:00.000Z" });
    // The phone shows the computer's wall time, not its own.
    assert.equal(response.result.routine.localRunAt, "2026-12-02T12:30");
    const read = await fake.call("djl/bots/get", { botId: "idle" });
    const [row] = read.result.routines;
    assert.equal(row.localRunAt, "2026-12-02T12:30");

    // Summer time: the same wall time is 4 hours behind UTC.
    await fake.call("djl/bots/routines/create", {
      botId: "idle",
      instruction: "Ping",
      when: { kind: "once", date: "2027-07-01", time: "09:00" },
    });
    assert.deepEqual(fake.backendCalls("automation.create")[1].schedule, {
      type: "once",
      runAt: "2027-07-01T13:00:00.000Z",
    });

    // Earlier today on the computer's clock is in the past (now is 07:00 there).
    for (const when of [
      { kind: "once", date: "2026-12-01", time: "06:59" },
      { kind: "once", date: "2026-13-01", time: "09:00" },
      { kind: "once", date: "2026-12-02", time: "9am" },
      { kind: "once", date: "tomorrow", time: "09:00" },
    ]) {
      const refused = await fake.call("djl/bots/routines/create", {
        botId: "idle",
        instruction: "Ping",
        when,
      });
      assert.ok(refused.error?.message, JSON.stringify(when));
    }
    assert.equal(fake.backendCalls("automation.create").length, 2);
  });
});

test("only once routines carry a local run time", async () => {
  const fake = createBotsBackend({ bots: [bot("idle", { permission: "ask" })] });
  const response = await fake.call("djl/bots/routines/create", {
    botId: "idle",
    instruction: "Ping",
    when: { kind: "daily", time: "09:00" },
  });
  assert.equal("localRunAt" in response.result.routine, false);
});

test("routines/create uses this computer's time zone when the phone sends none", async () => {
  const fake = createBotsBackend({ bots: [bot("idle", { permission: "ask" })] });
  await fake.call("djl/bots/routines/create", {
    botId: "idle",
    instruction: "Ping",
    when: { kind: "daily", time: "07:00" },
  });
  const [input] = fake.backendCalls("automation.create");
  assert.equal(input.schedule.timezone, Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test("routines/create refuses a bad routine", async () => {
  const fake = createBotsBackend({ bots: [bot("idle", { permission: "ask" })] });
  for (const params of [
    { instruction: "   ", when: { kind: "daily", time: "09:00" } },
    { instruction: "Ping", when: { kind: "daily", time: "9am" } },
    { instruction: "Ping", when: { kind: "daily", time: "24:00" } },
    { instruction: "Ping", when: { kind: "weekly", day: 7, time: "09:00" } },
    { instruction: "Ping", when: { kind: "every", hours: 0 } },
    { instruction: "Ping", when: { kind: "every", hours: 169 } },
    { instruction: "Ping", when: { kind: "every", hours: 1.5 } },
    { instruction: "Ping", when: { kind: "once", at: "soon" } },
    { instruction: "Ping", when: { kind: "once", at: "2026-12-01T11:00:00.000Z" } },
    { instruction: "Ping", when: { kind: "monthly" } },
    { instruction: "Ping" },
  ]) {
    const response = await fake.call("djl/bots/routines/create", { botId: "idle", ...params });
    assert.ok(response.error?.message, JSON.stringify(params));
  }
  assert.equal(fake.backendCalls("automation.create").length, 0);
});

test("a routine of a bot that acts on its own needs the full-access confirmation", async () => {
  const fake = createBotsBackend();
  const params = { botId: "idle", instruction: "Ping", when: { kind: "every", hours: 2 } };
  const refused = await fake.call("djl/bots/routines/create", params);
  assert.equal(refused.error.message, "confirm-full-access");
  assert.equal(fake.backendCalls("automation.create").length, 0);

  await fake.call("djl/bots/routines/create", { ...params, confirmFullAccess: true });
  const [input] = fake.backendCalls("automation.create");
  assert.equal(input.runtimeMode, "full-access");
  assert.deepEqual(input.acknowledgedRisks, ["full-access"]);
});

test("the first routine of a bot without chats makes it a chat", async () => {
  const fake = createBotsBackend({ bots: [bot("fresh", { permission: "ask" })] });
  const response = await fake.call("djl/bots/routines/create", {
    botId: "fresh",
    instruction: "Ping",
    when: { kind: "daily", time: "09:00" },
  });
  const [command] = fake.backendCalls("orchestration.dispatchCommand");
  assert.equal(command.type, "thread.create");
  assert.equal(command.projectId, "project-fresh");
  assert.equal(command.runtimeMode, "approval-required");
  assert.equal(command.envMode, "local");
  assert.equal(fake.backendCalls("automation.create")[0].targetThreadId, command.threadId);
  assert.equal(response.result.routine.id, "auto-new-1");
});

test("a bot has at most 20 routines, its tidy-up included", async () => {
  const automations = Array.from({ length: 19 }, (_, index) =>
    automation(`r${index}`, "project-idle"),
  );
  automations.push(automation("tidy", "project-idle", { prompt: TIDY_PROMPT }));
  const fake = createBotsBackend({ automations });
  const response = await fake.call("djl/bots/routines/create", {
    botId: "idle",
    instruction: "Ping",
    when: { kind: "daily", time: "09:00" },
    confirmFullAccess: true,
  });
  assert.match(response.error.message, /20 routines/);
  assert.equal(fake.backendCalls("automation.create").length, 0);
});

test("routine update, run now and delete only touch a bot's routines", async () => {
  const fake = createBotsBackend({
    automations: [automation("mine", "project-idle"), automation("theirs", "project-plain")],
  });
  const paused = await fake.call("djl/bots/routines/update", { routineId: "mine", enabled: false });
  assert.deepEqual(fake.backendCalls("automation.update"), [{ id: "mine", enabled: false }]);
  assert.equal(paused.result.routine.enabled, false);
  assert.equal(paused.result.routine.id, "mine");
  const ran = await fake.call("djl/bots/routines/runNow", { routineId: "mine" });
  assert.equal(ran.result.ok, true);
  assert.deepEqual(fake.backendCalls("automation.runNow"), [{ automationId: "mine" }]);
  const deleted = await fake.call("djl/bots/routines/delete", { routineId: "mine" });
  assert.equal(deleted.result.ok, true);
  assert.deepEqual(fake.backendCalls("automation.delete"), [{ id: "mine" }]);

  for (const method of [
    "djl/bots/routines/update",
    "djl/bots/routines/runNow",
    "djl/bots/routines/delete",
  ]) {
    for (const routineId of ["theirs", "gone"]) {
      const response = await fake.call(method, { routineId, enabled: true });
      assert.match(response.error.message, /routine was not found/, `${method} ${routineId}`);
    }
  }
  const bad = await fake.call("djl/bots/routines/update", { routineId: "mine", enabled: "no" });
  assert.ok(bad.error.message);
  assert.equal(fake.backendCalls("automation.update").length, 1);
  assert.equal(fake.backendCalls("automation.runNow").length, 1);
  assert.equal(fake.backendCalls("automation.delete").length, 1);
});

test("tidy turns the nightly memory tidy-up on and off", async () => {
  const fake = createBotsBackend();
  const refused = await fake.call("djl/bots/tidy", {
    botId: "idle",
    enabled: true,
    timezone: "UTC",
  });
  assert.equal(refused.error.message, "confirm-full-access");

  const on = await fake.call("djl/bots/tidy", {
    botId: "idle",
    enabled: true,
    timezone: "Europe/Paris",
    confirmFullAccess: true,
  });
  assert.equal(on.result.tidy, true);
  // tidyRoutineInput(bot, threadId, timezone, consent)
  assert.deepEqual(fake.backendCalls("automation.create"), [
    {
      projectId: "project-idle",
      sourceThreadId: null,
      name: "Tidy memory",
      prompt: TIDY_PROMPT,
      schedule: { type: "daily", timeOfDay: "03:00", timezone: "Europe/Paris" },
      enabled: true,
      modelSelection: MODEL,
      runtimeMode: "full-access",
      interactionMode: "default",
      worktreeMode: "auto",
      mode: "heartbeat",
      targetThreadId: "idle-new",
      maxIterations: null,
      stopOnError: false,
      completionPolicy: { type: "none" },
      acknowledgedRisks: ["full-access"],
    },
  ]);
  const read = await fake.call("djl/bots/get", { botId: "idle" });
  assert.equal(read.result.tidy, true);
  assert.deepEqual(read.result.routines, []);

  // On again does not make a second one.
  await fake.call("djl/bots/tidy", { botId: "idle", enabled: true, confirmFullAccess: true });
  assert.equal(fake.backendCalls("automation.create").length, 1);

  const off = await fake.call("djl/bots/tidy", { botId: "idle", enabled: false });
  assert.equal(off.result.tidy, false);
  assert.deepEqual(fake.backendCalls("automation.delete"), [{ id: "auto-new-1" }]);
  assert.equal((await fake.call("djl/bots/get", { botId: "idle" })).result.tidy, false);

  const bad = await fake.call("djl/bots/tidy", { botId: "idle", enabled: "yes" });
  assert.ok(bad.error.message);
});

test("tidy resumes a paused tidy-up instead of making another", async () => {
  const fake = createBotsBackend({
    automations: [automation("tidy", "project-idle", { prompt: TIDY_PROMPT, enabled: false })],
  });
  const on = await fake.call("djl/bots/tidy", { botId: "idle", enabled: true });
  assert.equal(on.result.tidy, true);
  assert.deepEqual(fake.backendCalls("automation.update"), [{ id: "tidy", enabled: true }]);
  assert.equal(fake.backendCalls("automation.create").length, 0);
});

function approval(id, overrides = {}) {
  return {
    id,
    botId: "idle",
    threadId: "idle-new",
    kind: "email",
    title: `Draft ${id}`,
    body: "Hi Dana,\n\nThe refund is on its way.",
    recipient: "dana@example.com",
    status: "pending",
    createdAt: "2026-12-01T11:00:00.000Z",
    resolvedAt: null,
    finalBody: null,
    ...overrides,
  };
}

test("approvals/list gives each draft with its bot's look", async () => {
  const fake = createBotsBackend({
    approvals: [
      approval("a1"),
      approval("a2", { botId: "gone", status: "skipped", resolvedAt: "2026-12-01T11:30:00.000Z" }),
    ],
  });
  const response = await fake.call("djl/bots/approvals/list", {});
  assert.deepEqual(response.result.approvals[0], {
    ...approval("a1"),
    botName: "Bot idle",
    emoji: "🤖",
    color: "#112233",
    mascot: null,
  });
  // A bot deleted since still shows its draft, without a look.
  assert.deepEqual(response.result.approvals[1], {
    ...approval("a2", { botId: "gone", status: "skipped", resolvedAt: "2026-12-01T11:30:00.000Z" }),
    botName: null,
    emoji: null,
    color: null,
    mascot: null,
  });
});

test("approvals/resolve approves with the edited text or skips, once", async () => {
  const fake = createBotsBackend({ approvals: [approval("a1"), approval("a2")] });
  const approved = await fake.call("djl/bots/approvals/resolve", {
    id: "a1",
    action: "approve",
    body: "  Hi Dana, it went out today.  ",
  });
  assert.equal(approved.result.approval.status, "approved");
  assert.equal(approved.result.approval.finalBody, "Hi Dana, it went out today.");
  // The answer carries a mutation receipt, like the other phone changes.
  assert.equal(approved.result.djlMutation.status, "confirmed");
  const skipped = await fake.call("djl/bots/approvals/resolve", { id: "a2", action: "skip" });
  assert.equal(skipped.result.approval.status, "skipped");
  assert.deepEqual(fake.backendCalls("bots.approvals.resolve"), [
    { id: "a1", action: "approve", body: "Hi Dana, it went out today." },
    { id: "a2", action: "skip" },
  ]);
  const again = await fake.call("djl/bots/approvals/resolve", { id: "a1", action: "approve" });
  assert.match(again.error.message, /already approved/);
});

test("approvals/resolve refuses bad input before it reaches the computer", async () => {
  const fake = createBotsBackend({ approvals: [approval("a1")] });
  for (const params of [
    { action: "approve" },
    { id: "a1", action: "send" },
    { id: "a1", action: "approve", body: "   " },
    { id: "a1", action: "approve", body: 42 },
    { id: "a1", action: "approve", body: "x".repeat(8001) },
  ]) {
    const response = await fake.call("djl/bots/approvals/resolve", params);
    assert.ok(response.error, JSON.stringify(params).slice(0, 60));
  }
  assert.equal(fake.backendCalls("bots.approvals.resolve").length, 0);
});

test("profile/get and profile/set read and save the business profile", async () => {
  const fake = createBotsBackend({ profile: { site: "https://mugs.example" } });
  const read = await fake.call("djl/bots/profile/get", {});
  assert.deepEqual(read.result.profile, { site: "https://mugs.example" });
  const saved = await fake.call("djl/bots/profile/set", {
    site: " https://mugs.example ",
    customers: "Cafés\nBakeries",
    tone: "  ",
    other: "ignored",
  });
  assert.deepEqual(saved.result.profile, {
    site: "https://mugs.example",
    customers: "Cafés\nBakeries",
  });
  // Only the profile's fields reach the computer, trimmed.
  assert.deepEqual(fake.backendCalls("bots.profile.set"), [
    {
      site: "https://mugs.example",
      business: "",
      products: "",
      customers: "Cafés\nBakeries",
      competitors: "",
      tone: "",
      notes: "",
    },
  ]);
  // Saving carries a mutation receipt, like the other phone changes.
  assert.equal(saved.result.djlMutation.status, "confirmed");
});

test("profile/set refuses bad fields before they reach the computer", async () => {
  const fake = createBotsBackend();
  for (const params of [
    { site: 42 },
    { site: "a\nb" },
    { site: "x".repeat(201) },
    { business: "x".repeat(1001) },
    { notes: "x".repeat(2001) },
  ]) {
    const response = await fake.call("djl/bots/profile/set", params);
    assert.ok(response.error, JSON.stringify(params).slice(0, 60));
  }
  assert.equal(fake.backendCalls("bots.profile.set").length, 0);
});

test("a bot's row says which template it was made from", async () => {
  const fake = createBotsBackend({ bots: [bot("seo", { presetId: "seo" })] });
  const response = await fake.call("djl/bots/list", {});
  assert.equal(response.result.bots[0].presetId, "seo");
});

test("templates lists each template's look, routines and plugins with their state", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("djl/bots/templates", {});
  assert.deepEqual(response.result.templates[0], {
    id: "seo",
    emoji: "📈",
    mascot: "owl",
    color: "#0EA5E9",
    // Only plugins this computer's catalog has, named as it names them.
    plugins: [
      { id: "semrush", name: "Semrush", connected: false },
      { id: "wordpress", name: "WordPress", connected: true },
      { id: "zapier", name: "Zapier", connected: false },
    ],
    routines: [
      { id: "weeklyAudit", when: { kind: "weekly", day: 1, time: "09:00" } },
      { id: "weeklyBriefs", when: { kind: "weekly", day: 5, time: "10:00" } },
    ],
  });
  assert.deepEqual(response.result.templates[1].plugins, []);
});

test("templates still load when the plugin catalog can't be read", async () => {
  const fake = createBotsBackend({ pluginsFail: true });
  const response = await fake.call("djl/bots/templates", {});
  assert.equal(response.result.templates.length, 2);
  assert.deepEqual(response.result.templates[0].plugins, []);
});

test("create makes a template's bot on the phone's default AI, with the routines kept", async () => {
  const fake = createBotsBackend();
  const response = await fake.call("djl/bots/create", {
    presetId: "seo",
    language: "zh-Hant",
    name: "  SEO 教練 ",
    description: "讓更多人搜到你。",
    starters: ["檢查我的首頁", ""],
    routines: [{ id: "weeklyAudit", name: "每週 SEO 檢查" }],
    confirmFullAccess: true,
  });
  assert.deepEqual(fake.backendCalls("bots.createFromPreset"), [
    {
      presetId: "seo",
      language: "zh-Hant",
      name: "SEO 教練",
      description: "讓更多人搜到你。",
      starters: ["檢查我的首頁"],
      // The model a new chat from the phone starts on: the first in this computer's catalog.
      modelSelection: { provider: "codex", model: "gpt-5.5" },
      routines: [{ id: "weeklyAudit", name: "每週 SEO 檢查" }],
      confirmFullAccess: true,
    },
  ]);
  assert.equal(response.result.bot.presetId, "seo");
  assert.equal(response.result.bot.name, "SEO 教練");
  assert.deepEqual(response.result.routines, [{ id: "weeklyAudit", ok: true }]);
  assert.equal(response.result.djlMutation.status, "confirmed");
});

test("create asks for the full-access consent before routines, and not without them", async () => {
  const fake = createBotsBackend();
  const refused = await fake.call("djl/bots/create", {
    presetId: "seo",
    language: "en",
    name: "SEO coach",
    routines: [{ id: "weeklyAudit" }],
  });
  assert.equal(refused.error.message, "confirm-full-access");
  assert.equal(fake.backendCalls("bots.createFromPreset").length, 0);

  const plain = await fake.call("djl/bots/create", {
    presetId: "writer",
    language: "en",
    name: "Writer",
    routines: [],
  });
  assert.equal(plain.result.bot.presetId, "writer");
  assert.equal(fake.backendCalls("bots.createFromPreset")[0].confirmFullAccess, false);
});

test("create refuses what the computer would not make, before asking it", async () => {
  const fake = createBotsBackend();
  for (const params of [
    { presetId: "nope", name: "X", routines: [] },
    { presetId: "seo", name: "X", routines: [{ id: "nope" }], confirmFullAccess: true },
    { presetId: "seo", name: "", routines: [] },
    { presetId: "seo", name: "two\nlines", routines: [] },
    { presetId: "seo", name: "X", description: "x".repeat(201), routines: [] },
    { presetId: "seo", name: "X", routines: "weeklyAudit" },
  ]) {
    const response = await fake.call("djl/bots/create", { language: "en", ...params });
    assert.ok(response.error, JSON.stringify(params));
  }
  assert.equal(fake.backendCalls("bots.createFromPreset").length, 0);
});

test("openPlugin brings a catalog plugin's page forward on the computer", async () => {
  const opened = [];
  const fake = createBotsBackend({ openScreen: (request) => opened.push(request) });
  const response = await fake.call("djl/bots/openPlugin", { pluginId: "semrush" });
  assert.deepEqual(response.result, { opened: true });
  assert.deepEqual(opened, [{ screen: "plugin", pluginId: "semrush" }]);

  for (const pluginId of ["gone", "../settings", "", 42]) {
    const refused = await fake.call("djl/bots/openPlugin", { pluginId });
    assert.ok(refused.error, String(pluginId));
  }
  assert.equal(opened.length, 1);

  // A gateway with no desktop to show it says so.
  const bare = createBotsBackend();
  assert.deepEqual((await bare.call("djl/bots/openPlugin", { pluginId: "semrush" })).result, {
    opened: false,
  });
});
