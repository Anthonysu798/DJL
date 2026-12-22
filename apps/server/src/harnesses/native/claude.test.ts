import { ThreadId } from "@djl/contracts";
import { describe, expect, it, onTestFinished, vi } from "vitest";
const state = vi.hoisted(() => ({
  options: undefined as Record<string, unknown> | undefined,
  closed: 0,
  resultError: "",
  multipleMessages: false,
  reportUsage: false,
  contextUsage: undefined as Record<string, unknown> | undefined,
  /** Holds Claude's /context answer until released. */
  contextUsageGate: undefined as Promise<void> | undefined,
  rateLimit: undefined as Record<string, unknown> | undefined,
  actualMode: "",
  permissionDenied: false,
  subagentText: false,
  messages: [] as unknown[],
  modes: [] as string[],
  flags: [] as Record<string, unknown>[],
  // Replaces the canned reply to one prompt message when it returns a list.
  script: undefined as ((message: Record<string, unknown>) => unknown[] | undefined) | undefined,
  commands: [] as unknown[],
  hookSourceQueries: [] as unknown[],
  mcpStatus: [] as unknown[],
  /** Resolved by the runtime's interrupt; a `{ waitForInterrupt: true }` script step waits on it. */
  interrupted: undefined as ReturnType<typeof Promise.withResolvers<void>> | undefined,
}));
vi.mock("./claudeExecutable", () => ({ resolveClaudeExecutable: async () => "/resolved/claude" }));
vi.mock("./claudeStartupHooks", () => ({
  claudeSessionStartHookSources: async (query: unknown) => {
    state.hookSourceQueries.push(query);
    return [{ source: "settings" }, { source: "plugin", name: "stripe" }];
  },
}));
vi.mock("@anthropic-ai/claude-agent-sdk", () => ({
  query: ({
    prompt,
    options,
  }: {
    prompt: AsyncIterable<unknown>;
    options: Record<string, unknown>;
  }) => {
    state.options = options;
    const iterator = (async function* () {
      for await (const message of prompt) {
        state.messages.push(message);
        const scripted = state.script?.(message as Record<string, unknown>);
        if (scripted) {
          for (const reply of scripted) {
            if ((reply as { waitForInterrupt?: boolean }).waitForInterrupt) {
              await state.interrupted?.promise;
              continue;
            }
            const delayMs = (reply as { delayMs?: number }).delayMs;
            if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
            yield reply;
          }
          continue;
        }
        if (state.subagentText)
          for (const event of [
            { type: "message_start", message: { id: "subagent-message" } },
            { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "sub" } },
          ])
            yield { type: "stream_event", parent_tool_use_id: "tool-1", event };
        if (state.permissionDenied)
          yield {
            type: "system",
            subtype: "permission_denied",
            tool_name: "Bash",
            tool_use_id: "denied",
            decision_reason_type: "classifier",
            decision_reason: "Outside approved scope",
            message: "Tool denied",
          };
        if (state.rateLimit)
          yield {
            type: "rate_limit_event",
            rate_limit_info: state.rateLimit,
            uuid: "rate-limit-uuid",
            session_id: "claude-session",
          };
        if (state.actualMode)
          yield { type: "system", subtype: "init", permissionMode: state.actualMode };
        if (state.reportUsage)
          yield {
            type: "stream_event",
            event: {
              type: "message_start",
              message: {
                id: "usage-message",
                model: "claude-fable-5-1",
                usage: {
                  input_tokens: 100,
                  cache_read_input_tokens: 8000,
                  cache_creation_input_tokens: 2000,
                  output_tokens: 0,
                },
              },
            },
          };
        if (state.reportUsage)
          yield {
            type: "stream_event",
            event: { type: "message_delta", usage: { output_tokens: 400 } },
          };
        yield {
          type: "stream_event",
          event: {
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text: "native response" },
          },
        };
        if (state.multipleMessages) {
          yield {
            type: "stream_event",
            event: { type: "message_start", message: { id: "second-native-message" } },
          };
          for (const text of ["second ", "message"])
            yield {
              type: "stream_event",
              event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
            };
        }
        yield {
          type: "assistant",
          message: {
            content: [
              { type: "tool_use", id: "tool-1", name: "Read", input: { file_path: "/tmp/file" } },
            ],
          },
        };
        yield {
          type: "user",
          message: { content: [{ type: "tool_result", tool_use_id: "tool-1", content: "result" }] },
        };
        yield {
          type: "result",
          subtype: "success",
          is_error: Boolean(state.resultError),
          result: state.resultError,
          ...(state.reportUsage
            ? {
                modelUsage: { "claude-fable-5-1": { contextWindow: 1000000, inputTokens: 999999 } },
              }
            : {}),
        };
      }
    })();
    return Object.assign(iterator, {
      initializationResult: async () => ({}),
      setPermissionMode: async (mode: string) => {
        state.modes.push(mode);
      },
      setModel: async () => {},
      applyFlagSettings: async (settings: Record<string, unknown>) => {
        state.flags.push(settings);
      },
      supportedModels: async () => [{ value: "native", displayName: "Native" }],
      supportedCommands: async () => state.commands,
      mcpServerStatus: async () => state.mcpStatus,
      getContextUsage: async () => {
        await state.contextUsageGate;
        if (!state.contextUsage) throw new Error("unsupported");
        return state.contextUsage;
      },
      interrupt: async () => {
        state.interrupted?.resolve();
      },
      close: () => {
        state.closed++;
      },
    });
  },
}));
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UnusableSavedSessionError } from "../../provider/Errors";
import { buildClaudeBackendEnv } from "../../codingPlans/backend";
import {
  claudeWatchdog,
  createClaudeDriver,
  createClaudeDriverWithBackends,
  createGroupMemberClaudeDriver,
} from "./claude";
import type { NativeSink } from "./types";
import { clearRuntimeModels, rememberRuntimeModels } from "@djl/shared/model";
const input = {
  threadId: ThreadId.makeUnsafe("claude-test"),
  cwd: "/tmp",
  runtimeMode: "approval-required" as const,
};

