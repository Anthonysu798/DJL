const test = require("node:test");
const assert = require("node:assert/strict");

const {
  appServerThreadWithHistory,
  appServerTurns,
  createElectronAppServerTransport: createTransport,
  extractInputText,
  listThreads,
} = require("../src/electron-app-server-adapter");

// Shared discovery fixture for transport tests; catalog behavior has dedicated tests.
function createElectronAppServerTransport(options) {
  const backend = options.backend;
  return createTransport({
    ...options,
    backend: {
      ...backend,
      request(tag, payload) {
        if (tag === "server.getConfig")
          return Promise.resolve({
            providers: ["opencode", "codex"].map((provider) => ({
              provider,
              available: true,
              authStatus: "authenticated",
            })),
          });
        if (tag === "provider.listModels")
          return Promise.resolve({
            models: [
              {
                slug: payload.provider === "codex" ? "gpt-6-astra" : "deepseek/deepseek-chat",
                name: "Test model",
                supportedReasoningEfforts: ["low", "medium", "high"].map((value) => ({ value })),
              },
            ],
          });
        return backend.request(tag, payload);
      },
    },
  });
}

const PROJECT_WORKSPACE_ROOT = "/Users/tester/Documents/DJL";

const snapshot = {
  projects: [{ id: "project-djl", workspaceRoot: PROJECT_WORKSPACE_ROOT }],
  threads: [
    {
      id: "electron-thread",
      projectId: "project-djl",
      title: "Electron-owned chat",
      createdAt: "2026-07-19T12:00:00.000Z",
      updatedAt: "2026-07-19T12:01:00.000Z",
      modelSelection: {
        provider: "opencode",
        model: "deepseek/deepseek-chat",
        options: { variant: "high" },
      },
      runtimeMode: "approval-required",
      messages: [
        {
          id: "user-1",
          role: "user",
          text: "Hello from Electron",
          turnId: "turn-1",
          createdAt: "2026-07-19T12:00:00.000Z",
        },
        {
          id: "assistant-1",
          role: "assistant",
          text: "Hello from DJL",
          turnId: "turn-1",
          createdAt: "2026-07-19T12:00:02.000Z",
          streaming: false,
        },
      ],
      activities: [],
      session: null,
      latestTurn: { turnId: "turn-1", state: "completed" },
      archivedAt: null,
      deletedAt: null,
    },
    {
      id: "archived-thread",
      projectId: "project-djl",
      title: "Archived",
      messages: [],
      activities: [],
      archivedAt: "2026-07-19T12:00:00.000Z",
      deletedAt: null,
    },
  ],
};

test("Electron adapter exposes only Electron's active chats with their own workspace metadata", () => {
  const result = listThreads(snapshot);

  assert.deepEqual(
    result.data.map((thread) => thread.id),
    ["electron-thread"],
  );
  assert.equal(result.data[0].cwd, PROJECT_WORKSPACE_ROOT);
  assert.equal(result.data[0].modelProvider, "opencode");
  assert.equal(result.data[0].model, "deepseek/deepseek-chat");
  assert.equal(result.data[0].runtimeMode, "approval-required");
});

test("Electron adapter lists every provider a chat has used, current provider last", () => {
  const handoff = (id, from, to) => ({
    id,
    kind: "provider.handoff",
    createdAt: "2026-07-19T12:00:00.000Z",
    payload: { from: { provider: from, model: "m" }, to: { provider: to, model: "m" } },
  });
  const thread = {
    ...snapshot.threads[0],
    modelSelection: { provider: "gemini", model: "gemini-pro" },
    activities: [
      handoff("h1", "codex", "claudeAgent"),
      { id: "other", kind: "tool.started", payload: {} },
      handoff("h2", "claudeAgent", "codex"),
      handoff("h3", "codex", "gemini"),
    ],
  };
  const [listed] = listThreads({ ...snapshot, threads: [thread] }).data;
  assert.deepEqual(listed.modelProviders, ["claudeAgent", "codex", "gemini"]);

  const plain = listThreads(snapshot).data[0];
  assert.deepEqual(plain.modelProviders, ["opencode"]);
});

test("Electron adapter falls back to the in-place handoff source and caps the providers at six", () => {
  const inPlace = {
    ...snapshot.threads[0],
    modelSelection: { provider: "codex", model: "gpt" },
    handoff: { mode: "in-place", sourceProvider: "claudeAgent" },
    activities: [],
  };
  assert.deepEqual(listThreads({ ...snapshot, threads: [inPlace] }).data[0].modelProviders, [
    "claudeAgent",
    "codex",
  ]);

  const providers = ["codex", "claudeAgent", "gemini", "cursor", "grok", "kimi", "qwen", "pi"];
  const many = {
    ...snapshot.threads[0],
    modelSelection: { provider: "pi", model: "pi" },
    activities: providers.slice(1).map((to, index) => ({
      id: `h${index}`,
      kind: "provider.handoff",
      payload: { from: { provider: providers[index] }, to: { provider: to } },
    })),
  };
  assert.deepEqual(
    listThreads({ ...snapshot, threads: [many] }).data[0].modelProviders,
    providers.slice(-6),
  );
});

test("Electron adapter keeps Multi agents group chats off the phone list", () => {
  const groupThread = {
    ...snapshot.threads[0],
    id: "group-thread",
    modelSelection: { provider: "group", model: "group" },
  };
  const result = listThreads({ ...snapshot, threads: [...snapshot.threads, groupThread] });

  assert.deepEqual(
    result.data.map((thread) => thread.id),
    ["electron-thread"],
  );
});

test("Electron adapter sends one current row per Electron thread identity", () => {
  const duplicateSnapshot = {
    ...snapshot,
    threads: [
      {
        ...snapshot.threads[0],
        updatedAt: "2026-07-19T12:00:30.000Z",
        messages: [snapshot.threads[0].messages[0]],
      },
      snapshot.threads[0],
    ],
  };

  const result = listThreads(duplicateSnapshot);

  assert.deepEqual(
    result.data.map((thread) => thread.id),
    ["electron-thread"],
  );
  assert.equal(result.data[0].preview, "Hello from DJL");
});

test("Electron adapter materializes orchestration messages as iOS-compatible turn history", () => {
  const thread = snapshot.threads[0];
  const result = appServerThreadWithHistory(thread, snapshot);

  assert.equal(result.turns.length, 1);
  assert.deepEqual(
    result.turns[0].items.map((item) => item.type),
    ["userMessage", "agentMessage"],
  );
  assert.equal(result.turns[0].items[1].content[0].text, "Hello from DJL");
  assert.deepEqual(appServerTurns(thread), result.turns);
});

test("Electron adapter extracts only visible input text", () => {
  assert.equal(extractInputText([{ type: "text", text: "Run pwd" }]), "Run pwd");
  assert.equal(extractInputText([{ type: "image" }]), "");
});

test("reopened Electron history keeps completed reasoning before its assistant answer", () => {
  const detail = "Public calculation summary 🌙\nChecked remainders.";
  const thread = {
    ...snapshot.threads[0],
    activities: [
      {
        id: "canonical-reasoning",
        turnId: "turn-1",
        tone: "tool",
        kind: "task.progress",
        summary: "Reasoning trace",
        createdAt: "2026-07-19T12:00:01.000Z",
        payload: { status: "completed", detail, data: { toolCallId: "reasoning-1" } },
      },
    ],
  };
  const turns = appServerTurns(thread);
  assert.deepEqual(
    turns[0].items.map((item) => item.type),
    ["userMessage", "reasoning", "agentMessage"],
  );
  assert.deepEqual(turns[0].items[1], {
    id: "reasoning-1",
    type: "reasoning",
    summary: [detail],
    content: [],
    createdAt: "2026-07-19T12:00:01.000Z",
  });
});

test("interrupted reasoning-only turns keep their summary without inventing an assistant", () => {
  const thread = {
    ...snapshot.threads[0],
    messages: [],
    latestTurn: { turnId: "turn-1", state: "interrupted" },
    activities: [
      {
        id: "canonical-reasoning",
        turnId: "turn-1",
        tone: "tool",
        kind: "task.progress",
        summary: "Reasoning trace",
        createdAt: "2026-07-19T12:00:01.000Z",
        payload: {
          status: "completed",
          detail: "Public partial summary",
          data: { toolCallId: "reasoning-1" },
        },
      },
    ],
  };
  const turns = appServerTurns(thread);
  assert.equal(turns[0].status, "interrupted");
  assert.deepEqual(
    turns[0].items.map((item) => item.type),
    ["reasoning"],
  );
  assert.deepEqual(turns[0].items[0].summary, ["Public partial summary"]);
});

function toolHistoryActivity(id, kind, itemType, data, second, turnId = "turn-1") {
  return {
    id,
    turnId,
    tone: "tool",
    kind,
    createdAt: `2026-07-19T12:00:01.${second}00Z`,
    payload: { itemType, status: kind === "tool.started" ? "inProgress" : "completed", data },
  };
}

test("reopened command history merges its lifecycle into one ordered card", () => {
  const activities = [
    toolHistoryActivity(
      "start",
      "tool.started",
      "command_execution",
      { toolCallId: "cmd", command: "printf QA" },
      0,
    ),
    toolHistoryActivity(
      "done",
      "tool.completed",
      "command_execution",
      { toolCallId: "cmd", output: "QA", exitCode: 0 },
      1,
    ),
  ];
  const turns = appServerTurns({ ...snapshot.threads[0], activities });
  assert.deepEqual(
    turns[0].items.map((item) => item.type),
    ["userMessage", "commandExecution", "agentMessage"],
  );
  assert.deepEqual(turns[0].items[1], {
    id: "cmd",
    type: "commandExecution",
    status: "completed",
    command: "printf QA",
    aggregatedOutput: "QA",
    exitCode: 0,
    createdAt: activities[0].createdAt,
  });
});

test("reopened history retains patch and generic tool results", () => {
  const activities = [
    toolHistoryActivity(
      "patch",
      "tool.completed",
      "file_change",
      { toolCallId: "edit", path: "a.txt", unifiedDiff: "@@ -1 +1 @@\n-a\n+b" },
      0,
    ),
    {
      ...toolHistoryActivity(
        "dynamic",
        "tool.completed",
        "dynamic_tool_call",
        { toolCallId: "lookup" },
        1,
      ),
      payload: {
        itemType: "dynamic_tool_call",
        title: "Read QA resource",
        detail: "Public result",
        status: "completed",
        data: { toolCallId: "lookup" },
      },
    },
  ];
  const items = appServerTurns({ ...snapshot.threads[0], activities })[0].items;
  assert.deepEqual(
    items.map((item) => item.type),
    ["userMessage", "fileChange", "toolCall", "agentMessage"],
  );
  assert.deepEqual(items[1].changes, [
    { path: "a.txt", kind: "update", diff: "@@ -1 +1 @@\n-a\n+b" },
  ]);
  assert.equal(items[2].name, "Read QA resource");
  assert.equal(items[2].output, "Public result");
});

