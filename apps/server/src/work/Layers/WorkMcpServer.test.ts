import { ComputerService } from "../../computer/Services/ComputerService";
import { ComputerManager } from "../../computer/ComputerManager";
import { FakeComputerBackend } from "../../computer/FakeComputerBackend";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { ProjectId, ThreadId } from "@djl/contracts";
import { Effect, Exit, ManagedRuntime, Scope, Layer } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WorkMcpServer } from "../Services/WorkMcpServer.ts";
import { attachmentIdForContentHash } from "../../streamingAttachmentUpload.ts";
import { WorkMcpServerLive } from "./WorkMcpServer.ts";
import { registerAutomationRunReporter } from "../../automation/runResultReporter.ts";
import { registerBotApprovalRequester } from "../../bots/botApprovalRequester.ts";
import { registerBotHandoff } from "../../bots/botHandoff.ts";

const roots: string[] = [];

function makeRoot(): string {
  const root = mkdtempSync(path.join(tmpdir(), "djl-work-mcp-"));
  roots.push(root);
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

async function rpc(
  registration: { url: string; bearerToken: string },
  body: Record<string, unknown>,
  token = registration.bearerToken,
  extraHeaders: Readonly<Record<string, string>> = {},
) {
  return fetch(registration.url, {
    method: "POST",
    headers: {
      ...extraHeaders,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(body),
  });
}

describe("WorkMcpServer", () => {
  it("asks for an approval from the calling chat and has no tool that answers one", async () => {
    const runtime = ManagedRuntime.make(WorkMcpServerLive);
    const asked: Array<{ threadId: string; title: string; kind: string }> = [];
    const unregister = registerBotApprovalRequester(async (threadId, request) => {
      if (threadId !== "thread-bot") throw new Error("Approvals are only for a bot's chat.");
      asked.push({ threadId, title: request.title, kind: request.kind });
      return {
        id: "approval-1" as never,
        botId: "bot-1" as never,
        threadId,
        ...request,
        status: "pending",
        createdAt: "2026-12-02T10:00:00.000Z",
        resolvedAt: null,
        finalBody: null,
      };
    });
    try {
      const server = await runtime.runPromise(Effect.service(WorkMcpServer));
      const register = (threadId: string) =>
        runtime.runPromise(
          server.registerSession({
            threadId: ThreadId.makeUnsafe(threadId),
            projectId: ProjectId.makeUnsafe("project-1"),
            authorizedRoot: makeRoot(),
          }),
        );
      const bot = await register("thread-bot");
      const other = await register("thread-other");
      const call = async (
        registration: { url: string; bearerToken: string },
        args: Record<string, unknown>,
      ) =>
        (await (
          await rpc(registration, {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "djl_request_approval", arguments: args },
          })
        ).json()) as { result: { isError?: boolean; content: Array<{ text: string }> } };

      const listed = (await (
        await rpc(bot, { jsonrpc: "2.0", id: 1, method: "tools/list" })
      ).json()) as { result: { tools: Array<{ name: string }> } };
      const names = listed.result.tools.map((tool) => tool.name);
      expect(names).toContain("djl_request_approval");
      // Only the person answers: no tool approves, resolves or skips a draft.
      expect(names.filter((name) => /approv|resolve|skip/.test(name))).toEqual([
        "djl_request_approval",
      ]);

      const requested = await call(bot, {
        kind: "email",
        title: "Reply to Dana",
        body: "Hi Dana",
        recipient: "dana@example.com",
      });
      expect(requested.result.isError).toBe(false);
      expect(requested.result.content[0]?.text).toMatch(/Waiting for your owner's yes/);
      expect(asked).toEqual([{ threadId: "thread-bot", title: "Reply to Dana", kind: "email" }]);

      const elsewhere = await call(other, { title: "x", body: "y" });
      expect(elsewhere.result.isError).toBe(true);
      expect(elsewhere.result.content[0]?.text).toMatch(/only for a bot's chat/);

      const badInput = await call(bot, { title: "No body" });
      expect(badInput.result.isError).toBe(true);
      expect(asked).toHaveLength(1);
    } finally {
      unregister();
      await runtime.dispose();
    }
  });

  it("hands a task to another bot from the calling chat, with plain errors", async () => {
    const runtime = ManagedRuntime.make(WorkMcpServerLive);
    const handed: Array<{ threadId: string; bot: string; task: string }> = [];
    const unregister = registerBotHandoff(async (threadId, request) => {
      if (threadId !== "thread-bot") throw new Error("Handing off is only for a bot's chat.");
      handed.push({ threadId, ...request });
      return { botId: "bot-2", botName: "Writer", threadId: "thread-writer" };
    });
    try {
      const server = await runtime.runPromise(Effect.service(WorkMcpServer));
      const register = (threadId: string) =>
        runtime.runPromise(
          server.registerSession({
            threadId: ThreadId.makeUnsafe(threadId),
            projectId: ProjectId.makeUnsafe("project-1"),
            authorizedRoot: makeRoot(),
          }),
        );
      const bot = await register("thread-bot");
      const other = await register("thread-other");
      const call = async (
        registration: { url: string; bearerToken: string },
        args: Record<string, unknown>,
      ) =>
        (await (
          await rpc(registration, {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "djl_hand_off", arguments: args },
          })
        ).json()) as { result: { isError?: boolean; content: Array<{ text: string }> } };

      const listed = (await (
        await rpc(bot, { jsonrpc: "2.0", id: 1, method: "tools/list" })
      ).json()) as { result: { tools: Array<{ name: string }> } };
      expect(listed.result.tools.map((tool) => tool.name)).toContain("djl_hand_off");

      const done = await call(bot, { bot: "Writer", task: "Write a post." });
      expect(done.result.isError).toBe(false);
      expect(done.result.content[0]?.text).toContain('"threadId": "thread-writer"');
      expect(handed).toEqual([{ threadId: "thread-bot", bot: "Writer", task: "Write a post." }]);

      const elsewhere = await call(other, { bot: "Writer", task: "Write a post." });
      expect(elsewhere.result.isError).toBe(true);
      expect(elsewhere.result.content[0]?.text).toMatch(/only for a bot's chat/);

      const noTask = await call(bot, { bot: "Writer" });
      expect(noTask.result.isError).toBe(true);
      expect(handed).toHaveLength(1);
    } finally {
      unregister();
      await runtime.dispose();
    }
  });

  it("records a routine result for the calling chat only, with plain errors", async () => {
    const runtime = ManagedRuntime.make(WorkMcpServerLive);
    const reports: Array<{ threadId: string; headline: string; severity: string }> = [];
    const unregister = registerAutomationRunReporter(async (threadId, report) => {
      if (threadId !== "thread-routine") throw new Error("No routine is running in this chat.");
      reports.push({ threadId, headline: report.headline, severity: report.severity });
    });
    try {
      const server = await runtime.runPromise(Effect.service(WorkMcpServer));
      const register = (threadId: string) =>
        runtime.runPromise(
          server.registerSession({
            threadId: ThreadId.makeUnsafe(threadId),
            projectId: ProjectId.makeUnsafe("project-1"),
            authorizedRoot: makeRoot(),
          }),
        );
      const routine = await register("thread-routine");
      const other = await register("thread-other");
      const call = async (
        registration: { url: string; bearerToken: string },
        args: Record<string, unknown>,
      ) =>
        (await (
          await rpc(registration, {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "djl_report_result", arguments: args },
          })
        ).json()) as { result: { isError?: boolean; content: Array<{ text: string }> } };

      const listed = (await (
        await rpc(routine, { jsonrpc: "2.0", id: 1, method: "tools/list" })
      ).json()) as { result: { tools: Array<{ name: string }> } };
      expect(listed.result.tools.map((tool) => tool.name)).toContain("djl_report_result");

      const recorded = await call(routine, {
        headline: "3 new leads",
        summary: "Three leads came in.",
        metrics: [{ label: "New leads", value: 3 }],
        severity: "alert",
      });
      expect(recorded.result.isError).toBe(false);
      expect(reports).toEqual([
        { threadId: "thread-routine", headline: "3 new leads", severity: "error" },
      ]);

      const noRun = await call(other, { headline: "x", summary: "y" });
      expect(noRun.result.isError).toBe(true);
      expect(noRun.result.content[0]?.text).toMatch(/No routine is running/);

      const badInput = await call(routine, { summary: "no headline" });
      expect(badInput.result.isError).toBe(true);
      expect(badInput.result.content[0]?.text).toMatch(/headline/);
      expect(reports).toHaveLength(1);
    } finally {
      unregister();
      await runtime.dispose();
    }
  });

  it("authenticates sessions and exposes scoped Office tools over Streamable HTTP", async () => {
    const runtime = ManagedRuntime.make(WorkMcpServerLive);
    const scope = await Effect.runPromise(Scope.make("sequential"));
    try {
      const server = await runtime.runPromise(Effect.service(WorkMcpServer));
      await Effect.runPromise(server.start.pipe(Scope.provide(scope)));
      const firstRoot = makeRoot();
      const secondRoot = makeRoot();
      const attachmentsRoot = makeRoot();
      const firstAttachmentBytes = Buffer.from("First task attachment");
      const firstAttachmentHash = createHash("sha256").update(firstAttachmentBytes).digest("hex");
      const firstAttachmentId = attachmentIdForContentHash("thread-1", firstAttachmentHash);
      const firstAttachmentPath = path.join(attachmentsRoot, `${firstAttachmentId}.txt`);
      writeFileSync(firstAttachmentPath, firstAttachmentBytes);
      const first = await runtime.runPromise(
        server.registerSession({
          threadId: ThreadId.makeUnsafe("thread-1"),
          projectId: ProjectId.makeUnsafe("project-1"),
          authorizedRoot: firstRoot,
          attachmentsRoot,
        }),
      );
      const second = await runtime.runPromise(
        server.registerSession({
          threadId: ThreadId.makeUnsafe("thread-2"),
          projectId: ProjectId.makeUnsafe("project-2"),
          authorizedRoot: secondRoot,
          attachmentsRoot,
        }),
      );

      const unauthorized = await rpc(
        first,
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
        },
        "wrong-token",
      );
      expect(unauthorized.status).toBe(401);

      const initialized = await rpc(first, {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-03-26" },
      });
      expect(initialized.status).toBe(200);
      await expect(initialized.json()).resolves.toMatchObject({
        result: {
          protocolVersion: "2025-03-26",
          capabilities: { tools: { listChanged: false } },
        },
      });

      const optionalEventStream = await fetch(first.url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${first.bearerToken}`,
          Accept: "text/event-stream",
        },
      });
      expect(optionalEventStream.status).toBe(405);

      const listed = await rpc(first, { jsonrpc: "2.0", id: 2, method: "tools/list" });
      const listedBody = (await listed.json()) as {
        result: {
          tools: Array<{
            name: string;
            inputSchema: { type?: string };
            _meta: { "djl/tool-classification": string };
          }>;
        };
      };
      for (const tool of listedBody.result.tools) {
        expect(tool.inputSchema.type).toBe("object");
      }
      expect(listedBody.result.tools.map((tool) => tool.name)).toContain("djl_create_document");
      expect(listedBody.result.tools.map((tool) => tool.name)).toContain("djl_system_info");
      expect(listedBody.result.tools.map((tool) => tool.name)).toContain("djl_modify_office_copy");
      expect(listedBody.result.tools.map((tool) => tool.name)).toContain("djl_compare_pdfs");
      expect(
        listedBody.result.tools.find((tool) => tool.name === "djl_modify_office_copy")?._meta[
          "djl/tool-classification"
        ],
      ).toBe("modify-copy");

      const systemInfo = await rpc(first, {
        jsonrpc: "2.0",
        id: 29,
        method: "tools/call",
        params: { name: "djl_system_info", arguments: {} },
      });
      await expect(systemInfo.json()).resolves.toMatchObject({
        result: {
          isError: false,
          structuredContent: {
            os: { platform: expect.any(String), release: expect.any(String) },
            memory: { totalBytes: expect.any(Number), totalGiB: expect.any(Number) },
            cpu: { model: expect.any(String), logicalCores: expect.any(Number) },
            disk: {
              freeBytes: expect.any(Number),
              freeGiB: expect.any(Number),
              totalBytes: expect.any(Number),
              totalGiB: expect.any(Number),
            },
            collectedAt: expect.any(String),
          },
        },
      });

      const created = await rpc(first, {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "djl_create_document",
          arguments: {
            format: "pdf",
            name: "mcp-report",
            title: "MCP Report",
            paragraphs: ["Created through the scoped tool server."],
          },
        },
      });
      const createdBody = (await created.json()) as {
        result: { isError: boolean; structuredContent: { path: string } };
      };
      expect(createdBody.result.isError).toBe(false);
      expect(createdBody.result.structuredContent.path).toMatch(/^Deliverables\//);
      expect(JSON.stringify(createdBody)).not.toContain(realpathSync(firstRoot));
      expect(
        readFileSync(path.join(firstRoot, createdBody.result.structuredContent.path))
          .subarray(0, 4)
          .toString(),
      ).toBe("%PDF");

      const prefixedDocumentRead = await rpc(first, {
        jsonrpc: "2.0",
        id: 301,
        method: "tools/call",
        params: {
          name: "djl_read_document",
          arguments: { path: `Read ${createdBody.result.structuredContent.path}` },
        },
      });
      await expect(prefixedDocumentRead.json()).resolves.toMatchObject({
        result: {
          isError: false,
          structuredContent: {
            blocks: [expect.objectContaining({ text: expect.stringContaining("MCP Report") })],
          },
        },
      });

      const createdWithoutName = await rpc(first, {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "djl_create_document",
          arguments: {
            format: "docx",
            title: "Small model report.docx",
            paragraphs: ["The filename was derived safely."],
          },
        },
      });
      await expect(createdWithoutName.json()).resolves.toMatchObject({
        result: {
          isError: false,
          structuredContent: {
            path: expect.stringMatching(/^Deliverables\/.+\.docx$/),
          },
        },
      });

      const readOwnAttachment = await rpc(first, {
        jsonrpc: "2.0",
        id: 30,
        method: "tools/call",
        params: {
          name: "djl_read_document",
          arguments: { path: firstAttachmentPath },
        },
      });
      await expect(readOwnAttachment.json()).resolves.toMatchObject({
        result: {
          isError: false,
          structuredContent: {
            blocks: [expect.objectContaining({ text: "First task attachment" })],
          },
        },
      });

      const createdDocx = await rpc(first, {
        jsonrpc: "2.0",
        id: 31,
        method: "tools/call",
        params: {
          name: "djl_create_document",
          arguments: {
            format: "docx",
            name: "client-brief",
            title: "Client brief",
            paragraphs: ["Send on Monday."],
          },
        },
      });
      const createdDocxBody = (await createdDocx.json()) as {
        result: { isError: boolean; structuredContent: { path: string } };
      };
      const modifiedDocx = await rpc(first, {
        jsonrpc: "2.0",
        id: 32,
        method: "tools/call",
        params: {
          name: "djl_modify_office_copy",
          arguments: {
            inputPath: createdDocxBody.result.structuredContent.path,
            name: "client-brief",
            replacements: [{ find: "Monday", replace: "Friday" }],
          },
        },
      });
      await expect(modifiedDocx.json()).resolves.toMatchObject({
        result: {
          isError: false,
          structuredContent: { format: "docx", replacementsApplied: 1 },
        },
      });

      const isolation = await rpc(second, {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "djl_read_document",
          arguments: { path: createdBody.result.structuredContent.path },
        },
      });
      await expect(isolation.json()).resolves.toMatchObject({
        result: { isError: true },
      });
      const attachmentIsolation = await rpc(second, {
        jsonrpc: "2.0",
        id: 41,
        method: "tools/call",
        params: {
          name: "djl_read_document",
          arguments: { path: firstAttachmentPath },
        },
      });
      await expect(attachmentIsolation.json()).resolves.toMatchObject({
        result: { isError: true },
      });

      await runtime.runPromise(server.unregisterSession(first.bearerToken));
      expect((await rpc(first, { jsonrpc: "2.0", id: 5, method: "ping" })).status).toBe(401);
    } finally {
      await Effect.runPromise(Scope.close(scope, Exit.void));
      await runtime.dispose();
    }
  });
});

it("exposes the replacement catalog only to its admitted MCP turn and refuses legacy fallback", async () => {
  vi.stubEnv("DJL_COMPUTER_ENGINE", "cua");
  const manager = new ComputerManager({ backend: new FakeComputerBackend() });
  const runtime = ManagedRuntime.make(
    WorkMcpServerLive.pipe(
      Layer.provide(
        Layer.succeed(ComputerService, {
          supported: true,
          availability: { kind: "available", backend: "fake" },
          manager,
        }),
      ),
    ),
  );
  try {
    const server = await runtime.runPromise(Effect.service(WorkMcpServer));
    const first = await runtime.runPromise(
      server.registerSession({
        threadId: ThreadId.makeUnsafe("cua-first"),
        authorizedRoot: makeRoot(),
      }),
    );
    const second = await runtime.runPromise(
      server.registerSession({
        threadId: ThreadId.makeUnsafe("cua-second"),
        authorizedRoot: makeRoot(),
      }),
    );
    const names = async (registration: typeof first) => {
      const body = (await (
        await rpc(
          registration,
          { jsonrpc: "2.0", id: 1, method: "tools/list" },
          registration.bearerToken,
          registration.computer?.requestHeaders() ?? {},
        )
      ).json()) as { result: { tools: { name: string }[] } };
      return body.result.tools.map((tool) => tool.name);
    };
    expect((await names(first)).some((name) => name.startsWith("computer_"))).toBe(false);
    const firstComputerTurn = await first.computer!.begin({
      mode: "request",
      generation: 0,
      explicitInvocation: true,
    });
    expect(await names(first)).toContain("computer_get_state");
    expect(await names(first)).not.toContain("djl_computer_action");
    expect((await names(second)).some((name) => name.startsWith("computer_"))).toBe(false);
    const legacy = await rpc(first, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "djl_computer_open",
        arguments: { target: { bundleId: "dev.djl.fixture", pid: 123, windowId: 12 } },
      },
    });
    expect(await legacy.json()).toMatchObject({ result: { isError: true } });
    await first.computer!.begin({ mode: "request", generation: 0, explicitInvocation: true });
    const lateOldTurn = await rpc(
      first,
      {
        jsonrpc: "2.0",
        id: 31,
        method: "tools/call",
        params: { name: "computer_list_windows", arguments: {} },
      },
      first.bearerToken,
      { "x-djl-computer-turn": firstComputerTurn! },
    );
    expect(await lateOldTurn.json()).toMatchObject({ result: { isError: true } });
    await manager.setControlEnabled("cua-first", false);
    const stopped = await rpc(first, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "computer_list_windows", arguments: {} },
    });
    expect(await stopped.json()).toMatchObject({ result: { isError: true } });
    await first.computer!.begin({ mode: "request", generation: 0, explicitInvocation: true });
    expect((await names(first)).some((name) => name.startsWith("computer_"))).toBe(false);
  } finally {
    await runtime.dispose();
    await manager.dispose();
    vi.unstubAllEnvs();
  }
});

describe("agent-desktop computer use", () => {
  // A stand-in `agent-desktop mcp` that knows one app and one window.
  const FAKE_ENGINE = String.raw`
import { createInterface } from "node:readline";
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
const envelope = (name) => name === "desktop_list_apps"
  ? { ok: true, data: { apps: [{ name: "Notes", bundle_id: "com.apple.Notes", pid: 4242, presentation: "foreground" }] } }
  : { ok: true, data: { app: "Notes", complete: true, snapshot_id: "s1", window: { id: "w-1", title: "Shopping" },
      tree: { role: "window", children: [{ role: "button", name: "Add", ref_id: "@s1:e1" }] } } };
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (message.method === "initialize") send({ id: message.id, result: {} });
  if (message.method === "tools/call")
    send({ id: message.id, result: { content: [{ type: "text", text: JSON.stringify(envelope(message.params.name)) }] } });
}
`;
  const fakeEngine = () => {
    const root = makeRoot();
    writeFileSync(path.join(root, "fake.mjs"), FAKE_ENGINE);
    const binary = path.join(root, "agent-desktop");
    writeFileSync(
      binary,
      `#!/bin/sh\nexec "${process.execPath}" "${path.join(root, "fake.mjs")}" "$@"\n`,
    );
    chmodSync(binary, 0o755);
    return binary;
  };
  const list = async (registration: { url: string; bearerToken: string }) =>
    (
      (await (await rpc(registration, { jsonrpc: "2.0", id: 1, method: "tools/list" })).json()) as {
        result: { tools: Array<{ name: string }> };
      }
    ).result.tools.map((tool) => tool.name);
  const call = async (
    registration: { url: string; bearerToken: string },
    name: string,
    args: Record<string, unknown>,
  ) =>
    (
      (await (
        await rpc(registration, {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name, arguments: args },
        })
      ).json()) as { result: { isError: boolean; content: Array<{ text: string }> } }
    ).result;

  it.skipIf(process.platform !== "darwin")(
    "replaces the old computer tools by default and asks once per app per chat",
    async () => {
      vi.stubEnv("DJL_AGENT_DESKTOP_PATH", fakeEngine());
      const runtime = ManagedRuntime.make(WorkMcpServerLive);
      try {
        const server = await runtime.runPromise(Effect.service(WorkMcpServer));
        const asked: Array<{ tool: string; arguments: Record<string, unknown> }> = [];
        const registration = await runtime.runPromise(
          server.registerSession({
            threadId: ThreadId.makeUnsafe("computer-chat"),
            authorizedRoot: makeRoot(),
            requestComputerApproval: async (request) => {
              asked.push({ tool: request.tool, arguments: request.arguments });
              return "acceptForSession";
            },
          }),
        );
        const names = await list(registration);
        expect(names.filter((name) => name.startsWith("computer_"))).toEqual([
          "computer_apps",
          "computer_observe",
          "computer_act",
          "computer_screenshot",
        ]);
        expect(names.some((name) => name.startsWith("djl_computer_"))).toBe(false);
        expect(registration.stopComputer).toBeTypeOf("function");

        const first = await call(registration, "computer_observe", { app: "Notes" });
        expect(first.isError).toBe(false);
        expect(first.content[0]?.text).toContain('button "Add" [e1]');
        await call(registration, "computer_observe", { app: "Notes" });
        expect(asked).toEqual([
          { tool: "computer_use", arguments: { app: "Notes", bundleId: "com.apple.Notes" } },
        ]);

        const old = await call(registration, "djl_computer_action", {});
        expect(old.isError).toBe(true);
        expect(old.content[0]?.text).toMatch(/computer_observe/);
      } finally {
        await runtime.dispose();
        vi.unstubAllEnvs();
      }
    },
  );

  it.skipIf(process.platform !== "darwin")(
    "offers no computer tools when the engine is not installed",
    async () => {
      vi.stubEnv("DJL_AGENT_DESKTOP_PATH", "");
      const runtime = ManagedRuntime.make(WorkMcpServerLive);
      try {
        const server = await runtime.runPromise(Effect.service(WorkMcpServer));
        const registration = await runtime.runPromise(
          server.registerSession({
            threadId: ThreadId.makeUnsafe("no-engine-chat"),
            authorizedRoot: makeRoot(),
          }),
        );
        const names = await list(registration);
        expect(names.filter((name) => name.includes("computer_"))).toEqual([]);
        expect(registration.stopComputer).toBeUndefined();
        const called = await call(registration, "computer_observe", { app: "Notes" });
        expect(called.isError).toBe(true);
        expect(called.content[0]?.text).toMatch(/not installed/);
      } finally {
        await runtime.dispose();
        vi.unstubAllEnvs();
      }
    },
  );

  it("keeps the old engine selectable", async () => {
    vi.stubEnv("DJL_COMPUTER_ENGINE", "legacy");
    const runtime = ManagedRuntime.make(WorkMcpServerLive);
    try {
      const server = await runtime.runPromise(Effect.service(WorkMcpServer));
      const registration = await runtime.runPromise(
        server.registerSession({
          threadId: ThreadId.makeUnsafe("legacy-chat"),
          authorizedRoot: makeRoot(),
        }),
      );
      const names = await list(registration);
      expect(names).toContain("djl_computer_action");
      expect(names).not.toContain("computer_act");
      expect(registration.stopComputer).toBeUndefined();
    } finally {
      await runtime.dispose();
      vi.unstubAllEnvs();
    }
  });
});