describe("fresh Claude SDK bridge", () => {
  it("starts a model only Claude Code knows at High when no effort is chosen", async () => {
    let driver: Awaited<ReturnType<typeof createClaudeDriver>> | undefined;
    try {
      // Claude Code reports the levels but no default; High is the fallback when it offers High.
      rememberRuntimeModels("claudeAgent", [
        {
          slug: "claude-opus-6",
          name: "Opus 6",
          supportedReasoningEfforts: ["low", "medium", "high", "xhigh", "max"].map((value) => ({
            value,
          })),
        },
      ]);
      driver = await createClaudeDriver(
        { ...input, modelSelection: { provider: "claudeAgent", model: "claude-opus-6" } },
        { emit: () => {}, request: async () => "cancel", fail: () => {} },
      );
      expect(state.options?.effort).toBe("high");
    } finally {
      driver?.close();
      clearRuntimeModels();
    }
  });

  it("hands connected plugins to Claude as http servers behind the gateway bearer", async () => {
    const sink = { emit: () => {}, request: async () => "cancel" as const, fail: () => {} };
    const driver = await createClaudeDriver(input, sink, undefined, {
      bearerToken: "plugin-session-token",
      servers: [{ name: "djl_linear", url: "http://127.0.0.1:23456/mcp/linear" }],
    });
    try {
      expect(state.options?.mcpServers).toEqual({
        djl_linear: {
          type: "http",
          url: "http://127.0.0.1:23456/mcp/linear",
          headers: { Authorization: "Bearer plugin-session-token" },
        },
      });
    } finally {
      driver.close();
    }
    const plain = await createClaudeDriver(input, sink);
    try {
      expect(state.options?.mcpServers).toBeUndefined();
    } finally {
      plain.close();
    }
  });

  it("sends a group member's file and shell tools to approval even when settings allow them", async () => {
    type Hook = (input: { hook_event_name: string; tool_name: string }) => Promise<unknown>;
    const sink = { emit: () => {}, request: async () => "cancel" as const, fail: () => {} };
    const member = await createGroupMemberClaudeDriver(input, sink);
    try {
      const hooks = state.options?.hooks as { PreToolUse: { hooks: Hook[] }[] };
      const decide = (tool: string) =>
        hooks.PreToolUse[0]!.hooks[0]!({ hook_event_name: "PreToolUse", tool_name: tool });
      for (const tool of [
        "Read",
        "Glob",
        "Grep",
        "Edit",
        "Write",
        "MultiEdit",
        "NotebookEdit",
        "Bash",
      ])
        expect(await decide(tool)).toEqual({
          hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask" },
        });
      expect(await decide("TodoWrite")).toEqual({});
    } finally {
      member.close();
    }
    const plain = await createClaudeDriver(input, sink);
    try {
      expect(state.options?.hooks).toBeUndefined();
    } finally {
      plain.close();
    }
  });
  it("ends a turn without waiting for Claude's context breakdown, which follows for the chat", async () => {
    state.reportUsage = true;
    state.contextUsage = {
      totalTokens: 54_700,
      maxTokens: 967_000,
      rawMaxTokens: 1_000_000,
      categories: [
        { name: "Messages", tokens: 22_000, color: "x" },
        { name: "MCP tools", tokens: 132_500, color: "x", isDeferred: true },
      ],
    };
    let release!: () => void;
    state.contextUsageGate = new Promise((resolve) => {
      release = resolve;
    });
    const chatEvents: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, {
      emit: () => {},
      emitThreadEvent: (event) => chatEvents.push(event),
      request: async () => "cancel",
      fail: () => {},
    });
    try {
      // The turn is over before Claude answers /context.
      await driver.send({ threadId: input.threadId, input: "hello" });
      expect(chatEvents).toEqual([]);
      release();
      await vi.waitFor(() =>
        expect(chatEvents).toContainEqual({
          type: "thread.token-usage.updated",
          payload: {
            usage: expect.objectContaining({
              usedTokens: 54_700,
              maxTokens: 1_000_000,
              categories: [
                { name: "Messages", tokens: 22_000 },
                { name: "MCP tools", tokens: 132_500, deferred: true },
              ],
            }),
          },
        }),
      );
    } finally {
      release();
      state.contextUsageGate = undefined;
      state.reportUsage = false;
      state.contextUsage = undefined;
      driver.close();
    }
  });

  it("applies Ultracode at startup and reports the latest context including cache hits", async () => {
    state.reportUsage = true;
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(
      {
        ...input,
        modelSelection: {
          provider: "claudeAgent",
          model: "claude-fable-5-1",
          options: { effort: "ultracode" },
        },
      },
      { emit: (event) => events.push(event), request: async () => "cancel", fail: () => {} },
    );
    try {
      expect(state.options?.effort).toBe("xhigh");
      expect(state.options?.settings).toMatchObject({ ultracode: true, autoCompactWindow: 200000 });
      await driver.send({ threadId: input.threadId, input: "hello" });
      expect(events).toContainEqual({
        type: "thread.token-usage.updated",
        payload: {
          usage: expect.objectContaining({
            usedTokens: 10500,
            inputTokens: 10100,
            outputTokens: 400,
            maxTokens: 1000000,
          }),
        },
      });
    } finally {
      state.reportUsage = false;
      driver.close();
    }
  });

  it("forwards mid-turn subscription limits as the runtime rate-limit event", async () => {
    const info = {
      status: "allowed_warning",
      rateLimitType: "five_hour",
      utilization: 0.93,
      resetsAt: 4_102_444_800,
    };
    state.rateLimit = info;
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, {
      emit: (event) => events.push(event),
      request: async () => "cancel",
      fail: () => {},
    });
    try {
      await driver.send({ threadId: input.threadId, input: "hello" });
      // Same shape the old Claude adapter produced: the whole SDK message.
      expect(events).toContainEqual({
        type: "account.rate-limits.updated",
        payload: {
          rateLimits: {
            type: "rate_limit_event",
            rate_limit_info: info,
            uuid: "rate-limit-uuid",
            session_id: "claude-session",
          },
        },
      });
    } finally {
      state.rateLimit = undefined;
      driver.close();
    }
  });

  it.each(["low", "max"] as const)(
    "applies %s effort and changes compaction without restarting",
    async (effort) => {
      const driver = await createClaudeDriver(
        {
          ...input,
          modelSelection: {
            provider: "claudeAgent",
            model: "claude-fable-5-1",
            options: { effort },
          },
        },
        { emit: () => {}, request: async () => "cancel", fail: () => {} },
      );
      try {
        expect(state.options?.effort).toBe(effort);
        await driver.send({
          threadId: input.threadId,
          input: "hi",
          modelSelection: {
            provider: "claudeAgent",
            model: "claude-fable-5-1",
            options: { effort, autoCompactWindow: "1m" },
          },
        });
        expect(state.flags.at(-1)).toEqual({ autoCompactWindow: 1000000 });
      } finally {
        driver.close();
      }
    },
  );

  it.each([
    ["approval-required", "default"],
    ["full-access", "default"],
    ["accept-edits", "acceptEdits"],
    ["auto-approval", "auto"],
    ["bypass-permissions", "bypassPermissions"],
  ] as const)("maps %s to native %s without bypassing Auto", async (runtimeMode, mode) => {
    const driver = await createClaudeDriver(
      { ...input, runtimeMode },
      { emit: () => {}, request: async () => "cancel", fail: () => {} },
    );
    try {
      expect(state.options?.permissionMode).toBe(mode);
      expect(state.options?.allowDangerouslySkipPermissions === true).toBe(
        mode === "bypassPermissions",
      );
    } finally {
      driver.close();
    }
  });

  it("rejects native fallback instead of claiming Auto is active", async () => {
    state.actualMode = "default";
    const driver = await createClaudeDriver(
      { ...input, runtimeMode: "auto-approval" },
      { emit: () => {}, request: async () => "cancel", fail: () => {} },
    );
    try {
      await expect(driver.send({ threadId: input.threadId, input: "hi" })).rejects.toThrow(
        "permission mode auto is unavailable",
      );
    } finally {
      state.actualMode = "";
      driver.close();
    }
  });

  it("keeps questions interactive in bypass and restores the mode after Plan", async () => {
    const request = vi.fn(async (_type: string, _args: unknown) => ({ Color: ["Blue"] }));
    const driver = await createClaudeDriver(
      { ...input, runtimeMode: "bypass-permissions" },
      { emit: () => {}, request, fail: () => {} },
    );
    try {
      const callback = state.options!.canUseTool as (
        name: string,
        args: Record<string, unknown>,
        context: { toolUseID: string; signal: AbortSignal },
      ) => Promise<Record<string, unknown>>;
      expect(
        await callback(
          "AskUserQuestion",
          { questions: [] },
          { toolUseID: "question", signal: new AbortController().signal },
        ),
      ).toMatchObject({ behavior: "allow", updatedInput: { answers: { Color: "Blue" } } });
      expect(request.mock.calls[0]?.[0]).toBe("tool_user_input");
      await driver.send({ threadId: input.threadId, input: "plan", interactionMode: "plan" });
      expect(state.modes.at(-1)).toBe("plan");
      await driver.send({
        threadId: input.threadId,
        input: "continue",
        interactionMode: "default",
      });
      expect(state.modes.at(-1)).toBe("bypassPermissions");
    } finally {
      driver.close();
    }
  });

  it("preserves Claude classifier denials and their reasons", async () => {
    state.permissionDenied = true;
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(
      { ...input, runtimeMode: "auto-approval" },
      { emit: (event) => events.push(event), request: async () => "cancel", fail: () => {} },
    );
    try {
      await driver.send({ threadId: input.threadId, input: "hi" });
      expect(events).toContainEqual({
        type: "item.completed",
        itemId: "permission-denied",
        payload: expect.objectContaining({ status: "declined", detail: "Outside approved scope" }),
      });
    } finally {
      state.permissionDenied = false;
      driver.close();
    }
  });

  it("rejects a conflicting override instead of labeling default mode as Auto", async () => {
    await expect(
      createClaudeDriver(
        {
          ...input,
          runtimeMode: "auto-approval",
          providerOptions: { claudeAgent: { permissionMode: "default" } },
        },
        { emit: () => {}, request: async () => "cancel", fail: () => {} },
      ),
    ).rejects.toThrow("Conflicting Claude permission settings");
  });

  it("keeps separate native assistant messages distinct while retaining chunk identity", async () => {
    state.multipleMessages = true;
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, {
      emit: (event) => events.push(event),
      request: async () => "cancel",
      fail: () => {},
    });
    try {
      await driver.send({ threadId: input.threadId, input: "hello" });
      const deltas = events.filter((event) => event.type === "content.delta");
      expect(deltas).toHaveLength(3);
      expect(deltas[0]!.itemId).not.toBe(deltas[1]!.itemId);
      expect(deltas[1]!.itemId).toBe(deltas[2]!.itemId);
    } finally {
      driver.close();
      state.multipleMessages = false;
    }
  });

  it("keeps a subagent's text out of the main reply", async () => {
    state.subagentText = true;
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, {
      emit: (event) => events.push(event),
      request: async () => "cancel",
      fail: () => {},
    });
    try {
      await driver.send({ threadId: input.threadId, input: "hello" });
      const deltas = events.filter((event) => event.type === "content.delta");
      expect(deltas.map((event) => (event.payload as { delta: string }).delta)).toEqual([
        "native response",
      ]);
      expect(deltas[0]!.itemId).not.toContain("subagent-message");
    } finally {
      driver.close();
      state.subagentText = false;
    }
  });

  it("shows attached images to Claude and lets it read the attached files unprompted", async () => {
    const folder = await mkdtemp(join(tmpdir(), "djl-claude-attachments-"));
    const png = join(folder, "shot.png");
    const notes = join(folder, "notes.txt");
    await writeFile(png, "png-bytes");
    await writeFile(notes, "notes");
    let asked = 0;
    const driver = await createClaudeDriver(input, {
      emit: () => {},
      request: async () => {
        asked += 1;
        return "decline";
      },
      fail: () => {},
    });
    try {
      state.messages.length = 0;
      await driver.send({
        threadId: input.threadId,
        input: "what is this?",
        files: [
          { path: png, name: "shot.png", mimeType: "image/png", sizeBytes: 9, image: true },
          { path: notes, name: "notes.txt", mimeType: "text/plain", sizeBytes: 5, image: false },
        ],
      });
      expect((state.messages[0] as { message: unknown }).message).toEqual({
        role: "user",
        content: [
          { type: "text", text: "what is this?" },
          {
            type: "image",
            source: {
              type: "base64",
              media_type: "image/png",
              data: Buffer.from("png-bytes").toString("base64"),
            },
          },
        ],
      });
      const request = state.options!.canUseTool as (
        name: string,
        args: Record<string, unknown>,
        context: { toolUseID: string; signal: AbortSignal },
      ) => Promise<Record<string, unknown>>;
      const context = { toolUseID: "read", signal: new AbortController().signal };
      expect(await request("Read", { file_path: notes }, context)).toMatchObject({
        behavior: "allow",
      });
      expect(asked).toBe(0);
      // Anything else on disk still goes to the user.
      expect(await request("Read", { file_path: "/etc/hosts" }, context)).toMatchObject({
        behavior: "deny",
      });
      expect(asked).toBe(1);
    } finally {
      driver.close();
      await rm(folder, { recursive: true, force: true });
    }
  });

  it("reports a resumed session that exists in no Claude folder instead of starting empty", async () => {
    const configDir = await mkdtemp(join(tmpdir(), "djl-claude-config-"));
    const previous = process.env.CLAUDE_CONFIG_DIR;
    process.env.CLAUDE_CONFIG_DIR = configDir;
    try {
      await expect(
        createClaudeDriver(
          { ...input, resumeCursor: { nativeSessionId: "gone-session" } },
          { emit: () => {}, request: async () => "decline", fail: () => {} },
        ),
      ).rejects.toBeInstanceOf(UnusableSavedSessionError);
    } finally {
      if (previous === undefined) delete process.env.CLAUDE_CONFIG_DIR;
      else process.env.CLAUDE_CONFIG_DIR = previous;
      await rm(configDir, { recursive: true, force: true });
    }
  });

  it("preserves native resume, streams text and tool lifecycle, never bypasses permissions", async () => {
    const events: Record<string, unknown>[] = [];
    const configDir = await mkdtemp(join(tmpdir(), "djl-claude-config-"));
    await mkdir(join(configDir, "projects", "-tmp"), { recursive: true });
    await writeFile(join(configDir, "projects", "-tmp", "native-claude-session.jsonl"), "{}\n");
    const previousConfigDir = process.env.CLAUDE_CONFIG_DIR;
    process.env.CLAUDE_CONFIG_DIR = configDir;
    onTestFinished(async () => {
      if (previousConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
      else process.env.CLAUDE_CONFIG_DIR = previousConfigDir;
      await rm(configDir, { recursive: true, force: true });
    });
    const driver = await createClaudeDriver(
      { ...input, resumeCursor: { nativeSessionId: "native-claude-session" } },
      { emit: (event) => events.push(event), request: async () => "decline", fail: () => {} },
    );
    try {
      expect(state.options?.pathToClaudeCodeExecutable).toBe("/resolved/claude");
      expect(state.options?.resume).toBe("native-claude-session");
      expect(state.options?.permissionMode).toBe("default");
      expect(state.options?.allowDangerouslySkipPermissions).toBeUndefined();
      await driver.send({ threadId: input.threadId, input: "hello" });
      expect(events.map((event) => event.type)).toEqual([
        "content.delta",
        "item.started",
        "item.completed",
      ]);
      expect((await driver.models()).models).toEqual([{ slug: "native", name: "Native" }]);
      const request = state.options!.canUseTool as (
        name: string,
        args: Record<string, unknown>,
        context: { toolUseID: string; signal: AbortSignal },
      ) => Promise<Record<string, unknown>>;
      expect(
        await request(
          "Bash",
          { command: "echo test" },
          { toolUseID: "pending", signal: new AbortController().signal },
        ),
      ).toMatchObject({ behavior: "deny" });
    } finally {
      driver.close();
    }
    expect(state.closed).toBeGreaterThan(0);
  });
  it("leaves computer-use approval to DJL's once-per-app card", async () => {
    const driver = await createClaudeDriver(
      input,
      { emit: () => {}, request: async () => "decline", fail: () => {} },
      { name: "djl_work_abc", url: "http://127.0.0.1:1/mcp", bearerToken: "token" },
    );
    try {
      const request = state.options!.canUseTool as (
        name: string,
        args: Record<string, unknown>,
        context: { toolUseID: string; signal: AbortSignal },
      ) => Promise<Record<string, unknown>>;
      const context = { toolUseID: "t", signal: new AbortController().signal };
      expect(await request("mcp__djl_work_abc__computer_act", {}, context)).toMatchObject({
        behavior: "allow",
      });
      expect(await request("mcp__djl_work_abc__djl_publish_site", {}, context)).toMatchObject({
        behavior: "deny",
      });
      expect(await request("mcp__other__computer_act", {}, context)).toMatchObject({
        behavior: "deny",
      });
    } finally {
      driver.close();
    }
  });

  it("refuses computer actions while the chat is planning, and still allows reads", async () => {
    const driver = await createClaudeDriver(
      { ...input, runtimeMode: "bypass-permissions" },
      { emit: () => {}, request: async () => "accept", fail: () => {} },
      { name: "djl_work_abc", url: "http://127.0.0.1:1/mcp", bearerToken: "token" },
    );
    try {
      const request = state.options!.canUseTool as (
        name: string,
        args: Record<string, unknown>,
        context: { toolUseID: string; signal: AbortSignal },
      ) => Promise<Record<string, unknown>>;
      const context = { toolUseID: "t", signal: new AbortController().signal };
      await driver.send({ threadId: input.threadId, input: "plan", interactionMode: "plan" });
      expect(await request("mcp__djl_work_abc__computer_act", {}, context)).toMatchObject({
        behavior: "deny",
      });
      expect(await request("mcp__djl_work_abc__computer_observe", {}, context)).toMatchObject({
        behavior: "allow",
      });
      await driver.send({ threadId: input.threadId, input: "go", interactionMode: "default" });
      expect(await request("mcp__djl_work_abc__computer_act", {}, context)).toMatchObject({
        behavior: "allow",
      });
    } finally {
      driver.close();
    }
  });

  it("surfaces an expired native OAuth session as a failed turn", async () => {
    state.resultError = "Failed to authenticate: OAuth session expired and could not be refreshed";
    const driver = await createClaudeDriver(input, {
      emit: () => {},
      request: async () => "cancel",
      fail: () => {},
    });
    try {
      await expect(driver.send({ threadId: input.threadId, input: "hello" })).rejects.toThrow(
        "OAuth session expired",
      );
    } finally {
      driver.close();
      state.resultError = "";
    }
  });

  it("refuses a sandbox requirement it cannot enforce", async () => {
    await expect(
      createClaudeDriver(
        { ...input, sandboxMode: "read-only" },
        { emit: () => {}, request: async () => "cancel", fail: () => {} },
      ),
    ).rejects.toThrow("OS sandbox");
  });

  it("gives a coding plan session its own env and leaves the next normal session untouched", async () => {
    const home = await mkdtemp(join(tmpdir(), "djl-claude-home-"));
    const settingsFile = join(home, ".claude", "settings.json");
    await mkdir(join(home, ".claude"));
    const userSettings = `${JSON.stringify({ env: { ANTHROPIC_BASE_URL: "https://user.example" } })}\n`;
    await writeFile(settingsFile, userSettings);
    const before = await stat(settingsFile);
    const previousHome = process.env.HOME;
    process.env.HOME = home;
    const planKey = "sk-plan-only-for-this-session";
    const sink = { emit: () => {}, request: async () => "cancel" as const, fail: () => {} };
    const createWithPlans = createClaudeDriverWithBackends(async (backend) =>
      buildClaudeBackendEnv(process.env, backend, backend.kind === "plan" ? planKey : undefined),
    );
    try {
      const plan = await createWithPlans(
        {
          ...input,
          modelSelection: { provider: "claudeAgent", model: "plan/zai-coding-plan/glm-5.3" },
        },
        sink,
      );
      const planEnv = state.options?.env as Record<string, string | undefined>;
      // The SDK puts inline settings on the command line, where `ps` shows them to every local
      // process, so the plan's env goes through an owner-only file and only its path is passed.
      const planSettingsPath = state.options?.settings as string;
      expect(typeof planSettingsPath).toBe("string");
      expect((await stat(planSettingsPath)).mode & 0o777).toBe(0o600);
      const planSettings = JSON.parse(await readFile(planSettingsPath, "utf8")) as {
        env?: Record<string, string>;
      };
      plan.close();
      await vi.waitFor(async () => {
        await expect(stat(planSettingsPath)).rejects.toThrow();
      });
      expect(state.options?.model).toBe("glm-5.3");
      expect(planEnv).toMatchObject({
        ANTHROPIC_BASE_URL: "https://api.z.ai/api/anthropic",
        ANTHROPIC_AUTH_TOKEN: planKey,
        ANTHROPIC_DEFAULT_SONNET_MODEL: "glm-5.3[1m]",
        ANTHROPIC_DEFAULT_OPUS_MODEL: "glm-5.3[1m]",
        ANTHROPIC_DEFAULT_HAIKU_MODEL: "glm-5.3-flash[1m]",
      });
      expect(planSettings.env).toMatchObject({
        ANTHROPIC_BASE_URL: "https://api.z.ai/api/anthropic",
        ANTHROPIC_AUTH_TOKEN: planKey,
      });

      const normal = await createWithPlans(
        { ...input, modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" } },
        sink,
      );
      const normalEnv = state.options?.env as Record<string, string | undefined>;
      const normalSettings = state.options?.settings as { env?: unknown };
      normal.close();
      expect(state.options?.model).toBe("claude-sonnet-4-6");
      expect(normalSettings.env).toBeUndefined();
      expect(JSON.stringify(normalEnv)).not.toContain(planKey);
      expect(normalEnv.ANTHROPIC_BASE_URL).toBe(process.env.ANTHROPIC_BASE_URL);
      expect(normalEnv.ANTHROPIC_AUTH_TOKEN).toBe(process.env.ANTHROPIC_AUTH_TOKEN);

      await expect(
        createWithPlans(
          {
            ...input,
            modelSelection: { provider: "claudeAgent", model: "ollama/qwen2.5-coder:1.5b" },
          },
          sink,
        ),
      ).rejects.toThrow("This chat used a local model. Continue in a new Local chat.");

      expect(await readFile(settingsFile, "utf8")).toBe(userSettings);
      expect((await stat(settingsFile)).mtimeMs).toBe(before.mtimeMs);
    } finally {
      process.env.HOME = previousHome;
      await rm(home, { recursive: true, force: true });
    }
  });

  it("keeps plan models out of the default Claude driver", async () => {
    await expect(
      createClaudeDriver(
        {
          ...input,
          modelSelection: { provider: "claudeAgent", model: "plan/zai-coding-plan/glm-5.3" },
        },
        { emit: () => {}, request: async () => "cancel", fail: () => {} },
      ),
    ).rejects.toThrow("not available");
  });
});

