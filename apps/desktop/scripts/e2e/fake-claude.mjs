#!/usr/bin/env node
// A stand-in for the `claude` CLI in the real-app e2e tests. It speaks the Claude Agent SDK's
// stream-json protocol, replies instantly and deterministically, and appends its argv and every
// request to the JSONL file in DJL_FAKE_CLAUDE_LOG so the tests can assert what DJL asked for.
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const argv = process.argv.slice(2);
const logFile = process.env.DJL_FAKE_CLAUDE_LOG || join(homedir(), "fake-claude.jsonl");
const log = (event, data = {}) =>
  appendFileSync(
    logFile,
    JSON.stringify({ at: Date.now(), pid: process.pid, event, ...data }) + "\n",
  );
const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;
// The MCP config carries local bearer tokens; the tests never need them.
const logged = argv.map((arg, i) => (argv[i - 1] === "--mcp-config" ? "<mcp-config>" : arg));
log("spawn", { argv: logged, configDir, cwd: process.cwd() });
const email = configDir ? "work@example.invalid" : "e2e@example.invalid";

if (argv[0] === "--version") {
  console.log("2.1.337 (Claude Code)");
  process.exit(0);
}
if (argv[0] === "auth") {
  console.log(
    JSON.stringify({ loggedIn: true, authMethod: "claude.ai", email, subscriptionType: "max" }),
  );
  process.exit(0);
}

const flag = (name) => {
  const index = argv.indexOf(name);
  return index === -1 ? undefined : argv[index + 1];
};
const sessionId = flag("--resume") ?? flag("--session-id") ?? randomUUID();
// Like the real CLI, a new session is saved as projects/<cwd with non-alphanumerics as "-">/<id>.jsonl
// in the config folder; DJL checks for that file before it resumes a chat.
if (!flag("--resume")) {
  const bucket = join(
    configDir ?? join(homedir(), ".claude"),
    "projects",
    process.cwd().replace(/[^a-zA-Z0-9]/g, "-"),
  );
  mkdirSync(bucket, { recursive: true });
  writeFileSync(join(bucket, `${sessionId}.jsonl`), `${JSON.stringify({ sessionId })}\n`, {
    flag: "a",
  });
}
let model = flag("--model") ?? "claude-opus-5-5";
let permissionMode = flag("--permission-mode") ?? "default";
let initialized = false;
let turn;

const send = (message) => process.stdout.write(JSON.stringify(message) + "\n");
const respond = (requestId, response) =>
  send({
    type: "control_response",
    response: { subtype: "success", request_id: requestId, response },
  });
const efforts = ["low", "medium", "high", "xhigh", "max"];
// The 13 models Claude Code 2.1 reports: DJL's Claude tab lists exactly these, and the picker
// scroll check needs a list as long as the real one.
const models = [
  ["claude-fable-5-2", "Fable 5.2"],
  ["claude-opus-5-5", "Opus 5.5"],
  ["claude-sonnet-5-5", "Sonnet 5.5"],
  ["claude-haiku-5-5", "Haiku 5.5"],
  ["claude-fable-5-1", "Fable 5.1"],
  ["claude-opus-5", "Opus 5"],
  ["claude-sonnet-5", "Sonnet 5"],
  ["claude-haiku-4-5", "Haiku 4.5"],
  ["claude-fable-5", "Fable 5"],
  ["claude-opus-4-8", "Opus 4.8"],
  ["claude-sonnet-4-6", "Sonnet 4.6"],
  ["claude-opus-4-7", "Opus 4.7"],
  ["claude-opus-4-6", "Opus 4.6"],
].map(([value, displayName]) => ({
  value,
  displayName,
  description: `${displayName} (fake)`,
  supportsEffort: true,
  supportedEffortLevels: efforts,
}));
const usage = {
  input_tokens: 10,
  output_tokens: 5,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
};