test("interrupted tool-only turns retain their last known lifecycle state", () => {
  const activities = [
    toolHistoryActivity(
      "start",
      "tool.started",
      "command_execution",
      { toolCallId: "cmd", command: "read-only QA" },
      0,
    ),
  ];
  const turns = appServerTurns({
    ...snapshot.threads[0],
    messages: [],
    activities,
    latestTurn: { turnId: "turn-1", state: "interrupted" },
  });
  assert.equal(turns[0].status, "interrupted");
  assert.equal(turns[0].items.length, 1);
  assert.equal(turns[0].items[0].status, "inProgress");
  assert.equal(turns[0].items[0].command, "read-only QA");
});

test("history tool identity is scoped to its turn and ignores unrelated activities", () => {
  const first = toolHistoryActivity(
    "one",
    "tool.completed",
    "command_execution",
    { toolCallId: "reused", command: "first", output: "one" },
    0,
  );
  const second = toolHistoryActivity(
    "two",
    "tool.completed",
    "command_execution",
    { toolCallId: "reused", command: "second", output: "two" },
    1,
    "turn-2",
  );
  const activities = [
    first,
    second,
    { ...first, id: "unowned", turnId: null },
    { ...first, id: "info", tone: "info" },
    { ...first, id: "unrelated", kind: "task.progress" },
  ];
  const turns = appServerTurns({
    ...snapshot.threads[0],
    messages: [],
    activities,
    latestTurn: null,
  });
  assert.deepEqual(
    turns.map((turn) => [turn.id, turn.items.map((item) => item.command)]),
    [
      ["turn-1", ["first"]],
      ["turn-2", ["second"]],
    ],
  );
});

for (const status of ["completed", "failed"]) {
  test(`native MCP ${status} history keeps one card with its structured result`, () => {
    const data = {
      id: "native-mcp-1",
      type: "mcpToolCall",
      server: "qa",
      tool: "inspect",
      arguments: { fixture: "public" },
    };
    const result = { content: [{ type: "text", text: "Public QA result" }] };
    const error = { message: "Public QA failure" };
    const started = toolHistoryActivity("start", "tool.started", "mcp_tool_call", data, 0);
    const done = toolHistoryActivity(
      "done",
      "tool.completed",
      "mcp_tool_call",
      {
        ...data,
        result: status === "completed" ? result : null,
        error: status === "failed" ? error : null,
        durationMs: 12,
        privateBoundary: "omit-me",
      },
      1,
    );
    done.payload.status = status;
    const items = appServerTurns({ ...snapshot.threads[0], activities: [started, done] })[0].items;
    assert.deepEqual(
      items.map((item) => item.type),
      ["userMessage", "mcpToolCall", "agentMessage"],
    );
    assert.deepEqual(items[1], {
      id: "native-mcp-1",
      type: "mcpToolCall",
      status,
      server: "qa",
      tool: "inspect",
      arguments: { fixture: "public" },
      durationMs: 12,
      ...(status === "completed" ? { result } : { error }),
      createdAt: started.createdAt,
    });
  });
}

test("failed initialization retains its real turn and provider error beside an unlinked user message", () => {
  const turns = appServerTurns({
    messages: [
      {
        id: "pending-message",
        role: "user",
        turnId: null,
        text: "Public QA request",
        createdAt: "2026-11-17T10:00:00.000Z",
      },
    ],
    latestTurn: { turnId: "failed-turn", state: "error", requestedAt: "2026-11-17T10:00:00.000Z" },
    session: {
      activeTurnId: null,
      lastError: "This chat uses openai, but your current provider is custom.",
    },
    activities: [],
  });
  assert.equal(
    turns.filter((turn) => turn.items.some((item) => item.type === "userMessage")).length,
    1,
  );
  assert.deepEqual(
    turns.find((turn) => turn.id === "failed-turn"),
    {
      id: "failed-turn",
      status: "failed",
      createdAt: "2026-11-17T10:00:00.000Z",
      items: [],
      error: { message: "This chat uses openai, but your current provider is custom." },
    },
  );
});

test("terminal activities preserve old failures when the latest turn succeeds", () => {
  const turns = appServerTurns({
    messages: [
      {
        id: "old",
        role: "assistant",
        turnId: "failed-turn",
        text: "Partial",
        createdAt: "2026-11-17T10:00:00.000Z",
      },
      {
        id: "new",
        role: "assistant",
        turnId: "finished-turn",
        text: "Complete",
        createdAt: "2026-11-17T10:01:00.000Z",
      },
    ],
    latestTurn: { turnId: "finished-turn", state: "completed" },
    session: { activeTurnId: null, lastError: null },
    activities: [
      {
        kind: "turn.completed",
        turnId: "failed-turn",
        payload: { state: "failed", errorMessage: "Provider failed" },
      },
    ],
  });
  assert.equal(turns[0].status, "failed");
  assert.deepEqual(turns[0].error, { message: "Provider failed" });
  assert.equal(turns[1].status, "completed");
  assert.equal(turns[1].error, undefined);
});

