import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { AgentDesktopClient, ComputerEngineError } from "./agentDesktopClient.ts";

const dirs: string[] = [];
const clients: AgentDesktopClient[] = [];

afterEach(() => {
  for (const client of clients.splice(0)) client.stop();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * A stand-in `agent-desktop mcp`: it records how it was started, answers MCP initialize, and
 * answers tools/call with an envelope. `desktop_slow` never answers until it is cancelled.
 */
const FAKE = String.raw`
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";
const log = process.env.FAKE_LOG;
appendFileSync(log, JSON.stringify({ start: process.argv.slice(2), home: process.env.AGENT_DESKTOP_HOME, secret: process.env.DJL_AUTH_TOKEN ?? null }) + "\n");
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (message.method === "initialize" && process.env.FAKE_HANG_INIT) continue;
  if (message.method === "initialize") send({ id: message.id, result: { capabilities: { tools: {} }, serverInfo: { name: "agent-desktop", version: "1.4.0" } } });
  if (message.method === "notifications/cancelled") appendFileSync(log, JSON.stringify({ cancelled: message.params.requestId }) + "\n");
  if (message.method !== "tools/call") continue;
  const { name, arguments: args } = message.params;
  appendFileSync(log, JSON.stringify({ call: name, args }) + "\n");
  if (name === "desktop_slow") continue;
  if (name === "desktop_crash") process.exit(3);
  if (name === "desktop_screenshot") { send({ id: message.id, result: { content: [{ type: "text", text: JSON.stringify({ ok: true, data: { format: "png" } }) }, { type: "image", data: "aGk=", mimeType: "image/png" }] } }); continue; }
  if (name === "desktop_plain") { send({ id: message.id, result: { content: [{ type: "text", text: "rejected before running" }], isError: true } }); continue; }
  const envelope = name === "desktop_fail"
    ? { version: "2.7", ok: false, command: "fail", error: { code: "STALE_REF", message: "gone", disposition: { delivery: "not_delivered", retry: "safe" } } }
    : { version: "2.7", ok: true, command: name, data: { echo: args } };
  send({ id: message.id, result: { content: [{ type: "text", text: JSON.stringify(envelope) }], isError: !envelope.ok } });
}
`;

function fakeEngine(
  extraEnv: Record<string, string> = {},
  startTimeoutMs?: number,
  traceFile?: string,
) {
  const dir = mkdtempSync(path.join(tmpdir(), "djl-agent-desktop-"));
  dirs.push(dir);
  const script = path.join(dir, "fake.mjs");
  writeFileSync(script, FAKE);
  const binary = path.join(dir, "agent-desktop");
  writeFileSync(binary, `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
  chmodSync(binary, 0o755);
  const log = path.join(dir, "log.jsonl");
  writeFileSync(log, "");
  const read = () =>
    readFileSync(log, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  const client = new AgentDesktopClient({
    binaryPath: binary,
    home: path.join(dir, "home"),
    env: { PATH: process.env.PATH, FAKE_LOG: log, DJL_AUTH_TOKEN: "secret", ...extraEnv },
    ...(startTimeoutMs ? { startTimeoutMs } : {}),
    ...(traceFile ? { traceFile } : {}),
  });
  clients.push(client);
  return { client, read, home: path.join(dir, "home") };
}

describe("AgentDesktopClient", () => {
  it("asks the engine to trace its progress, and reports whether it runs and which version", async () => {
    const trace = path.join(tmpdir(), "djl-progress.jsonl");
    const { client, read } = fakeEngine({}, undefined, trace);
    expect(client.running()).toBe(false);
    expect(client.version()).toBeNull();
    await client.call("desktop_list_apps", {});
    expect(read().find((entry) => "start" in entry)?.start).toEqual([`--trace=${trace}`, "mcp"]);
    expect(client.running()).toBe(true);
    expect(client.version()).toBe("1.4.0");
    client.stop();
    expect(client.running()).toBe(false);
  });

  it("creates the trace file's folder first: the engine opens the file once and never creates it", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "djl-agent-desktop-trace-"));
    dirs.push(root);
    const trace = path.join(root, "agent-desktop", "progress.jsonl");
    const { client } = fakeEngine({}, undefined, trace);
    await client.call("desktop_list_apps", {});
    expect(existsSync(path.dirname(trace))).toBe(true);
  });

  it("starts lazily, headless only, with its own state folder and no DJL secrets", async () => {
    const { client, read, home } = fakeEngine();
    expect(read()).toEqual([]);
    const result = await client.call("desktop_snapshot", { app: "Notes" });
    expect(result).toMatchObject({ ok: true, data: { echo: { app: "Notes" } } });
    await client.call("desktop_click", { ref_id: "@s1:e1" });
    const starts = read().filter((entry) => "start" in entry);
    // One long-lived child, started with exactly `mcp`: never --headed.
    expect(starts).toEqual([{ start: ["mcp"], home, secret: null }]);
  });

  it("returns the engine's error envelope and maps plain-text refusals", async () => {
    const { client } = fakeEngine();
    expect(await client.call("desktop_fail", {})).toMatchObject({
      ok: false,
      error: { code: "STALE_REF", disposition: { delivery: "not_delivered", retry: "safe" } },
    });
    expect(await client.call("desktop_plain", {})).toMatchObject({
      ok: false,
      error: { code: "ENGINE_REFUSED", message: "rejected before running" },
    });
  });

  it("hands back a screenshot's image block", async () => {
    const { client } = fakeEngine();
    expect(await client.call("desktop_screenshot", {})).toMatchObject({
      ok: true,
      image: { data: "aGk=", mimeType: "image/png" },
    });
  });

  it("cancels a call in flight and keeps serving", async () => {
    const { client, read } = fakeEngine();
    const controller = new AbortController();
    const slow = client.call("desktop_slow", {}, { signal: controller.signal });
    // Abort once the engine has the call, however long a loaded machine takes to start it.
    while (!read().some((entry) => entry.call === "desktop_slow"))
      await new Promise((resolve) => setTimeout(resolve, 20));
    controller.abort();
    await expect(slow).rejects.toThrow(/cancelled/i);
    await expect(client.call("desktop_version", {})).resolves.toMatchObject({ ok: true });
    expect(read().some((entry) => "cancelled" in entry)).toBe(true);
  });

  it("times out a call that does not answer", async () => {
    const { client } = fakeEngine();
    await expect(client.call("desktop_slow", {}, { timeoutMs: 200 })).rejects.toThrow(/timed out/i);
  });

  it("restarts the engine after it exits", async () => {
    const { client, read } = fakeEngine();
    await expect(client.call("desktop_crash", {})).rejects.toThrow(/stopped/i);
    await expect(client.call("desktop_version", {})).resolves.toMatchObject({ ok: true });
    expect(read().filter((entry) => "start" in entry)).toHaveLength(2);
  });

  it("gives up on an engine that never finishes starting, as not installed", async () => {
    const { client } = fakeEngine({ FAKE_HANG_INIT: "1" }, 300);
    const failed = await client.call("desktop_version", {}).catch((error: unknown) => error);
    expect(failed).toBeInstanceOf(ComputerEngineError);
    expect((failed as ComputerEngineError).kind).toBe("not_installed");
  });

  it("reports an engine that cannot run as not installed", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "djl-agent-desktop-"));
    dirs.push(dir);
    const binary = path.join(dir, "agent-desktop");
    writeFileSync(binary, "not a program");
    const client = new AgentDesktopClient({ binaryPath: binary, home: dir });
    clients.push(client);
    const failed = await client.call("desktop_version", {}).catch((error: unknown) => error);
    expect((failed as ComputerEngineError).kind).toBe("not_installed");
  });

  it("reports a missing engine without starting anything", async () => {
    const client = new AgentDesktopClient({ binaryPath: undefined, home: tmpdir() });
    await expect(client.call("desktop_version", {})).rejects.toThrow(/not installed/i);
  });
});