function result(subtype, text) {
  send({
    type: "result",
    subtype,
    is_error: subtype !== "success",
    duration_ms: 1,
    duration_api_ms: 1,
    num_turns: 1,
    ...(subtype === "success" ? { result: text } : { errors: [text] }),
    stop_reason: subtype === "success" ? "end_turn" : null,
    total_cost_usd: 0,
    usage,
    modelUsage: { [model]: { ...usage, contextWindow: 200000 } },
    permission_denials: [],
    uuid: randomUUID(),
    session_id: sessionId,
  });
}

// A prompt containing "slow" streams for several seconds so a test can stop it mid-reply.
function reply(prompt) {
  if (!initialized) {
    initialized = true;
    send({
      type: "system",
      subtype: "init",
      apiKeySource: "none",
      claude_code_version: "2.1.337",
      cwd: process.cwd(),
      tools: [],
      mcp_servers: [],
      model,
      permissionMode,
      slash_commands: [],
      output_style: "default",
      skills: [],
      plugins: [],
      uuid: randomUUID(),
      session_id: sessionId,
    });
  }
  const slow = /\bslow\b/i.test(prompt);
  const words = slow
    ? Array.from({ length: 60 }, (_, i) => `word${i + 1}`)
    : [
        "Fake",
        "reply:",
        ...prompt
          .trim()
          .split(/\s+/)
          .map((word) => word.toUpperCase()),
      ];
  const id = `msg_${randomUUID()}`;
  const event = (data) =>
    send({
      type: "stream_event",
      event: data,
      parent_tool_use_id: null,
      uuid: randomUUID(),
      session_id: sessionId,
    });
  event({
    type: "message_start",
    message: {
      id,
      type: "message",
      role: "assistant",
      model,
      content: [],
      stop_reason: null,
      usage,
    },
  });
  event({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  const current = { stopped: false };
  turn = current;
  let index = 0;
  const step = () => {
    if (current.stopped) return;
    if (index < words.length) {
      event({
        type: "content_block_delta",
        index: 0,
        delta: { type: "text_delta", text: (index ? " " : "") + words[index++] },
      });
      setTimeout(step, slow ? 100 : 15);
      return;
    }
    const text = words.join(" ");
    event({ type: "content_block_stop", index: 0 });
    event({
      type: "message_delta",
      delta: { stop_reason: "end_turn" },
      usage: { output_tokens: words.length },
    });
    event({ type: "message_stop" });
    send({
      type: "assistant",
      message: {
        id,
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text }],
        usage,
      },
      parent_tool_use_id: null,
      uuid: randomUUID(),
      session_id: sessionId,
    });
    result("success", text);
    turn = undefined;
  };
  step();
}

const textOf = (content) =>
  typeof content === "string"
    ? content
    : content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("\n");

const lines = createInterface({ input: process.stdin });
lines.on("line", (line) => {
  if (!line.trim()) return;
  const message = JSON.parse(line);
  if (message.type === "user") {
    const text = textOf(message.message.content);
    log("user", { text, model, permissionMode });
    if (message.shouldQuery !== false) reply(text);
    return;
  }
  if (message.type !== "control_request") return;
  const { request_id: id, request } = message;
  log("request", { subtype: request.subtype, request });
  switch (request.subtype) {
    case "initialize":
      return respond(id, {
        commands: [],
        agents: [],
        output_style: "default",
        available_output_styles: ["default"],
        models,
        account: { email, subscriptionType: "max" },
      });
    case "set_model":
      model = request.model ?? model;
      return respond(id, {});
    case "set_permission_mode":
      permissionMode = request.mode;
      return respond(id, {});
    case "interrupt": {
      // Like Claude Code: the receipt first, then the interrupted turn's result.
      const stopped = turn;
      turn = undefined;
      if (stopped) stopped.stopped = true;
      respond(id, { still_queued: [] });
      if (stopped) result("error_during_execution", "Request interrupted by user");
      return;
    }
    case "apply_flag_settings":
    case "set_max_thinking_tokens":
      return respond(id, {});
    default:
      return send({
        type: "control_response",
        response: {
          subtype: "error",
          request_id: id,
          error: `fake claude: ${request.subtype} is not supported`,
        },
      });
  }
});
lines.on("close", () => {
  log("exit");
  process.exit(0);
});