test("Electron adapter sends mutation commands as the direct Electron RPC payload", async () => {
  const requests = [];
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      return snapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });

  transport.send(
    JSON.stringify({
      id: "ios-turn-start",
      method: "turn/start",
      params: {
        threadId: "electron-thread",
        input: [{ type: "text", text: "Reply from iOS" }],
        model: "deepseek/deepseek-chat",
        effort: "medium",
      },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const dispatched = requests.find((request) => request.tag === "orchestration.dispatchCommand");
  assert.equal(dispatched.payload.type, "thread.turn.start");
  assert.equal(dispatched.payload.message.text, "Reply from iOS");
  assert.equal(dispatched.payload.command, undefined);
});

test("Electron adapter reports a committed phone mutation for desktop shell reconciliation", async () => {
  const committed = [];
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag) => (tag === "orchestration.dispatchCommand" ? { sequence: 42 } : snapshot),
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
    onMutationCommitted: (mutation) => committed.push(mutation),
  });

  transport.send(
    JSON.stringify({
      id: "ios-archive-for-desktop-refresh",
      method: "thread/archive",
      params: { threadId: "electron-thread" },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(committed, [
    {
      method: "thread/archive",
      sequence: 42,
    },
  ]);
  transport.shutdown();
});

test("Electron adapter reuses command and message identities for duplicate mobile RPC delivery", async () => {
  const requests = [];
  const activeSnapshot = structuredClone(snapshot);
  activeSnapshot.threads[0].session = { activeTurnId: "turn-duplicate" };
  activeSnapshot.threads[0].latestTurn = { turnId: "turn-duplicate", state: "running" };
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      return activeSnapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  const request = JSON.stringify({
    id: "ios-duplicate-turn-start",
    method: "turn/start",
    params: {
      threadId: "electron-thread",
      input: [{ type: "text", text: "Deliver once" }],
    },
  });

  transport.send(request);
  transport.send(request);
  await new Promise((resolve) => setTimeout(resolve, 0));

  const dispatched = requests
    .filter((entry) => entry.tag === "orchestration.dispatchCommand")
    .map((entry) => entry.payload);
  assert.equal(dispatched.length, 2);
  assert.equal(dispatched[0].commandId, dispatched[1].commandId);
  assert.equal(dispatched[0].message.messageId, dispatched[1].message.messageId);
  const receipts = outbound
    .filter((message) => message.id === "ios-duplicate-turn-start")
    .map((message) => message.result?.djlMutation);
  assert.equal(receipts.length, 2);
  assert.equal(receipts[0].id, receipts[1].id);
  assert.equal(receipts[0].status, "confirmed");
  transport.shutdown();
});

test("thread/resume reports the access mode the next turn will use, so Approve for me works", async () => {
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async () => snapshot,
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  const resume = (id, params) =>
    transport.send(
      JSON.stringify({
        id,
        method: "thread/resume",
        params: { threadId: "electron-thread", ...params },
      }),
    );

  // The phone's "Approve for me" settings.
  resume("resume-auto", {
    approvalPolicy: "on-request",
    approvalsReviewer: "auto_review",
    sandboxPolicy: { type: "workspaceWrite", networkAccess: true },
  });
  resume("resume-full", { approvalPolicy: "never", sandboxPolicy: { type: "dangerFullAccess" } });
  transport.send(
    JSON.stringify({
      id: "read-plain",
      method: "thread/read",
      params: { threadId: "electron-thread" },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const result = (id) => outbound.find((message) => message.id === id)?.result;
  assert.equal(result("resume-auto").runtimeMode, "auto-approval");
  assert.equal(result("resume-auto").thread.id, "electron-thread");
  assert.equal(result("resume-full").runtimeMode, "full-access");
  assert.equal(result("read-plain").runtimeMode, undefined);
  transport.shutdown();
});

test("Electron adapter reports a failed mobile mutation with its stable identity", async () => {
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag) => {
      if (tag === "orchestration.dispatchCommand") throw new Error("backend rejected mutation");
      return snapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-failed-archive",
      method: "thread/archive",
      params: { threadId: "electron-thread" },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const failure = outbound.find((message) => message.id === "ios-failed-archive");
  assert.equal(failure.error.message, "backend rejected mutation");
  assert.equal(failure.error.data.djlMutation.status, "failed");
  assert.match(failure.error.data.djlMutation.id, /^djl-remote-mutation-/);
  transport.shutdown();
});

test("Electron adapter maps every iOS access mode onto the Electron turn runtime", async () => {
  const cases = [
    {
      name: "ask for approval",
      params: {
        approvalPolicy: "on-request",
        approvalsReviewer: "user",
        sandboxPolicy: { type: "workspaceWrite", networkAccess: true },
      },
      expected: "approval-required",
    },
    {
      name: "approve for me",
      params: {
        approvalPolicy: "onRequest",
        approvalsReviewer: "auto_review",
        sandbox: "workspace-write",
      },
      expected: "auto-approval",
    },
    {
      name: "full access",
      params: {
        approvalPolicy: "never",
        sandboxPolicy: { type: "dangerFullAccess" },
      },
      expected: "full-access",
    },
    {
      name: "full access from legacy approval policy only",
      params: {
        approval_policy: "never",
      },
      expected: "full-access",
    },
  ];

  for (const testCase of cases) {
    const requests = [];
    let currentSnapshot = structuredClone(snapshot);
    const backend = {
      onStarted() {},
      onError() {},
      onClose() {},
      request: async (tag, payload) => {
        requests.push({ tag, payload });
        if (tag === "orchestration.dispatchCommand") {
          currentSnapshot.threads[0].runtimeMode = payload.runtimeMode;
          currentSnapshot.threads[0].session = { activeTurnId: `turn-${payload.runtimeMode}` };
        }
        return currentSnapshot;
      },
      subscribe: () => () => {},
      shutdown() {},
    };
    const transport = createElectronAppServerTransport({
      endpoint: "ws://electron.test/ws",
      backend,
    });
    const outbound = [];
    transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

    transport.send(
      JSON.stringify({
        id: `ios-${testCase.expected}`,
        method: "turn/start",
        params: {
          threadId: "electron-thread",
          input: [{ type: "text", text: testCase.name }],
          ...testCase.params,
        },
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const dispatched = requests.find((request) => request.tag === "orchestration.dispatchCommand");
    assert.equal(dispatched.payload.runtimeMode, testCase.expected, testCase.name);
    assert.equal(
      outbound.find((message) => message.id === `ios-${testCase.expected}`)?.result?.runtimeMode,
      testCase.expected,
      `${testCase.name} response`,
    );
    transport.shutdown();
  }
});

test("Electron adapter creates a new chat with the iOS default access mode", async () => {
  const requests = [];
  let currentSnapshot = structuredClone(snapshot);
  let idCounter = 0;
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      if (tag === "orchestration.dispatchCommand" && payload.type === "thread.create") {
        currentSnapshot.threads.push({
          id: payload.threadId,
          projectId: payload.projectId,
          title: payload.title,
          modelSelection: payload.modelSelection,
          runtimeMode: payload.runtimeMode,
          createdAt: payload.createdAt,
          updatedAt: payload.createdAt,
          messages: [],
          activities: [],
          session: null,
          latestTurn: null,
          archivedAt: null,
          deletedAt: null,
        });
      }
      return currentSnapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
    makeId: () => `id-${++idCounter}`,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-thread-start",
      method: "thread/start",
      params: {
        cwd: PROJECT_WORKSPACE_ROOT,
        approvalPolicy: "on-request",
        approvalsReviewer: "auto_review",
        sandbox: "workspace-write",
      },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const dispatched = requests.find(
    (request) =>
      request.tag === "orchestration.dispatchCommand" && request.payload.type === "thread.create",
  );
  assert.equal(dispatched.payload.runtimeMode, "auto-approval");
  const response = outbound.find((message) => message.id === "ios-thread-start");
  assert.equal(response.result.runtimeMode, "auto-approval");
  assert.equal(response.result.thread.runtimeMode, "auto-approval");
  transport.shutdown();
});

test("Electron adapter preserves the thread mode when turn access fields are omitted", async () => {
  const requests = [];
  const fullAccessSnapshot = structuredClone(snapshot);
  fullAccessSnapshot.threads[0].runtimeMode = "full-access";
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      return fullAccessSnapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });

  transport.send(
    JSON.stringify({
      id: "ios-preserve-mode",
      method: "turn/start",
      params: {
        threadId: "electron-thread",
        input: [{ type: "text", text: "Keep access" }],
      },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const dispatched = requests.find((request) => request.tag === "orchestration.dispatchCommand");
  assert.equal(dispatched.payload.runtimeMode, "full-access");
  transport.shutdown();
});

test("Electron adapter advertises and applies immediate per-thread runtime mode sync", async () => {
  const requests = [];
  let currentSnapshot = structuredClone(snapshot);
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      if (tag === "orchestration.dispatchCommand") {
        currentSnapshot.threads[0].runtimeMode = payload.runtimeMode;
      }
      return currentSnapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(JSON.stringify({ id: "initialize-ios", method: "initialize", params: {} }));
  transport.send(
    JSON.stringify({
      id: "set-full-access",
      method: "djl/thread/runtimeMode/set",
      params: { threadId: "electron-thread", runtimeMode: "full-access" },
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(
    outbound.find((message) => message.id === "initialize-ios")?.result?.capabilities
      ?.djlThreadRuntimeModeSync,
    true,
  );
  const dispatched = requests.find(
    (request) =>
      request.tag === "orchestration.dispatchCommand" &&
      request.payload.type === "thread.runtime-mode.set",
  );
  assert.deepEqual(dispatched.payload, {
    type: "thread.runtime-mode.set",
    commandId: dispatched.payload.commandId,
    threadId: "electron-thread",
    runtimeMode: "full-access",
    createdAt: dispatched.payload.createdAt,
  });
  assert.equal(
    outbound.find((message) => message.id === "set-full-access")?.result?.runtimeMode,
    "full-access",
  );
  transport.shutdown();
});

test("Electron adapter pushes Electron-originated runtime mode changes to iOS", async () => {
  let threadSubscription = null;
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async () => snapshot,
    subscribe(tag, _payload, handlers) {
      if (tag === "orchestration.subscribeThread") threadSubscription = handlers;
      return () => {};
    },
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({ id: "list-before-mode-change", method: "thread/list", params: {} }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(threadSubscription);

  const changedThread = structuredClone(snapshot.threads[0]);
  changedThread.runtimeMode = "auto-approval";
  changedThread.updatedAt = "2026-07-19T12:02:00.000Z";
  threadSubscription.onChunk([{ kind: "snapshot", snapshot: { thread: changedThread } }]);

  const update = outbound.find((message) => message.method === "djl/thread/runtimeMode/updated");
  assert.deepEqual(update?.params, {
    threadId: "electron-thread",
    runtimeMode: "auto-approval",
    updatedAt: "2026-07-19T12:02:00.000Z",
  });
  transport.shutdown();
});

test("Electron adapter ignores an out-of-order thread snapshot", async () => {
  let threadSubscription = null;
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async () => snapshot,
    subscribe(tag, _payload, handlers) {
      if (tag === "orchestration.subscribeThread") threadSubscription = handlers;
      return () => {};
    },
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({ id: "list-before-stale-update", method: "thread/list", params: {} }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  const newest = structuredClone(snapshot.threads[0]);
  newest.runtimeMode = "full-access";
  newest.updatedAt = "2026-07-19T12:04:00.000Z";
  threadSubscription.onChunk([
    {
      kind: "snapshot",
      snapshot: { snapshotSequence: 10, thread: newest },
    },
  ]);

  const stale = structuredClone(snapshot.threads[0]);
  stale.runtimeMode = "auto-approval";
  stale.updatedAt = "2026-07-19T12:03:00.000Z";
  threadSubscription.onChunk([
    {
      kind: "snapshot",
      snapshot: { snapshotSequence: 9, thread: stale },
    },
  ]);

  const updates = outbound.filter((message) => message.method === "djl/thread/runtimeMode/updated");
  assert.deepEqual(
    updates.map((message) => message.params.runtimeMode),
    ["full-access"],
  );
  transport.shutdown();
});

test("Electron adapter retains a failed approval response for an idempotent retry", async () => {
  let threadSubscription = null;
  let approvalAttempt = 0;
  const approvalCommands = [];
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      if (tag === "orchestration.dispatchCommand") {
        approvalAttempt += 1;
        approvalCommands.push(payload);
        if (approvalAttempt === 1) throw new Error("temporary approval failure");
        return { sequence: 22 };
      }
      return snapshot;
    },
    subscribe(tag, _payload, handlers) {
      if (tag === "orchestration.subscribeThread") threadSubscription = handlers;
      return () => {};
    },
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(JSON.stringify({ id: "list-before-approval", method: "thread/list", params: {} }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  const approvalThread = structuredClone(snapshot.threads[0]);
  approvalThread.activities = [
    {
      id: "activity-approval-1",
      kind: "approval.requested",
      summary: "Run command",
      payload: { requestId: "provider-approval-1", requestKind: "command" },
    },
  ];
  threadSubscription.onChunk([
    {
      kind: "snapshot",
      snapshot: { snapshotSequence: 12, thread: approvalThread },
    },
  ]);
  const approvalRequest = outbound.find(
    (message) => message.method === "item/commandExecution/requestApproval",
  );
  assert.ok(approvalRequest);

  const response = JSON.stringify({
    id: approvalRequest.id,
    result: { decision: "accept" },
  });
  transport.send(response);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const failure = outbound.find((message) => message.method === "djl/serverRequest/failed");
  assert.equal(failure.params.requestId, approvalRequest.id);
  assert.equal(failure.params.djlMutation.status, "failed");

  transport.send(response);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(approvalCommands.length, 2);
  assert.equal(approvalCommands[0].commandId, approvalCommands[1].commandId);
  assert.ok(
    outbound.some(
      (message) =>
        message.method === "serverRequest/resolved" &&
        message.params.requestId === approvalRequest.id,
    ),
  );
  transport.shutdown();
});

test("Electron adapter reconciles a completed phone-originated turn when a subscription callback is missed", async () => {
  const initialThread = {
    ...snapshot.threads[0],
    messages: [],
    session: null,
    latestTurn: null,
  };
  const activeThread = {
    ...initialThread,
    session: { activeTurnId: "turn-phone" },
    latestTurn: { turnId: "turn-phone", state: "running" },
    messages: [
      {
        id: "user-phone",
        role: "user",
        text: "Reply from iOS",
        turnId: "turn-phone",
        createdAt: "2026-07-19T12:03:00.000Z",
      },
    ],
  };
  const completedThread = {
    ...activeThread,
    session: null,
    latestTurn: { turnId: "turn-phone", state: "completed" },
    messages: [
      ...activeThread.messages,
      {
        id: "assistant-phone",
        role: "assistant",
        text: "Completed by DJL Electron",
        turnId: "turn-phone",
        createdAt: "2026-07-19T12:03:01.000Z",
        streaming: false,
      },
    ],
  };
  let phase = "initial";
  const backend = {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag) => {
      if (tag === "orchestration.dispatchCommand") {
        phase = "active";
        return {};
      }
      const thread =
        phase === "initial" ? initialThread : phase === "active" ? activeThread : completedThread;
      return { projects: snapshot.projects, threads: [thread] };
    },
    subscribe: () => () => {},
    shutdown() {},
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-turn-start",
      method: "turn/start",
      params: {
        threadId: "electron-thread",
        input: [{ type: "text", text: "Reply from iOS" }],
      },
    }),
  );
  setTimeout(() => {
    phase = "completed";
  }, 30);
  await new Promise((resolve) => setTimeout(resolve, 320));

  assert.ok(
    outbound.some(
      (message) => message.method === "turn/started" && message.params.turnId === "turn-phone",
    ),
  );
  assert.ok(
    outbound.some(
      (message) =>
        message.method === "item/completed" && message.params.item.id === "assistant-phone",
    ),
  );
  assert.ok(
    outbound.some(
      (message) => message.method === "turn/completed" && message.params.turnId === "turn-phone",
    ),
  );
  transport.shutdown();
});

// Backend fake that records requests and lets a test push subscription chunks.
function createStreamingBackend(initialSnapshot) {
  const requests = [];
  const threadSubscribers = new Map();
  let shellSubscriber = null;
  let startedHandler = null;
  const backend = {
    onStarted(handler) {
      startedHandler = handler;
    },
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      return initialSnapshot;
    },
    subscribe(tag, payload, handlers) {
      if (tag === "orchestration.subscribeShell") {
        shellSubscriber = handlers;
        return () => {
          shellSubscriber = null;
        };
      }
      if (tag !== "orchestration.subscribeThread") {
        return () => {};
      }
      threadSubscribers.set(payload.threadId, handlers);
      return () => {
        threadSubscribers.delete(payload.threadId);
      };
    },
    shutdown() {},
  };
  return {
    backend,
    requests,
    start: () => startedHandler?.(),
    pushThread: (threadId, values) => threadSubscribers.get(threadId)?.onChunk(values),
    failThread: (threadId) => threadSubscribers.get(threadId)?.onError?.(new Error("dropped")),
    pushShell: (values) => shellSubscriber?.onChunk(values),
    subscribedThreadIds: () => Array.from(threadSubscribers.keys()),
  };
}

function detailSnapshotChunk(thread, snapshotSequence) {
  return { kind: "snapshot", snapshot: { snapshotSequence, thread } };
}

function assistantEvent(sequence, text, streaming) {
  return {
    kind: "event",
    event: {
      sequence,
      eventId: `event-${sequence}`,
      aggregateKind: "thread",
      aggregateId: "electron-thread",
      occurredAt: "2026-07-19T12:02:00.000Z",
      commandId: null,
      causationEventId: null,
      correlationId: null,
      metadata: {},
      type: "thread.message-sent",
      payload: {
        threadId: "electron-thread",
        messageId: "assistant-2",
        role: "assistant",
        text,
        turnId: "turn-2",
        streaming,
        createdAt: "2026-07-19T12:02:00.000Z",
        updatedAt: "2026-07-19T12:02:00.000Z",
      },
    },
  };
}

const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 0));

test("Electron adapter streams deltas from thread events without snapshot refreshes", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  fake.start();
  await flushMicrotasks();
  fake.pushShell([
    {
      kind: "snapshot",
      snapshot: {
        snapshotSequence: 5,
        projects: [],
        threads: [{ id: "electron-thread", runtimeMode: "approval-required" }],
        updatedAt: "x",
      },
    },
  ]);
  fake.pushThread("electron-thread", [detailSnapshotChunk(snapshot.threads[0], 5)]);
  const snapshotCallsBefore = fake.requests.filter(
    (r) => r.tag === "orchestration.getSnapshot",
  ).length;

  fake.pushThread("electron-thread", [
    assistantEvent(6, "Hel", true),
    assistantEvent(7, "lo", true),
  ]);
  fake.pushThread("electron-thread", [assistantEvent(8, "Hello", false)]);
  await flushMicrotasks();

  const deltas = outbound.filter((m) => m.method === "item/agentMessage/delta");
  assert.deepEqual(
    deltas.map((m) => m.params.delta),
    ["Hel", "lo"],
  );
  assert.equal(deltas[0].params.itemId, "assistant-2");
  assert.equal(deltas[0].params.djlEmittedAt, "2026-07-19T12:02:00.000Z");
  const completed = outbound.filter((m) => m.method === "item/completed");
  assert.equal(completed.length, 1);
  assert.equal(completed[0].params.item.content[0].text, "Hello");
  const snapshotCallsAfter = fake.requests.filter(
    (r) => r.tag === "orchestration.getSnapshot",
  ).length;
  assert.equal(snapshotCallsAfter, snapshotCallsBefore, "streaming must not call getSnapshot");
  transport.shutdown();
});

test("Electron adapter re-hydrates a thread after its stream fails", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  fake.start();
  await flushMicrotasks();
  fake.pushThread("electron-thread", [detailSnapshotChunk(snapshot.threads[0], 5)]);

  fake.failThread("electron-thread");
  await flushMicrotasks();

  assert.deepEqual(fake.subscribedThreadIds(), ["electron-thread"]);
  const resumed = structuredClone(snapshot.threads[0]);
  resumed.session = { activeTurnId: "turn-3" };
  fake.pushThread("electron-thread", [detailSnapshotChunk(resumed, 9)]);
  assert.equal(outbound.findLast((m) => m.method === "turn/started")?.params.turnId, "turn-3");
  transport.shutdown();
});

test("Electron adapter announces a new bot attention mark once, never an old one", async () => {
  const withMark = (thread, id) => ({
    ...structuredClone(thread),
    activities: [
      {
        id,
        tone: "info",
        kind: "bot.attention",
        summary: "Result needs a look",
        payload: { reason: "result", runId: "run-1" },
        turnId: null,
        createdAt: "2026-09-04T10:00:03.000Z",
      },
    ],
  });
  const fake = createStreamingBackend({
    ...snapshot,
    threads: [withMark(snapshot.threads[0], "old-mark")],
  });
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  fake.start();
  await flushMicrotasks();

  const marks = () => outbound.filter((message) => message.method === "djl/bot/attention");
  // A mark that was already there when the gateway started was announced back then.
  assert.deepEqual(marks(), []);

  const fresh = withMark(snapshot.threads[0], "new-mark");
  fresh.activities.unshift(withMark(snapshot.threads[0], "old-mark").activities[0]);
  fake.pushThread("electron-thread", [detailSnapshotChunk(fresh, 9)]);
  fake.pushThread("electron-thread", [detailSnapshotChunk(fresh, 10)]);
  assert.deepEqual(
    marks().map((message) => message.params),
    [{ threadId: "electron-thread", activityId: "new-mark" }],
  );
  transport.shutdown();
});

test("Electron adapter subscribes to threads announced on the shell stream", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  fake.start();
  await flushMicrotasks();

  fake.pushShell([
    {
      kind: "thread-upserted",
      sequence: 6,
      thread: { id: "brand-new", runtimeMode: "full-access" },
    },
  ]);
  assert.ok(fake.subscribedThreadIds().includes("brand-new"));
  fake.pushShell([{ kind: "thread-removed", sequence: 7, threadId: "brand-new" }]);
  assert.ok(!fake.subscribedThreadIds().includes("brand-new"));
  transport.shutdown();
});

test("Electron adapter asks for streaming delivery on phone-started turns", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });

  transport.send(
    JSON.stringify({
      id: "ios-streaming-turn",
      method: "turn/start",
      params: { threadId: "electron-thread", input: [{ type: "text", text: "Stream please" }] },
    }),
  );
  await flushMicrotasks();

  const dispatched = fake.requests.find((r) => r.tag === "orchestration.dispatchCommand");
  assert.equal(dispatched.payload.assistantDeliveryMode, "streaming");
  transport.shutdown();
});

test("Electron adapter adds checkpoint file-change cards to turn history", () => {
  const thread = structuredClone(snapshot.threads[0]);
  thread.checkpoints = [
    {
      turnId: "turn-1",
      checkpointTurnCount: 3,
      checkpointRef: "ref",
      status: "ready",
      files: [{ path: "src/a.ts", kind: "update", additions: 2, deletions: 1 }],
      assistantMessageId: null,
      completedAt: "2026-07-19T12:00:03.000Z",
    },
  ];

  const result = appServerThreadWithHistory(thread, snapshot);

  const fileChange = result.turns[0].items.find((item) => item.type === "fileChange");
  assert.equal(fileChange.id, "turn-diff-turn-1");
  assert.deepEqual(fileChange.changes, [
    { path: "src/a.ts", kind: "update", additions: 2, deletions: 1 },
  ]);
});

test("Electron adapter answers checkpoint diffs for desktop turns from the backend", async () => {
  const fake = createStreamingBackend(snapshot);
  const originalRequest = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (tag === "orchestration.getTurnDiff") {
      fake.requests.push({ tag, payload });
      return {
        threadId: payload.threadId,
        fromTurnCount: payload.fromTurnCount,
        toTurnCount: payload.toTurnCount,
        diff: "@@ -1 +1 @@",
      };
    }
    return originalRequest(tag, payload);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  fake.start();
  await flushMicrotasks();
  fake.pushThread("electron-thread", [detailSnapshotChunk(snapshot.threads[0], 5)]);
  fake.pushThread("electron-thread", [
    {
      kind: "event",
      event: {
        sequence: 6,
        eventId: "event-6",
        aggregateKind: "thread",
        aggregateId: "electron-thread",
        occurredAt: "2026-07-19T12:02:00.000Z",
        commandId: null,
        causationEventId: null,
        correlationId: null,
        metadata: {},
        type: "thread.turn-diff-completed",
        payload: {
          threadId: "electron-thread",
          turnId: "turn-2",
          checkpointTurnCount: 4,
          checkpointRef: "ref",
          status: "ready",
          files: [{ path: "src/a.ts", kind: "update", additions: 1, deletions: 0 }],
          assistantMessageId: null,
          completedAt: "x",
        },
      },
    },
  ]);

  const handled = transport.interceptRequest(
    JSON.stringify({
      id: "d1",
      method: "workspace/checkpointDiff",
      params: { threadId: "electron-thread", fromTurnId: "turn-2", toTurnId: "turn-2", cwd: "/x" },
    }),
  );
  await flushMicrotasks();

  assert.equal(handled, true);
  const diffRequest = fake.requests.find((r) => r.tag === "orchestration.getTurnDiff");
  assert.deepEqual(diffRequest.payload, {
    threadId: "electron-thread",
    fromTurnCount: 3,
    toTurnCount: 4,
  });
  const response = outbound.find((m) => m.id === "d1");
  assert.equal(response.result.diff, "@@ -1 +1 @@");
  assert.equal(response.result.repoRoot, "/x");
  assert.equal(response.result.fromCheckpointRef, "turnStart:turn-2");

  const unknown = transport.interceptRequest(
    JSON.stringify({
      id: "d2",
      method: "workspace/checkpointDiff",
      params: { threadId: "electron-thread", fromTurnId: "turn-9", toTurnId: "turn-9" },
    }),
  );
  assert.equal(unknown, false);
  transport.shutdown();
});

test("Electron adapter forwards desktop git progress to the phone", async () => {
  const fake = createStreamingBackend(snapshot);
  let gitSubscriber = null;
  const originalSubscribe = fake.backend.subscribe;
  fake.backend.subscribe = (tag, payload, handlers) => {
    if (tag === "git.subscribeActionProgress") {
      gitSubscriber = handlers;
      return () => {
        gitSubscriber = null;
      };
    }
    return originalSubscribe(tag, payload, handlers);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  fake.start();
  await flushMicrotasks();

  assert.ok(gitSubscriber, "adapter subscribes to git action progress on start");
  gitSubscriber.onChunk([
    {
      actionId: "g1",
      cwd: "/w",
      action: "push",
      kind: "phase_started",
      phase: "push",
      label: "Pushing",
    },
  ]);

  const forwarded = outbound.find((m) => m.method === "djl/git/desktopActionProgress");
  assert.deepEqual(forwarded.params, {
    actionId: "g1",
    cwd: "/w",
    action: "push",
    kind: "phase_started",
    phase: "push",
    label: "Pushing",
  });
  transport.shutdown();
  assert.equal(gitSubscriber, null, "shutdown unsubscribes");
});

test("Electron adapter mirrors desktop terminal output for attached terminals", async () => {
  const fake = createStreamingBackend(snapshot);
  let terminalSubscriber = null;
  const originalSubscribe = fake.backend.subscribe;
  fake.backend.subscribe = (tag, payload, handlers) => {
    if (tag === "terminal.subscribeEvents") {
      terminalSubscriber = handlers;
      return () => {
        terminalSubscriber = null;
      };
    }
    return originalSubscribe(tag, payload, handlers);
  };
  const originalRequest = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (tag === "terminal.open") {
      fake.requests.push({ tag, payload });
      return {
        threadId: payload.threadId,
        terminalId: payload.terminalId,
        cwd: payload.cwd,
        status: "running",
        pid: 1,
        history: "$ ",
        exitCode: null,
        exitSignal: null,
        updatedAt: "x",
      };
    }
    return originalRequest(tag, payload);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  fake.start();
  await flushMicrotasks();
  assert.ok(terminalSubscriber, "adapter subscribes to terminal events on start");
  fake.pushThread("electron-thread", [
    detailSnapshotChunk({ ...snapshot.threads[0], worktreePath: "/work/electron" }, 5),
  ]);

  terminalSubscriber.onChunk([
    {
      threadId: "electron-thread",
      terminalId: "default",
      type: "output",
      createdAt: "x",
      data: "ignored",
      byteLength: 7,
    },
  ]);
  assert.equal(
    outbound.some((m) => m.method === "djl/terminal/event"),
    false,
  );

  transport.send(
    JSON.stringify({
      id: "t1",
      method: "djl/terminal/open",
      params: { threadId: "electron-thread", terminalId: "default", cols: 80, rows: 24 },
    }),
  );
  await flushMicrotasks();

  const openRequest = fake.requests.find((r) => r.tag === "terminal.open");
  assert.deepEqual(openRequest.payload, {
    threadId: "electron-thread",
    terminalId: "default",
    cwd: "/work/electron",
    cols: 80,
    rows: 24,
  });
  const response = outbound.find((m) => m.id === "t1");
  assert.equal(response.result.snapshot.history, "$ ");

  terminalSubscriber.onChunk([
    {
      threadId: "electron-thread",
      terminalId: "default",
      type: "output",
      createdAt: "x",
      data: "hello",
      byteLength: 5,
    },
  ]);
  const forwarded = outbound.find((m) => m.method === "djl/terminal/event");
  assert.equal(forwarded.params.data, "hello");

  transport.shutdown();
  assert.equal(terminalSubscriber, null, "shutdown unsubscribes from terminal events");
});

test("Electron adapter steers the running turn with the steer dispatch mode", async () => {
  const runningSnapshot = structuredClone(snapshot);
  runningSnapshot.threads[0].session = {
    ...runningSnapshot.threads[0].session,
    activeTurnId: "turn-live",
  };
  const fake = createStreamingBackend(runningSnapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-steer",
      method: "turn/steer",
      params: {
        threadId: "electron-thread",
        expectedTurnId: "turn-live",
        input: [{ type: "text", text: "Focus on the tests" }],
      },
    }),
  );
  await flushMicrotasks();

  const dispatched = fake.requests.find((r) => r.tag === "orchestration.dispatchCommand");
  assert.equal(dispatched.payload.type, "thread.turn.start");
  assert.equal(dispatched.payload.dispatchMode, "steer");
  assert.equal(dispatched.payload.message.text, "Focus on the tests");
  const response = outbound.find((m) => m.id === "ios-steer");
  assert.equal(response.result.turn.id, "turn-live");
  transport.shutdown();
});

test("Electron adapter refuses to steer when no turn is running", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-steer-idle",
      method: "turn/steer",
      params: { threadId: "electron-thread", input: [{ type: "text", text: "x" }] },
    }),
  );
  await flushMicrotasks();

  const response = outbound.find((m) => m.id === "ios-steer-idle");
  assert.match(response.error.message, /No active turn/);
  assert.equal(
    fake.requests.some((r) => r.tag === "orchestration.dispatchCommand"),
    false,
  );
  transport.shutdown();
});