describe("Claude /goal", () => {
  const text = (value: string) => ({
    type: "stream_event",
    event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: value } },
  });
  const result = (value: string) => ({
    type: "result",
    subtype: "success",
    is_error: false,
    result: value,
  });
  const localOutput = (value: string) => ({
    type: "assistant",
    local_command_source: `<local-command-stdout>${value}</local-command-stdout>`,
    message: { id: "local", model: "<synthetic>", content: [{ type: "text", text: value }] },
  });
  const content = (message: Record<string, unknown>) =>
    (message.message as { content: unknown }).content;
  const goalSink = (events: Record<string, unknown>[], turns: string[] = []): NativeSink => ({
    emit: (event) => events.push(event),
    emitThreadEvent: (event) => events.push({ ...event, thread: true }),
    providerTurnStarted: () => turns.push("started"),
    providerTurnCompleted: (status) => turns.push(status),
    request: async () => "cancel",
    fail: () => {},
  });
  const goals = (events: Record<string, unknown>[]) =>
    events.filter((event) => event.type === "thread.goal.updated").map((event) => event.payload);
  const replies = (events: Record<string, unknown>[]) =>
    events
      .filter((event) => event.type === "content.delta")
      .map((event) => (event.payload as { delta: string }).delta);

  it("sends pending context first without a reply, then /goal, and shows what Claude reports", async () => {
    state.messages = [];
    state.script = (message) =>
      message.shouldQuery === false
        ? [result("")]
        : [
            { type: "system", subtype: "session_state_changed", state: "running" },
            localOutput("Goal set: say hi then stop"),
            text("Hello"),
            {
              type: "user",
              isSynthetic: true,
              message: {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "Stop hook feedback:\n[say hi then stop]: Claude has not said hi yet.",
                  },
                ],
              },
            },
            text("hi"),
            result("hi"),
            { type: "system", subtype: "session_state_changed", state: "idle" },
          ];
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, goalSink(events));
    try {
      await driver.send({
        threadId: input.threadId,
        input: "/goal say hi then stop",
        nativeCommand: {
          name: "goal",
          args: "say hi then stop",
          context: "<handoff_context>earlier work</handoff_context>",
        },
      });
      const sent = state.messages as Record<string, unknown>[];
      expect(sent[0]).toMatchObject({ shouldQuery: false });
      expect(content(sent[0]!)).toBe("<handoff_context>earlier work</handoff_context>");
      expect(content(sent[1]!)).toBe("/goal say hi then stop");
      expect(replies(events)).toEqual(["Goal set: say hi then stop", "Hello", "hi"]);
      expect(goals(events)).toEqual([
        { status: "active", objective: "say hi then stop" },
        {
          status: "active",
          objective: "say hi then stop",
          iterations: 1,
          lastReason: "Claude has not said hi yet.",
        },
        { status: "complete", objective: "say hi then stop", iterations: 1 },
      ]);
      expect(
        (state.options?.env as Record<string, string> | undefined)
          ?.CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS,
      ).toBe("1");
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("does not hold the first turn for the user's slow MCP servers", async () => {
    const waitGiven = async () => {
      const driver = await createClaudeDriver(input, goalSink([]));
      driver.close();
      return (state.options?.env as Record<string, string | undefined>)
        .CLAUDE_CODE_MCP_STARTUP_WAIT_MS;
    };
    expect(await waitGiven()).toBe("2000");
    // A wait the user chose themselves stays.
    vi.stubEnv("CLAUDE_CODE_MCP_STARTUP_WAIT_MS", "9000");
    try {
      expect(await waitGiven()).toBe("9000");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("shows a local command that answers only in its result, and a cleared goal", async () => {
    state.script = (message) =>
      content(message) === "/goal clear"
        ? [localOutput("Goal cleared: say hi"), result("Goal cleared: say hi")]
        : [result("No goal set")];
    const events: Record<string, unknown>[] = [];
    const driver = await createClaudeDriver(input, goalSink(events));
    try {
      await driver.send({
        threadId: input.threadId,
        input: "/goal",
        nativeCommand: { name: "goal" },
      });
      await driver.send({
        threadId: input.threadId,
        input: "/goal clear",
        nativeCommand: { name: "goal", args: "clear" },
      });
      expect(replies(events)).toEqual(["No goal set", "Goal cleared: say hi"]);
      expect(goals(events)).toEqual([{ status: "cleared" }]);
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("shows work Claude carries on with after the turn as a turn of its own", async () => {
    state.script = () => [
      text("first"),
      result("first"),
      { type: "system", subtype: "session_state_changed", state: "idle" },
      { type: "system", subtype: "session_state_changed", state: "running" },
      text("continuing"),
      { ...result("continuing"), origin: { kind: "auto-continuation" } },
      { type: "system", subtype: "session_state_changed", state: "idle" },
    ];
    const events: Record<string, unknown>[] = [];
    const turns: string[] = [];
    const driver = await createClaudeDriver(input, goalSink(events, turns));
    try {
      await driver.send({ threadId: input.threadId, input: "go" });
      await vi.waitFor(() => expect(turns).toEqual(["started", "completed"]));
      expect(replies(events)).toEqual(["first", "continuing"]);
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("keeps a turn open until Claude is idle, through a run queued ahead of the message", async () => {
    // A resumed CLI first answers a background task's report, then the message, before idling.
    state.script = () => [
      { type: "system", subtype: "session_state_changed", state: "running" },
      text("task report"),
      result("task report"),
      { type: "system", subtype: "init" },
      { ...text("the reply"), delayMs: 30 },
      result("the reply"),
      { type: "system", subtype: "session_state_changed", state: "idle" },
    ];
    const events: Record<string, unknown>[] = [];
    const turns: string[] = [];
    const driver = await createClaudeDriver(input, goalSink(events, turns));
    try {
      await driver.send({ threadId: input.threadId, input: "fix the bug" });
      events.push({ type: "turn-done" });
      expect(replies(events)).toEqual(["task report", "the reply"]);
      expect(events.at(-1)).toEqual({ type: "turn-done" });
      expect(turns).toEqual([]);
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("fails a turn that ends in an error once Claude is idle", async () => {
    state.script = () => [
      { type: "system", subtype: "session_state_changed", state: "running" },
      { type: "result", subtype: "error_during_execution", is_error: true, errors: ["boom"] },
      { type: "system", subtype: "session_state_changed", state: "idle" },
    ];
    const driver = await createClaudeDriver(input, goalSink([]));
    try {
      await expect(driver.send({ threadId: input.threadId, input: "go" })).rejects.toThrow("boom");
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("steers a message into the running turn like the CLI, without a new turn", async () => {
    state.messages = [];
    state.script = (message) =>
      content(message) === "work"
        ? [{ type: "system", subtype: "session_state_changed", state: "running" }, text("working")]
        : [
            text("steered reply"),
            result("done"),
            { type: "system", subtype: "session_state_changed", state: "idle" },
          ];
    const events: Record<string, unknown>[] = [];
    const turns: string[] = [];
    const driver = await createClaudeDriver(input, goalSink(events, turns));
    try {
      expect(await driver.steer!({ threadId: input.threadId, input: "too early" })).toBe(false);
      const turn = driver.send({ threadId: input.threadId, input: "work" });
      await vi.waitFor(() => expect(replies(events)).toEqual(["working"]));
      expect(await driver.steer!({ threadId: input.threadId, input: "also check the docs" })).toBe(
        true,
      );
      await turn;
      expect((state.messages as Record<string, unknown>[]).map(content)).toEqual([
        "work",
        "also check the docs",
      ]);
      expect(replies(events)).toEqual(["working", "steered reply"]);
      expect(turns).toEqual([]);
      expect(await driver.steer!({ threadId: input.threadId, input: "too late" })).toBe(false);
    } finally {
      state.script = undefined;
      driver.close();
    }
  });

  it("stops a turn like Esc in the CLI, keeping the session for the next message", async () => {
    state.interrupted = Promise.withResolvers<void>();
    state.script = (message) =>
      content(message) === "work"
        ? [
            { type: "system", subtype: "session_state_changed", state: "running" },
            text("working"),
            { waitForInterrupt: true },
            {
              type: "result",
              subtype: "error_during_execution",
              is_error: true,
              errors: ["aborted"],
            },
            { type: "system", subtype: "session_state_changed", state: "idle" },
          ]
        : [
            { type: "system", subtype: "session_state_changed", state: "running" },
            text("next reply"),
            result("next reply"),
            { type: "system", subtype: "session_state_changed", state: "idle" },
          ];
    const events: Record<string, unknown>[] = [];
    const closedBefore = state.closed;
    const driver = await createClaudeDriver(input, goalSink(events));
    try {
      const turn = driver.send({ threadId: input.threadId, input: "work" });
      await vi.waitFor(() => expect(replies(events)).toEqual(["working"]));
      const stopped = driver.interrupt();
      // Sent right after Stop: it must not end when the stopped run does.
      const next = driver.send({ threadId: input.threadId, input: "next" });
      await expect(turn).resolves.toBeUndefined();
      await stopped;
      await next;
      expect(replies(events)).toEqual(["working", "next reply"]);
      expect(state.closed).toBe(closedBefore);
    } finally {
      state.script = undefined;
      state.interrupted = undefined;
      driver.close();
    }
  });

  it("lists Claude's own commands and keeps them fresh", async () => {
    state.commands = [
      {
        name: "goal",
        description: "Set a goal — keep working until the condition is met",
        argumentHint: "",
      },
      { name: "review", description: "Review", argumentHint: "<pr>" },
    ];
    state.script = () => [
      {
        type: "system",
        subtype: "commands_changed",
        commands: [
          { name: "goal", description: "Set a goal", argumentHint: "[<condition>|clear]" },
        ],
      },
      result("ok"),
    ];
    const driver = await createClaudeDriver(input, goalSink([]));
    try {
      expect(await driver.commands!()).toEqual([
        { name: "goal", description: "Set a goal — keep working until the condition is met" },
        { name: "review", description: "Review", argumentHint: "<pr>" },
      ]);
      await driver.send({ threadId: input.threadId, input: "hi" });
      expect(await driver.commands!()).toEqual([
        { name: "goal", description: "Set a goal", argumentHint: "[<condition>|clear]" },
      ]);
    } finally {
      state.script = undefined;
      state.commands = [];
      driver.close();
    }
  });

  it("reports when the CLI started and how long each startup hook took, naming its plugin", async () => {
    const hook = (subtype: string, id: string, name = "SessionStart:startup") => ({
      type: "system",
      subtype,
      hook_id: id,
      hook_name: name,
      hook_event: "SessionStart",
    });
    const plugins = [{ name: "stripe", path: "/plugins/stripe" }];
    state.mcpStatus = [
      { name: "plugin:firebase:firebase", status: "pending" },
      { name: "missing", status: "failed" },
      { name: "blender", status: "connected" },
    ];
    state.script = () => [
      // A compaction's hooks before the start's must not be taken for them.
      hook("hook_started", "c", "SessionStart:compact"),
      hook("hook_response", "c", "SessionStart:compact"),
      hook("hook_started", "a"),
      hook("hook_started", "b"),
      hook("hook_response", "a"),
      // Claude begins the turn once its MCP servers connected or failed.
      {
        type: "system",
        subtype: "init",
        plugins,
        mcp_servers: [
          { name: "plugin:firebase:firebase", status: "failed" },
          { name: "missing", status: "failed" },
        ],
      },
      // A hook that went async: Claude does not wait for it, so it may end after the turn began.
      {
        ...hook("hook_response", "b"),
        output: '{"async": true, "asyncTimeout": 180000}\n{"metrics": {}}\n',
        delayMs: 30,
      },
      result("ok"),
    ];
    const before = Date.now();
    const driver = await createClaudeDriver(input, goalSink([]));
    try {
      const ready = driver.startup!();
      expect(ready.spawnedAt).toBeGreaterThanOrEqual(before);
      expect(ready.readyAt).toBeGreaterThanOrEqual(ready.spawnedAt);
      expect(ready.hooks ?? []).toEqual([]);
      expect(ready.preparedAt).toBeUndefined();
      await driver.send({ threadId: input.threadId, input: "hi" });
      const started = driver.startup!();
      expect(started.hooksEndedAt).toBeGreaterThanOrEqual(started.hooksStartedAt!);
      expect(started.preparedAt! - started.hooksEndedAt!).toBeGreaterThanOrEqual(0);
      expect(started.hooks).toHaveLength(2);
      // Only servers still connecting when the message reached Claude could have held it up.
      await vi.waitFor(() => expect(driver.startup!().mcpPending).toEqual(["firebase"]));
      await vi.waitFor(() =>
        expect(driver.startup!().hooks).toEqual([
          { ms: expect.any(Number), source: "settings" },
          { ms: expect.any(Number), source: "plugin", name: "stripe", async: true },
        ]),
      );
      // Named from the plugins Claude itself loaded, in its order.
      expect(state.hookSourceQueries).toEqual([
        { configDir: expect.any(String), cwd: "/tmp", trigger: "startup", plugins },
      ]);
    } finally {
      state.script = undefined;
      state.mcpStatus = [];
      state.hookSourceQueries = [];
      driver.close();
    }
  });

  it("fails a turn only after Claude goes quiet, not after a fixed time", async () => {
    const saved = { ...claudeWatchdog };
    claudeWatchdog.limitMs = 60;
    claudeWatchdog.everyMs = 10;
    state.script = () => [];
    const driver = await createClaudeDriver(input, goalSink([]));
    try {
      await expect(driver.send({ threadId: input.threadId, input: "hang" })).rejects.toThrow(
        "Claude stopped responding",
      );
    } finally {
      Object.assign(claudeWatchdog, saved);
      state.script = undefined;
      driver.close();
    }
  });
});
