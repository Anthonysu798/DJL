#!/usr/bin/env node
// A deterministic app-server peer for the isolated twenty-worktree Electron test.
const { randomUUID } = require("node:crypto");
const { existsSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const root = __dirname;
if (!existsSync(join(root, "started"))) process.exit(1);
if (process.argv.includes("--version")) {
  console.log("codex-cli 0.153.4");
  process.exit(0);
}
if (!process.argv.includes("app-server")) {
  console.log("[]");
  process.exit(0);
}
const send = (packet) => console.log(JSON.stringify(packet));
const input = createInterface({ input: process.stdin });
input.once("close", () => process.exit(0));
input.on("line", (line) => {
  const m = JSON.parse(line);
  if (m.id === undefined || !m.method) return;
  const reply = (result) => send({ id: m.id, result });
  switch (m.method) {
    case "account/read":
      return reply({
        account: { type: "chatgpt", email: "fixture@example.invalid", planType: "plus" },
        requiresOpenaiAuth: false,
      });
    case "model/list":
      return reply({
        data: [
          {
            id: "gpt-5.4",
            model: "gpt-5.4",
            displayName: "GPT-5.4",
            supportedReasoningEfforts: [],
          },
        ],
        nextCursor: null,
      });
    case "thread/start":
    case "thread/resume":
      return reply({ thread: { id: m.params.threadId ?? randomUUID(), turns: [] } });
    case "turn/start":
      break;
    default:
      return reply({});
  }
  const threadId = m.params.threadId,
    turnId = randomUUID(),
    itemId = randomUUID();
  const note = (method, params) => send({ method, params: { threadId, turnId, ...params } });
  reply({ turn: { id: turnId, status: "inProgress", items: [] } });
  note("turn/started", { turn: { id: turnId, status: "inProgress" } });
  note("item/started", { item: { id: itemId, type: "agentMessage", text: "" } });
  note("item/agentMessage/delta", { itemId, delta: "Fixture reply" });
  writeFileSync(join(root, "started", turnId), "");
  const barrier = setInterval(() => {
    if (!existsSync(join(root, "stream-now"))) return;
    clearInterval(barrier);
    let n = 0,
      text = "Fixture reply";
    const timer = setInterval(() => {
      n++;
      const delta = " " + n;
      text += delta;
      note("item/agentMessage/delta", { itemId, delta });
      note("thread/tokenUsage/updated", {
        tokenUsage: {
          modelContextWindow: n <= 6 ? 200000 : 400000,
          last: { totalTokens: 40000 + 4000 * n },
        },
      });
      if (n < 12) return;
      clearInterval(timer);
      note("item/completed", { item: { id: itemId, type: "agentMessage", text } });
      note("turn/completed", { turn: { id: turnId, status: "completed", items: [] } });
    }, 450);
  }, 150);
});