test("Electron adapter serves fuzzy file search from desktop workspace search", async () => {
  const fake = createStreamingBackend(snapshot);
  const originalRequest = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (tag === "projects.searchEntries") {
      fake.requests.push({ tag, payload });
      if (payload.cwd === "/broken") throw new Error("nope");
      return {
        entries: [
          { path: "src/app.ts", kind: "file" },
          { path: "src/app.test.ts", kind: "file", parentPath: "src" },
        ],
        truncated: false,
      };
    }
    return originalRequest(tag, payload);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  transport.send(
    JSON.stringify({
      id: "ios-fuzzy",
      method: "fuzzyFileSearch",
      params: { query: "app", roots: ["/work", "/broken"], cancellationToken: null },
    }),
  );
  await flushMicrotasks();

  const search = fake.requests.find((r) => r.tag === "projects.searchEntries");
  assert.deepEqual(search.payload, { cwd: "/work", query: "app", limit: 50, kind: "file" });
  const response = outbound.find((m) => m.id === "ios-fuzzy");
  assert.equal(response.result.files.length, 2);
  assert.deepEqual(response.result.files[0], {
    root: "/work",
    path: "src/app.ts",
    fileName: "app.ts",
    score: 1000,
    indices: null,
    kind: "file",
  });
  assert.ok(response.result.files[0].score > response.result.files[1].score);
  transport.shutdown();
});

function createDiscoveryTransport(handlers) {
  const fake = createStreamingBackend(snapshot);
  const originalRequest = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (handlers[tag]) {
      fake.requests.push({ tag, payload });
      return handlers[tag](payload);
    }
    return originalRequest(tag, payload);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  return { fake, transport, outbound };
}

test("Electron adapter lists skills from the cross-provider catalog per cwd", async () => {
  const { fake, transport, outbound } = createDiscoveryTransport({
    "provider.listSkillsCatalog": (payload) => ({
      skills: [
        { name: "Deploy", path: `${payload.cwd}/.skills/deploy`, enabled: true, scope: "djl" },
        {
          name: "Shared",
          path: "/home/.skills/shared",
          enabled: false,
          interface: { shortDescription: "Shared skill" },
        },
      ],
    }),
  });

  transport.send(
    JSON.stringify({ id: "ios-skills", method: "skills/list", params: { cwds: ["/a", "/b"] } }),
  );
  await flushMicrotasks();

  const calls = fake.requests.filter((r) => r.tag === "provider.listSkillsCatalog");
  assert.deepEqual(
    calls.map((c) => c.payload),
    [{ cwd: "/a" }, { cwd: "/b" }],
  );
  const skills = outbound.find((m) => m.id === "ios-skills").result.skills;
  assert.equal(skills.length, 3, "shared skill collapses across cwds");
  assert.deepEqual(skills[1], {
    name: "Shared",
    description: "Shared skill",
    path: "/home/.skills/shared",
    scope: null,
    enabled: false,
  });
  transport.shutdown();
});

test("Electron adapter lists Codex plugin marketplaces", async () => {
  const { fake, transport, outbound } = createDiscoveryTransport({
    "provider.listPlugins": () => ({
      marketplaces: [
        {
          name: "openai",
          path: "/m",
          plugins: [
            {
              id: "p1",
              name: "Linear",
              installed: true,
              enabled: true,
              installPolicy: "INSTALLED_BY_DEFAULT",
              source: {},
              authPolicy: "x",
            },
          ],
        },
      ],
      marketplaceLoadErrors: [],
      remoteSyncError: null,
      featuredPluginIds: [],
    }),
  });

  transport.send(
    JSON.stringify({
      id: "ios-plugins",
      method: "plugin/list",
      params: { cwds: ["/a"], forceReload: true },
    }),
  );
  await flushMicrotasks();

  const call = fake.requests.find((r) => r.tag === "provider.listPlugins");
  assert.deepEqual(call.payload, { provider: "codex", cwd: "/a", forceReload: true });
  const marketplaces = outbound.find((m) => m.id === "ios-plugins").result.marketplaces;
  assert.equal(marketplaces[0].plugins[0].name, "Linear");
  transport.shutdown();
});

test("Electron adapter maps provider usage into rate limit buckets", async () => {
  const { transport, outbound } = createDiscoveryTransport({
    "server.listProviderUsage": () => [
      {
        provider: "codex",
        updatedAt: "x",
        source: "oauth",
        usageLines: [],
        limits: [
          {
            window: "5h",
            usedPercent: 42.4,
            windowDurationMins: 300,
            resetsAt: "2026-09-05T00:00:00.000Z",
          },
          { window: "weekly", usedPercent: 10 },
        ],
      },
      {
        provider: "claudeAgent",
        updatedAt: "x",
        source: "s",
        usageLines: [],
        status: "needs-auth",
        limits: [{ window: "5h", usedPercent: 1 }],
      },
    ],
  });

  transport.send(
    JSON.stringify({ id: "ios-limits", method: "account/rateLimits/read", params: null }),
  );
  await flushMicrotasks();

  const buckets = outbound.find((m) => m.id === "ios-limits").result.rateLimitsByLimitId;
  assert.deepEqual(Object.keys(buckets), ["codex:5h", "codex:weekly"]);
  assert.deepEqual(buckets["codex:5h"], {
    limitName: "Codex · 5h",
    primary: { usedPercent: 42, windowDurationMins: 300, resetsAt: "2026-09-05T00:00:00.000Z" },
  });
  transport.shutdown();
});

test("phone turn live deltas cancel snapshot polling and are not replayed on recovery", async () => {
  const active = structuredClone(snapshot);
  active.snapshotSequence = 5;
  active.threads[0].session = { activeTurnId: "turn-2" };
  active.threads[0].messages = [];
  const fake = createStreamingBackend(active);
  const transport = createElectronAppServerTransport({ backend: fake.backend });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  try {
    fake.start();
    await flushMicrotasks();
    transport.send(
      JSON.stringify({
        id: "start-race",
        method: "turn/start",
        params: {
          threadId: "electron-thread",
          input: [{ type: "text", text: "Hello" }],
        },
      }),
    );
    await flushMicrotasks();
    const reads = fake.requests.filter((r) => r.tag === "orchestration.getSnapshot").length;
    fake.pushThread("electron-thread", [assistantEvent(6, "Hello", true)]);
    await new Promise((resolve) => setTimeout(resolve, 320));
    assert.equal(fake.requests.filter((r) => r.tag === "orchestration.getSnapshot").length, reads);
    fake.pushThread("electron-thread", [
      detailSnapshotChunk(
        {
          ...active.threads[0],
          messages: [
            {
              id: "assistant-2",
              role: "assistant",
              text: "Hello world",
              streaming: true,
              turnId: "turn-2",
            },
          ],
        },
        7,
      ),
    ]);
    assert.deepEqual(
      outbound.filter((m) => m.method === "item/agentMessage/delta").map((m) => m.params.delta),
      ["Hello", " world"],
    );
  } finally {
    transport.shutdown();
  }
});

test("a live event arriving during turn dispatch does not arm fallback polling", async () => {
  const active = structuredClone(snapshot);
  active.snapshotSequence = 5;
  active.threads[0].session = { activeTurnId: "turn-2" };
  active.threads[0].messages = [];
  const fake = createStreamingBackend(active);
  const request = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (tag === "orchestration.dispatchCommand") {
      fake.pushThread("electron-thread", [assistantEvent(6, "Early token", true)]);
    }
    return request(tag, payload);
  };
  const transport = createElectronAppServerTransport({ backend: fake.backend });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  try {
    fake.start();
    await flushMicrotasks();
    transport.send(
      JSON.stringify({
        id: "early-token",
        method: "turn/start",
        params: {
          threadId: "electron-thread",
          input: [{ type: "text", text: "Hello" }],
        },
      }),
    );
    await flushMicrotasks();
    const reads = fake.requests.filter((r) => r.tag === "orchestration.getSnapshot").length;
    await new Promise((resolve) => setTimeout(resolve, 550));
    assert.equal(fake.requests.filter((r) => r.tag === "orchestration.getSnapshot").length, reads);
    assert.equal(outbound.filter((m) => m.method === "item/agentMessage/delta").length, 1);
  } finally {
    transport.shutdown();
  }
});

test("a delayed previous-turn checkpoint does not cancel current-turn recovery", async () => {
  const active = structuredClone(snapshot);
  active.snapshotSequence = 5;
  active.threads[0].session = { activeTurnId: "turn-2" };
  active.threads[0].messages = [];
  const fake = createStreamingBackend(active);
  const transport = createElectronAppServerTransport({ backend: fake.backend });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  try {
    fake.start();
    await flushMicrotasks();
    transport.send(
      JSON.stringify({
        id: "late-checkpoint",
        method: "turn/start",
        params: {
          threadId: "electron-thread",
          input: [{ type: "text", text: "Hello" }],
        },
      }),
    );
    await flushMicrotasks();
    fake.pushThread("electron-thread", [
      {
        kind: "event",
        event: {
          sequence: 6,
          aggregateId: "electron-thread",
          type: "thread.turn-diff-completed",
          payload: {
            threadId: "electron-thread",
            turnId: "turn-1",
            checkpointTurnCount: 1,
            files: [{ path: "old.txt", kind: "modified", additions: 1, deletions: 0 }],
          },
        },
      },
    ]);
    assert.ok(outbound.some((m) => m.method === "item/completed" && m.params.turnId === "turn-1"));
    active.snapshotSequence = 7;
    active.threads[0].session = null;
    active.threads[0].latestTurn = { turnId: "turn-2", state: "completed" };
    await new Promise((resolve) => setTimeout(resolve, 320));
    assert.ok(outbound.some((m) => m.method === "turn/completed" && m.params.turnId === "turn-2"));
  } finally {
    transport.shutdown();
  }
});

test("phone follow-ups preserve the desktop thread provider", async () => {
  const current = structuredClone(snapshot);
  current.threads[0].modelSelection = { provider: "codex", model: "gpt-6-astra" };
  const fake = createStreamingBackend(current);
  const transport = createElectronAppServerTransport({ backend: fake.backend });
  try {
    transport.send(
      JSON.stringify({
        id: "codex-followup",
        method: "turn/start",
        params: {
          threadId: "electron-thread",
          model: "gpt-6-astra",
          input: [{ type: "text", text: "Hello" }],
        },
      }),
    );
    await flushMicrotasks();
    assert.deepEqual(
      fake.requests.find((r) => r.tag === "orchestration.dispatchCommand").payload.modelSelection,
      { provider: "codex", model: "gpt-6-astra" },
    );
  } finally {
    transport.shutdown();
  }
});

test("chat terminals use the project directory when no worktree is set", async () => {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({ backend: fake.backend });
  try {
    fake.start();
    await flushMicrotasks();
    transport.send(
      JSON.stringify({
        id: "project-terminal",
        method: "djl/terminal/open",
        params: { threadId: "electron-thread", terminalId: "default" },
      }),
    );
    await flushMicrotasks();
    assert.equal(
      fake.requests.find((r) => r.tag === "terminal.open")?.payload.cwd,
      PROJECT_WORKSPACE_ROOT,
    );
  } finally {
    transport.shutdown();
  }
});

function usageHandlers(overrides = {}) {
  return {
    "server.listProviderUsage": () => [
      {
        provider: "codex",
        status: "ok",
        planName: "Pro",
        source: "codex-wham-usage",
        usageLines: [{ label: "Credits", value: "$12" }],
        limits: [{ window: "Weekly", usedPercent: 40 }],
      },
      { provider: "claudeAgent", status: "needs-auth", source: "s", usageLines: [], limits: [] },
    ],
    "server.getConfig": () => ({
      providers: [
        {
          provider: "claudeAgent",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          authLabel: "Max",
          binaryPath: "/secret/bin",
        },
      ],
    }),
    "cliAccounts.list": () => ({
      accounts: [{ id: "a1", provider: "codex", name: "work", active: false, status: "signedOut" }],
    }),
    "cliAccounts.usage": () => ({
      usage: [{ accountId: "a1", provider: "codex", snapshot: null }],
    }),
    "server.getSettings": () => ({
      cliAccounts: {
        accounts: [{ id: "a1", provider: "codex", name: "work", dir: "/secret" }],
        active: { codex: "a1" },
        autoSwitch: true,
      },
    }),
    "harnesses.listAccounts": () => ({ accounts: [{ harness: "cursor", status: "signedIn" }] }),
    "codingPlans.list": () => ({ plans: [{ planId: "glm", connected: true, keyHint: "abcd" }] }),
    "cloud.getStatus": () => ({ signedIn: false }),
    ...overrides,
  };
}

test("djl/usage/read returns every usage source the desktop popover uses", async () => {
  const handlers = usageHandlers();
  const { transport, outbound } = createDiscoveryTransport(handlers);
  transport.send(JSON.stringify({ id: "u", method: "djl/usage/read", params: {} }));
  await flushMicrotasks();
  const result = outbound.find((m) => m.id === "u").result;
  assert.deepEqual(result.providerUsage, handlers["server.listProviderUsage"]());
  // The shared test wrapper answers server.getConfig itself.
  assert.deepEqual(
    result.providerStatuses,
    ["opencode", "codex"].map((provider) => ({
      provider,
      available: true,
      authStatus: "authenticated",
    })),
  );
  assert.equal(result.cliAccounts[0].id, "a1");
  assert.equal(result.cliAccountUsage[0].accountId, "a1");
  assert.deepEqual(result.cliAccountSettings, {
    accounts: [{ id: "a1", provider: "codex", name: "work" }],
    active: { codex: "a1" },
    autoSwitch: true,
  });
  assert.deepEqual(result.harnessAccounts, [{ harness: "cursor", status: "signedIn" }]);
  assert.deepEqual(result.codingPlans, [{ planId: "glm", connected: true }]);
  assert.deepEqual(result.cloud, { signedIn: false });
  assert.deepEqual(result.errors, {});
  transport.shutdown();
});

test("djl/usage/read passes forceRefresh to provider and account usage", async () => {
  const { fake, transport } = createDiscoveryTransport(usageHandlers());
  transport.send(
    JSON.stringify({ id: "u", method: "djl/usage/read", params: { forceRefresh: true } }),
  );
  await flushMicrotasks();
  for (const tag of ["server.listProviderUsage", "cliAccounts.usage"])
    assert.equal(fake.requests.find((r) => r.tag === tag).payload.forceRefresh, true, tag);
  transport.shutdown();
});

test("djl/usage/read keeps the other sources when one fails", async () => {
  const { transport, outbound } = createDiscoveryTransport(
    usageHandlers({
      "codingPlans.list": () => {
        throw new Error("boom");
      },
    }),
  );
  transport.send(JSON.stringify({ id: "u", method: "djl/usage/read", params: {} }));
  await flushMicrotasks();
  const result = outbound.find((m) => m.id === "u").result;
  assert.equal(result.codingPlans, null);
  assert.equal(result.errors.codingPlans, "boom");
  assert.ok(Array.isArray(result.providerUsage));
  transport.shutdown();
});

test("djl/usage/read returns the newest live rate-limit activities", async () => {
  const { transport, outbound } = createDiscoveryTransport(
    usageHandlers({
      "orchestration.getSnapshot": () => ({
        snapshotSequence: 1,
        projects: [],
        threads: [
          {
            id: "t1",
            activities: [
              {
                kind: "account.rate-limits.updated",
                createdAt: "2026-11-27T01:00:00Z",
                payload: { a: 1 },
              },
              { kind: "tool.updated", createdAt: "2026-11-27T05:00:00Z", payload: {} },
            ],
          },
          {
            id: "t2",
            activities: [
              {
                kind: "account.rate-limited",
                createdAt: "2026-11-27T03:00:00Z",
                payload: { b: 2 },
              },
            ],
          },
        ],
      }),
    }),
  );
  transport.send(JSON.stringify({ id: "u", method: "djl/usage/read", params: {} }));
  await flushMicrotasks();
  assert.deepEqual(outbound.find((m) => m.id === "u").result.liveRateLimitActivities, [
    { kind: "account.rate-limited", createdAt: "2026-11-27T03:00:00Z", payload: { b: 2 } },
    { kind: "account.rate-limits.updated", createdAt: "2026-11-27T01:00:00Z", payload: { a: 1 } },
  ]);
  transport.shutdown();
});

test("initialize advertises djlUsage", async () => {
  const { transport, outbound } = createDiscoveryTransport({});
  transport.send(JSON.stringify({ id: "i", method: "initialize", params: {} }));
  await flushMicrotasks();
  assert.equal(outbound.find((m) => m.id === "i").result.capabilities.djlUsage, true);
  transport.shutdown();
});

function createOptionsTransport(handlers, options = {}) {
  const fake = createStreamingBackend(snapshot);
  const originalRequest = fake.backend.request;
  fake.backend.request = async (tag, payload) => {
    if (handlers[tag]) {
      fake.requests.push({ tag, payload });
      return handlers[tag](payload);
    }
    return originalRequest(tag, payload);
  };
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
    ...options,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  async function call(method, params) {
    const id = `r-${outbound.length}-${method}`;
    transport.send(JSON.stringify({ id, method, params }));
    await flushMicrotasks();
    return outbound.find((m) => m.id === id);
  }
  return { fake, transport, outbound, call };
}

test("djl/accounts/setActive forwards provider and id to cliAccounts.setActive", async () => {
  const accounts = [{ id: "work", provider: "codex", active: true }];
  const { fake, transport, call } = createOptionsTransport({
    "cliAccounts.setActive": () => ({ accounts }),
  });
  const response = await call("djl/accounts/setActive", { provider: "codex", id: "work" });
  assert.deepEqual(fake.requests.find((r) => r.tag === "cliAccounts.setActive").payload, {
    provider: "codex",
    id: "work",
  });
  assert.deepEqual(response.result, { accounts });
  transport.shutdown();
});

test("djl/accounts/setActive refuses an unknown provider or a malformed id", async () => {
  const { fake, transport, call } = createOptionsTransport({
    "cliAccounts.setActive": () => ({ accounts: [] }),
  });
  for (const params of [
    { provider: "cursor", id: "x" },
    { provider: "codex", id: "../x" },
  ]) {
    const response = await call("djl/accounts/setActive", params);
    assert.ok(response.error, JSON.stringify(params));
  }
  assert.equal(fake.requests.filter((r) => r.tag === "cliAccounts.setActive").length, 0);
  transport.shutdown();
});

test("djl/accounts/setActive reports the desktop's refusal", async () => {
  const { transport, call } = createOptionsTransport({
    "cliAccounts.setActive": () => {
      throw new Error("That account no longer exists.");
    },
  });
  const response = await call("djl/accounts/setActive", { provider: "codex", id: "gone" });
  assert.equal(response.error.message, "That account no longer exists.");
  transport.shutdown();
});

function workspaceSnapshot() {
  return {
    snapshotSequence: 1,
    projects: [
      { id: "pa", workspaceRoot: "/a" },
      { id: "pb", workspaceRoot: "/b" },
    ],
    threads: [
      {
        id: "a-old",
        projectId: "pa",
        updatedAt: "2026-11-01T00:00:00Z",
        messages: [],
        activities: [],
      },
      {
        id: "a-new",
        projectId: "pa",
        updatedAt: "2026-11-20T00:00:00Z",
        messages: [],
        activities: [],
      },
      {
        id: "b-1",
        projectId: "pb",
        updatedAt: "2026-11-25T00:00:00Z",
        messages: [],
        activities: [],
      },
    ],
  };
}

test("openScreen sends an AI account sign-in to the desktop", async () => {
  const calls = [];
  const { transport, call } = createOptionsTransport(
    {},
    { openScreen: (request) => calls.push(request) },
  );
  const response = await call("djl/desktop/openScreen", {
    screen: "aiAccountSignIn",
    provider: "codex",
    accountId: "work",
  });
  assert.deepEqual(calls, [{ screen: "aiAccountSignIn", provider: "codex", accountId: "work" }]);
  assert.deepEqual(response.result, { opened: true });
  transport.shutdown();
});

test("openScreen opens MultiPost accounts on the newest chat of that workspace", async () => {
  const calls = [];
  const { transport, call } = createOptionsTransport(
    { "orchestration.getSnapshot": () => workspaceSnapshot() },
    { openScreen: (request) => calls.push(request) },
  );
  const response = await call("djl/desktop/openScreen", {
    screen: "multipostAccounts",
    workspaceRoot: "/a",
  });
  assert.deepEqual(calls, [{ screen: "multipostAccounts", threadId: "a-new" }]);
  assert.deepEqual(response.result, { opened: true });
  transport.shutdown();
});

test("openScreen answers opened false without a desktop or a thread", async () => {
  const bare = createOptionsTransport({});
  assert.deepEqual(
    (await bare.call("djl/desktop/openScreen", { screen: "aiAccountSignIn", provider: "codex" }))
      .result,
    { opened: false },
  );
  bare.transport.shutdown();
  const calls = [];
  const { transport, call } = createOptionsTransport(
    { "orchestration.getSnapshot": () => workspaceSnapshot() },
    { openScreen: (request) => calls.push(request) },
  );
  const response = await call("djl/desktop/openScreen", {
    screen: "multipostAccounts",
    workspaceRoot: "/none",
  });
  assert.deepEqual(response.result, { opened: false });
  assert.deepEqual(calls, []);
  transport.shutdown();
});

test("openScreen refuses unknown screens and malformed values", async () => {
  const calls = [];
  const { transport, call } = createOptionsTransport(
    {},
    { openScreen: (request) => calls.push(request) },
  );
  for (const params of [
    { screen: "settings" },
    { screen: "aiAccountSignIn" },
    { screen: "aiAccountSignIn", provider: "a b" },
    { screen: "aiAccountSignIn", provider: "codex", accountId: "../x" },
  ]) {
    const response = await call("djl/desktop/openScreen", params);
    assert.ok(response.error, JSON.stringify(params));
  }
  assert.deepEqual(calls, []);
  transport.shutdown();
});

test("a guest gateway refuses usage, accounts and openScreen", async () => {
  const { parseGuestScope } = require("../src/guest-scope");
  const calls = [];
  const { fake, transport, call } = createOptionsTransport(usageHandlers(), {
    openScreen: (request) => calls.push(request),
    guestScope: parseGuestScope({
      guestId: "abcdefgh",
      groupId: "g",
      threadId: "t",
      role: "chat",
      name: "n",
    }),
  });
  for (const method of ["djl/usage/read", "djl/accounts/setActive", "djl/desktop/openScreen"]) {
    const response = await call(method, { provider: "codex", id: "x", screen: "aiAccountSignIn" });
    assert.equal(response.error.message, "This is not available to guests.", method);
  }
  assert.equal(
    fake.requests.filter(
      (r) => r.tag.startsWith("cliAccounts.") || r.tag === "server.listProviderUsage",
    ).length,
    0,
  );
  assert.deepEqual(calls, []);
  transport.shutdown();
});

async function startPhoneTurn(input) {
  const fake = createStreamingBackend(snapshot);
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: fake.backend,
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));
  transport.send(
    JSON.stringify({
      id: "phone-turn",
      method: "turn/start",
      params: { threadId: "electron-thread", input },
    }),
  );
  await flushMicrotasks();
  const dispatched = fake.requests.find((r) => r.tag === "orchestration.dispatchCommand");
  transport.shutdown();
  return {
    message: dispatched?.payload?.message,
    response: outbound.find((m) => m.id === "phone-turn"),
    dispatched,
  };
}

test("phone skill and mention items reach the turn as message skills and mentions", async () => {
  const { message } = await startPhoneTurn([
    { type: "text", text: "/deploy @GitHub go" },
    { type: "skill", id: "deploy", name: "deploy", path: "/s/deploy/SKILL.md" },
    { type: "skill", id: "nopath", name: "nopath" },
    { type: "mention", name: "GitHub", path: "plugin://GitHub@codex" },
    { type: "mention", name: "GitHub", path: "plugin://GitHub@codex" },
  ]);
  assert.equal(message.text, "/deploy @GitHub go");
  assert.deepEqual(message.skills, [{ name: "deploy", path: "/s/deploy/SKILL.md" }]);
  assert.deepEqual(message.mentions, [{ name: "GitHub", path: "plugin://GitHub@codex" }]);
  assert.deepEqual(message.attachments, []);
});

test("phone images become upload attachments instead of being dropped", async () => {
  const { message } = await startPhoneTurn([
    { type: "text", text: "look" },
    { type: "image", url: "data:image/png;base64,iVBORw0KGgo=" },
    { type: "image", image_url: "data:image/jpeg;base64,/9j/" },
  ]);
  assert.deepEqual(message.attachments, [
    {
      type: "image",
      name: "image-1.png",
      mimeType: "image/png",
      sizeBytes: 8,
      dataUrl: "data:image/png;base64,iVBORw0KGgo=",
    },
    {
      type: "image",
      name: "image-2.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 3,
      dataUrl: "data:image/jpeg;base64,/9j/",
    },
  ]);
  assert.equal("skills" in message, false);
  assert.equal("mentions" in message, false);
});

test("an image-only phone message is sent", async () => {
  const { message } = await startPhoneTurn([
    { type: "image", url: "data:image/png;base64,iVBORw0KGgo=" },
  ]);
  assert.equal(message.text, "");
  assert.equal(message.attachments.length, 1);
});

test("a malformed phone image is refused, not dropped", async () => {
  const { response, dispatched } = await startPhoneTurn([
    { type: "text", text: "x" },
    { type: "image", url: "https://example.test/a.png" },
  ]);
  assert.equal(response.error.message, "Invalid image attachment.");
  assert.equal(dispatched, undefined);
});

test("initialize advertises the composer catalog", async () => {
  const { transport, call } = createOptionsTransport({});
  const response = await call("initialize", {});
  assert.equal(response.result.capabilities.djlComposerCatalog, true);
  assert.equal(response.result.capabilities.djlGroups, true);
  transport.shutdown();
});

test("djl/composer/catalog resolves provider and cwd from the thread", async () => {
  const { fake, transport, call } = createOptionsTransport({
    "provider.getComposerCapabilities": () => ({}),
  });
  const response = await call("djl/composer/catalog", { threadId: "electron-thread" });
  assert.deepEqual(
    fake.requests.find((r) => r.tag === "provider.getComposerCapabilities").payload,
    { provider: "opencode" },
  );
  assert.equal(response.result.cwd, PROJECT_WORKSPACE_ROOT);
  transport.shutdown();

  const worktree = structuredClone(snapshot);
  worktree.threads[0].worktreePath = "/wt";
  const other = createOptionsTransport({
    "orchestration.getSnapshot": () => worktree,
    "provider.getComposerCapabilities": () => ({}),
  });
  const again = await other.call("djl/composer/catalog", { threadId: "electron-thread" });
  assert.equal(again.result.cwd, "/wt");
  other.transport.shutdown();
});

test("djl/composer/catalog without a thread needs a provider", async () => {
  const { transport, call } = createOptionsTransport({
    "provider.getComposerCapabilities": () => ({}),
  });
  const missing = await call("djl/composer/catalog", {});
  assert.equal(missing.error.message, "Choose a model before using the picker.");
  const ok = await call("djl/composer/catalog", { provider: "codex", cwd: "/a" });
  assert.equal(ok.result.provider, "codex");
  assert.equal(ok.result.cwd, "/a");
  transport.shutdown();
});

test("fuzzy file search includes folders when the phone asks", async () => {
  const { fake, transport, call } = createOptionsTransport({
    "projects.searchEntries": () => ({
      entries: [
        { path: "docs", kind: "directory" },
        { path: "docs/a.md", kind: "file" },
      ],
    }),
  });
  const response = await call("fuzzyFileSearch", {
    query: "doc",
    roots: ["/work"],
    includeFolders: true,
  });
  const payload = fake.requests.find((r) => r.tag === "projects.searchEntries").payload;
  assert.equal("kind" in payload, false);
  assert.deepEqual(
    response.result.files.map((file) => [file.path, file.kind]),
    [
      ["docs", "directory"],
      ["docs/a.md", "file"],
    ],
  );
  transport.shutdown();
});

test("initialize advertises MultiPost support", async () => {
  const { transport, call } = createOptionsTransport({});
  const response = await call("initialize", {});
  assert.equal(response.result.capabilities.djlMultiPost, true);
  transport.shutdown();
});

test("unknown djl/multipost methods are refused like any other", async () => {
  const { transport, call } = createOptionsTransport({});
  const response = await call("djl/multipost/removeAccount", { threadId: "t" });
  assert.equal(
    response.error.message,
    "DJL Electron does not support remote method: djl/multipost/removeAccount",
  );
  transport.shutdown();
});

test("initialize advertises staged photo uploads", async () => {
  const { transport, call } = createOptionsTransport({});
  const response = await call("initialize", {});
  assert.equal(response.result.capabilities.djlAttachments, true);
  transport.shutdown();
});

test("initialize tells the phone whether this is a headless DJL machine", async () => {
  const previous = process.env.DJL_SERVE;
  try {
    delete process.env.DJL_SERVE;
    const desktop = createOptionsTransport({});
    const computer = (await desktop.call("initialize", {})).result.capabilities.djlMachine;
    assert.deepEqual(computer, { os: process.platform, headless: false });
    desktop.transport.shutdown();

    process.env.DJL_SERVE = "1";
    const serve = createOptionsTransport({});
    const machine = (await serve.call("initialize", {})).result.capabilities.djlMachine;
    assert.equal(machine.headless, true);
    serve.transport.shutdown();
  } finally {
    if (previous === undefined) delete process.env.DJL_SERVE;
    else process.env.DJL_SERVE = previous;
  }
});

test("a staged photo replaces its djl-attachment reference in turn/start, once", async () => {
  const { fake, transport, call } = createOptionsTransport({});
  const bytes = Buffer.from("staged photo");
  const staged = await call("djl/attachments/upload", {
    uploadId: "phone-photo-1",
    mimeType: "image/jpeg",
    sizeBytes: bytes.length,
    offset: 0,
    data: bytes.toString("base64"),
    final: true,
  });
  const attachmentId = staged.result.attachmentId;
  assert.equal(typeof attachmentId, "string");
  const turn = await call("turn/start", {
    threadId: "electron-thread",
    input: [
      { type: "image", url: `djl-attachment:${attachmentId}` },
      { type: "text", text: "look" },
    ],
  });
  assert.equal(turn.error, undefined);
  const dispatched = fake.requests.find((r) => r.tag === "orchestration.dispatchCommand");
  assert.deepEqual(dispatched.payload.message.attachments, [
    {
      type: "image",
      name: "image-1.jpg",
      mimeType: "image/jpeg",
      sizeBytes: bytes.length,
      dataUrl: `data:image/jpeg;base64,${bytes.toString("base64")}`,
    },
  ]);
  const again = await call("turn/start", {
    threadId: "electron-thread",
    input: [{ type: "image", url: `djl-attachment:${attachmentId}` }],
  });
  assert.equal(again.error.message, "A photo expired before it was sent. Attach it again.");
  assert.equal(fake.requests.filter((r) => r.tag === "orchestration.dispatchCommand").length, 1);
  transport.shutdown();
});

test("turn/steer resolves staged photos too", async () => {
  const runningSnapshot = structuredClone(snapshot);
  runningSnapshot.threads[0].session = { activeTurnId: "turn-live" };
  const { fake, transport, call } = createOptionsTransport({
    "orchestration.getSnapshot": () => runningSnapshot,
  });
  const staged = await call("djl/attachments/upload", {
    uploadId: "phone-photo-2",
    mimeType: "image/png",
    sizeBytes: 3,
    offset: 0,
    data: "YWJj",
    final: true,
  });
  const steer = await call("turn/steer", {
    threadId: "electron-thread",
    expectedTurnId: "turn-live",
    input: [{ type: "image", image_url: `djl-attachment:${staged.result.attachmentId}` }],
  });
  assert.equal(steer.error, undefined);
  const dispatched = fake.requests.find((r) => r.tag === "orchestration.dispatchCommand");
  assert.equal(dispatched.payload.dispatchMode, "steer");
  assert.equal(dispatched.payload.message.attachments[0].dataUrl, "data:image/png;base64,YWJj");
  transport.shutdown();
});

test("a turn naming an unknown staged photo is refused, not sent", async () => {
  const { fake, transport, call } = createOptionsTransport({});
  const response = await call("turn/start", {
    threadId: "electron-thread",
    input: [
      { type: "text", text: "x" },
      { type: "image", url: "djl-attachment:missing" },
    ],
  });
  assert.equal(response.error.message, "A photo expired before it was sent. Attach it again.");
  assert.equal(fake.requests.filter((r) => r.tag === "orchestration.dispatchCommand").length, 0);
  transport.shutdown();
});

test("a guest gateway refuses staged photo uploads", async () => {
  const { parseGuestScope } = require("../src/guest-scope");
  const { transport, call } = createOptionsTransport(
    {},
    {
      guestScope: parseGuestScope({
        guestId: "abcdefgh",
        groupId: "g",
        threadId: "t",
        role: "chat",
        name: "n",
      }),
    },
  );
  const response = await call("djl/attachments/upload", {
    uploadId: "u",
    mimeType: "image/jpeg",
    sizeBytes: 3,
    offset: 0,
    data: "YWJj",
    final: true,
  });
  assert.equal(response.error.message, "This is not available to guests.");
  transport.shutdown();
});

function serverBackend(requests) {
  const servers = [
    {
      id: "srv-vps",
      name: "Tokyo VPS",
      host: "203.0.113.7",
      port: 22,
      username: "deploy",
      auth: { kind: "password" },
      tags: ["prod"],
      permissionTier: "approve-each",
      notes: "private notes",
    },
  ];
  return {
    onStarted() {},
    onError() {},
    onClose() {},
    request: async (tag, payload) => {
      requests.push({ tag, payload });
      // The desktop answers servers.list with { servers }, as ServerService.list does.
      if (tag === "servers.list") return { servers };
      if (tag === "machine.ssh.phonePairings")
        return {
          machines: [
            {
              serverId: "srv-vps",
              machineName: "DJL VPS",
              pairingCode: "ABCD-2345",
              pairingExpiresAt: 1_900_000_000_000,
            },
          ],
        };
      return snapshot;
    },
    subscribe: () => () => {},
    shutdown() {},
  };
}

async function sendAndWait(transport, outbound, message) {
  transport.send(JSON.stringify(message));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    const reply = outbound.find((entry) => entry.id === message.id);
    if (reply) return reply;
  }
  throw new Error(`No reply to ${message.id}`);
}

test("Electron adapter lists the computer's servers for the phone without their secrets", async () => {
  const requests = [];
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: serverBackend(requests),
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  const reply = await sendAndWait(transport, outbound, {
    id: "servers",
    method: "djl/servers/list",
    params: {},
  });

  assert.deepEqual(reply.result.data, [
    {
      id: "srv-vps",
      name: "Tokyo VPS",
      host: "203.0.113.7",
      port: 22,
      username: "deploy",
      tags: ["prod"],
      permissionTier: "approve-each",
    },
  ]);
  transport.shutdown();
});

test("Electron adapter hands the phone its computer's machines with live pairing codes", async () => {
  const requests = [];
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: serverBackend(requests),
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  const init = await sendAndWait(transport, outbound, { id: "init", method: "initialize" });
  assert.equal(init.result.capabilities.djlMachinePairing, true);
  const reply = await sendAndWait(transport, outbound, {
    id: "machines",
    method: "djl/machines/phonePairings",
    params: {},
  });
  assert.deepEqual(reply.result.data, [
    {
      serverId: "srv-vps",
      machineName: "DJL VPS",
      pairingCode: "ABCD-2345",
      pairingExpiresAt: 1_900_000_000_000,
    },
  ]);
  assert.ok(requests.some((request) => request.tag === "machine.ssh.phonePairings"));
  transport.shutdown();
});

test("Electron adapter sends a turn to the server the phone chose", async () => {
  const requests = [];
  const transport = createElectronAppServerTransport({
    endpoint: "ws://electron.test/ws",
    backend: serverBackend(requests),
  });
  const outbound = [];
  transport.onMessage((raw) => outbound.push(JSON.parse(raw)));

  await sendAndWait(transport, outbound, {
    id: "turn-on-server",
    method: "turn/start",
    params: {
      threadId: "electron-thread",
      djlServerId: "srv-vps",
      input: [
        { type: "text", text: "Check disk space" },
        { type: "mention", name: "Tokyo VPS", path: "ssh://srv-vps" },
      ],
    },
  });
  const [command] = requests
    .filter((entry) => entry.tag === "orchestration.dispatchCommand")
    .map((entry) => entry.payload);
  assert.deepEqual(command.message.mentions, [{ name: "Tokyo VPS", path: "ssh://srv-vps" }]);
  assert.equal(command.message.text, "Check disk space");

  const missing = await sendAndWait(transport, outbound, {
    id: "turn-on-missing-server",
    method: "turn/start",
    params: {
      threadId: "electron-thread",
      djlServerId: "srv-gone",
      input: [{ type: "text", text: "Hello" }],
    },
  });
  assert.match(missing.error.message, /server/i);
  assert.equal(requests.filter((entry) => entry.tag === "orchestration.dispatchCommand").length, 1);
  transport.shutdown();
});
