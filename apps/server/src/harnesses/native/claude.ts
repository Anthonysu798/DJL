import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { modelImages } from "./attachments";
import { withDjlThreadId } from "./driverEnv";
import type { PermissionMode, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { bounded, object, string } from "./protocol";
import type { NativeDriverFactory } from "./types";
import { resolveClaudeExecutable } from "./claudeExecutable";
import {
  getDefaultAutoCompactWindow,
  getDefaultEffort,
  getEffectiveClaudeCodeEffort,
  getModelCapabilities,
} from "@djl/shared/model";
import { claudeContextBreakdown, claudeContextUsage } from "./usage";
import { CLAUDE_CODE_EFFORT_OPTIONS, effectiveRuntimeMode } from "@djl/contracts";
import {
  type ClaudeBackendEnv,
  describeClaudeBackendError,
  type ModelBackend,
  parseModelBackend,
} from "../../codingPlans/backend";

/** Builds the per-session env for a coding plan or Ollama model; undefined keeps the default. */
export type ClaudeBackendResolver = (
  backend: ModelBackend,
) => Promise<ClaudeBackendEnv | undefined>;

const defaultBackendOnly: ClaudeBackendResolver = async (backend) => {
  if (backend.kind === "default") return undefined;
  throw new Error("Coding plans and local models are not available for this Claude session");
};

const compactTokens = (value: string | undefined) =>
  value === "200k" ? 200_000 : value === "1m" ? 1_000_000 : null;

// Official Agent SDK; the CLI owns ~/.claude credentials throughout.
// https://code.claude.com/docs/en/agent-sdk/permissions
// A group's policy must see every file and shell call, including ones the user's own Claude
// settings pre-allow (and Read/Glob/Grep, which Claude runs without asking by default).
const GROUP_APPROVAL_TOOLS = new Set([
  "Read",
  "Glob",
  "Grep",
  "Edit",
  "Write",
  "MultiEdit",
  "NotebookEdit",
  "Bash",
]);
const askForGroupTools: HookCallback = async (hook) =>
  "tool_name" in hook && GROUP_APPROVAL_TOOLS.has(String(hook.tool_name))
    ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask" } }
    : {};

export const createClaudeDriverWithBackends =
  (resolveBackend: ClaudeBackendResolver): NativeDriverFactory =>
  (input, sink, workTools, plugins) =>
    startClaudeDriver(input, sink, workTools, plugins, false, resolveBackend);

export const createClaudeDriver: NativeDriverFactory =
  createClaudeDriverWithBackends(defaultBackendOnly);

/**
 * A coding plan served through Claude Code: the vendor's Anthropic-compatible endpoint and
 * key replace the Claude login, and the vendor's model list replaces Claude's.
 */
export interface ClaudeCompatibleRuntime {
  readonly provider: "doubao" | "deepseek";
  readonly env: Record<string, string>;
  readonly models: ReadonlyArray<{ slug: string; name: string }>;
}

export const createClaudeCompatibleDriver =
  (
    resolveRuntime: (input: Parameters<NativeDriverFactory>[0]) => Promise<ClaudeCompatibleRuntime>,
  ): NativeDriverFactory =>
  async (input, sink, workTools, plugins) =>
    startClaudeDriver(
      input,
      sink,
      workTools,
      plugins,
      false,
      defaultBackendOnly,
      false,
      await resolveRuntime(input),
    );

/** A Multi agents member: the group policy answers every file and shell call. */
export const createGroupMemberClaudeDriver: NativeDriverFactory = (
  input,
  sink,
  workTools,
  plugins,
) => startClaudeDriver(input, sink, workTools, plugins, true, defaultBackendOnly);

/**
 * An agent lent to another person's group. Their chat drives it, so it gets no tools at all
 * (no files, shell, web or MCP servers) and none of this user's settings, hooks or CLAUDE.md.
 */
export const createLentClaudeDriver: NativeDriverFactory = (input, sink) =>
  startClaudeDriver(input, sink, undefined, undefined, false, defaultBackendOnly, true);

const startClaudeDriver = async (
  input: Parameters<NativeDriverFactory>[0],
  sink: Parameters<NativeDriverFactory>[1],
  workTools: Parameters<NativeDriverFactory>[2],
  plugins: Parameters<NativeDriverFactory>[3],
  groupMember: boolean,
  resolveBackend: ClaudeBackendResolver,
  lent = false,
  profile?: ClaudeCompatibleRuntime,
): ReturnType<NativeDriverFactory> => {
  const capsProvider = profile?.provider ?? "claudeAgent";
  if (input.approvalPolicy)
    throw new Error(
      "Claude SDK does not expose the requested Codex approval policy; use native permission modes",
    );
  if (input.sandboxMode && input.sandboxMode !== "danger-full-access")
    throw new Error("Claude native bridge does not implement the requested OS sandbox");
  const configured = input.providerOptions?.claudeAgent;
  const executable = await resolveClaudeExecutable(
    (profile ? input.providerOptions?.[profile.provider]?.binaryPath : configured?.binaryPath) ||
      "claude",
  );
  const selection =
    input.modelSelection?.provider === "claudeAgent" ? input.modelSelection : undefined;
  const caps = getModelCapabilities(
    capsProvider,
    profile ? input.modelSelection?.model : selection?.model,
  );
  const effort = CLAUDE_CODE_EFFORT_OPTIONS.find(
    (value) => value === (selection?.options?.effort ?? getDefaultEffort(caps)),
  );
  const apiEffort = getEffectiveClaudeCodeEffort(effort);
  // Plan and Ollama models carry a backend prefix in their slug; the SDK gets the bare id and
  // this session alone gets the backend's env. Switching backends needs a new session.
  const backend = parseModelBackend(selection?.model);
  const backendEnv = await resolveBackend(backend);

  let autoCompactWindow = compactTokens(
    selection?.options?.autoCompactWindow ??
      selection?.options?.contextWindow ??
      getDefaultAutoCompactWindow(caps) ??
      undefined,
  );
  let lastCallUsage: Record<string, unknown> | undefined;
  let activeModel = selection?.model;
  let turnModel = selection?.model;
  let contextLimit = caps.contextWindowTokens;
  const emitUsage = () => {
    const usage = claudeContextUsage(lastCallUsage, contextLimit);
    if (usage) sink.emit({ type: "thread.token-usage.updated", payload: { usage } });
  };
  const mode = effectiveRuntimeMode("claudeAgent", input.runtimeMode);
  const selectedMode =
    mode === "bypass-permissions"
      ? "bypassPermissions"
      : mode === "auto-approval"
        ? "auto"
        : mode === "accept-edits"
          ? "acceptEdits"
          : "default";
  const permissionMode = configured?.permissionMode ?? selectedMode;
  if (
    permissionMode !== selectedMode &&
    (selectedMode !== "default" || !["dontAsk", "plan"].includes(permissionMode))
  )
    throw new Error(
      "Conflicting Claude permission settings. Select the desired mode in DJL before retrying.",
    );
  if (
    permissionMode !== "default" &&
    permissionMode !== "acceptEdits" &&
    permissionMode !== "plan" &&
    permissionMode !== "dontAsk" &&
    permissionMode !== "auto" &&
    permissionMode !== "bypassPermissions"
  )
    throw new Error("Unsupported native Claude permission mode");
  let expectedPermissionMode: PermissionMode = permissionMode;
  const id =
    input.resumeCursor === undefined
      ? randomUUID()
      : string(object(input.resumeCursor).nativeSessionId);
  let next: ((value: IteratorResult<SDKUserMessage>) => void) | undefined;
  let queued: SDKUserMessage | undefined;
  let closed = false;
  const attachedPaths = new Set<string>();
  const prompt: AsyncIterable<SDKUserMessage> = {
    [Symbol.asyncIterator]() {
      return {
        next: () => {
          if (closed) return Promise.resolve({ done: true as const, value: undefined });
          if (queued) {
            const value = queued;
            queued = undefined;
            return Promise.resolve({ done: false as const, value });
          }
          return new Promise<IteratorResult<SDKUserMessage>>((resolve) => {
            next = resolve;
          });
        },
      };
    },
  };
  const abort = new AbortController();
  const flagSettings = {
    ultracode: effort === "ultracode",
    fastMode: selection?.options?.fastMode === true,
    ...(selection?.options?.thinking !== undefined
      ? { alwaysThinkingEnabled: selection.options.thinking }
      : {}),
    ...(autoCompactWindow !== null ? { autoCompactWindow } : {}),
    // Flag settings outrank an `env` block in the user's ~/.claude/settings.json.
    ...(backendEnv ? { env: backendEnv.settingsEnv } : profile ? { env: profile.env } : {}),
  };
  // The SDK hands inline settings to Claude Code as `--settings <json>`, which any local process
  // can read through `ps`. A backend's env carries its key, so it goes to an owner-only file in a
  // private temp directory instead, and only that path is on the command line.
  const settingsDir =
    backendEnv || profile ? await mkdtemp(join(tmpdir(), "djl-claude-settings-")) : null;
  const settings = settingsDir ? join(settingsDir, "settings.json") : flagSettings;
  if (typeof settings === "string")
    await writeFile(settings, JSON.stringify(flagSettings), { mode: 0o600 });
  const { query } = await import("@anthropic-ai/claude-agent-sdk");
  const runtime = query({
    prompt,
    options: {
      ...(workTools || plugins
        ? {
            mcpServers: {
              ...Object.fromEntries(
                (plugins?.servers ?? []).map((server) => [
                  server.name,
                  {
                    type: "http" as const,
                    url: server.url,
                    headers: { Authorization: `Bearer ${plugins!.bearerToken}` },
                  },
                ]),
              ),
              ...(workTools?.multipost
                ? {
                    [workTools.multipost.name]: {
                      type: "http" as const,
                      url: workTools.multipost.url,
                      headers: { Authorization: `Bearer ${workTools.multipost.bearerToken}` },
                    },
                  }
                : {}),
              ...(workTools
                ? {
                    [workTools.name]: {
                      type: "http" as const,
                      url: workTools.url,
                      headers: { Authorization: `Bearer ${workTools.bearerToken}` },
                    },
                  }
                : {}),
            },
          }
        : {}),
      cwd: input.cwd!,
      ...(input.modelSelection
        ? { model: backend.kind === "default" ? input.modelSelection.model : backend.model }
        : {}),
      ...(input.resumeCursor === undefined ? { sessionId: id } : { resume: id }),
      pathToClaudeCodeExecutable: executable,
      ...(apiEffort ? { effort: apiEffort } : {}),
      settings,
      permissionMode,
      ...(permissionMode === "bypassPermissions" ? { allowDangerouslySkipPermissions: true } : {}),
      abortController: abort,
      includePartialMessages: true,
      ...(lent
        ? { tools: [], settingSources: [], strictMcpConfig: true }
        : { settingSources: ["user", "project", "local"] as const }),
      ...(groupMember ? { hooks: { PreToolUse: [{ hooks: [askForGroupTools] }] } } : {}),
      env: {
        ...withDjlThreadId(backendEnv?.env ?? process.env, input.threadId),
        // An extra Claude subscription account keeps its login in its own config folder.
        ...(!profile && configured?.configDir
          ? {
              CLAUDE_CONFIG_DIR: configured.configDir,
              CLAUDE_SECURESTORAGE_CONFIG_DIR: configured.configDir,
            }
          : {}),
        ...profile?.env,
      },
      canUseTool: async (tool, args, context) => {
        // Required user interaction still reaches this callback in native bypass mode.
        if (tool === "AskUserQuestion") {
          const answers = await sink.request("tool_user_input", args, context.signal);
          return typeof answers === "string"
            ? { behavior: "deny", message: "User cancelled input", interrupt: true }
            : {
                behavior: "allow",
                updatedInput: {
                  ...args,
                  answers: Object.fromEntries(
                    Object.entries(answers).map(([key, value]) => [
                      key,
                      Array.isArray(value) ? value.join(", ") : (value ?? ""),
                    ]),
                  ),
                },
              };
        }
        // The user attached these files for Claude to read; asking again would be noise.
        if (tool === "Read" && attachedPaths.has(String(args.file_path)))
          return { behavior: "allow", updatedInput: args };
        const requestType =
          tool === "Read"
            ? "file_read_approval"
            : tool === "Edit" || tool === "Write"
              ? "file_change_approval"
              : "command_execution_approval";
        const decision = await sink.request(
          requestType,
          { tool, input: args, toolUseId: context.toolUseID },
          context.signal,
        );
        return decision === "accept" || decision === "acceptForSession"
          ? { behavior: "allow", updatedInput: args }
          : {
              behavior: "deny",
              message: "User declined permission",
              interrupt: decision === "cancel",
            };
      },
    },
  });
  let contextBreakdownUnavailable = false;
  const readContextBreakdown = async () => {
    if (contextBreakdownUnavailable) return undefined;
    try {
      const response = await Promise.race([
        runtime.getContextUsage(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1_500)),
      ]);
      if (response === null) contextBreakdownUnavailable = true;
      return response === null ? undefined : claudeContextBreakdown(response);
    } catch {
      contextBreakdownUnavailable = true;
      return undefined;
    }
  };
  let assistantMessageId: string = randomUUID();
  let finish: (() => void) | undefined;
  let fail: ((error: Error) => void) | undefined;
  const pump = (async () => {
    try {
      for await (const message of runtime) {
        if (closed) break;
        if (message.type === "system" && message.subtype === "permission_denied") {
          sink.emit({
            type: "item.completed",
            itemId: `permission-${message.tool_use_id}`,
            payload: {
              itemType: "approval_review",
              status: "declined",
              title: `Claude denied ${message.tool_name}`,
              detail:
                message.decision_reason?.trim() ||
                message.message.trim() ||
                "Permission denied by Claude",
              data: { decisionReasonType: message.decision_reason_type ?? null },
            },
          });
        }
        if (
          message.type === "system" &&
          (message.subtype === "init" || message.subtype === "status") &&
          message.permissionMode &&
          message.permissionMode !== expectedPermissionMode
        ) {
          throw new Error(
            `Claude permission mode ${expectedPermissionMode} is unavailable: the runtime selected ${message.permissionMode}. Choose a supported mode in DJL.`,
          );
        }
        if (message.type === "stream_event") {
          const event = message.event;
          if (event.type === "message_start" && !message.parent_tool_use_id) {
            activeModel = event.message.model;
            lastCallUsage = { ...event.message.usage };
            emitUsage();
          }
          if (event.type === "message_delta" && lastCallUsage && !message.parent_tool_use_id) {
            lastCallUsage = {
              ...lastCallUsage,
              ...Object.fromEntries(
                Object.entries(event.usage).filter(
                  ([, value]) => value !== null && value !== undefined,
                ),
              ),
            };
            emitUsage();
          }
          // A subagent streams through the same channel; only the main agent's text is the reply.
          const main = !message.parent_tool_use_id;
          if (main && event.type === "message_start") assistantMessageId = event.message.id;
          if (main && event.type === "content_block_delta" && event.delta.type === "text_delta")
            sink.emit({
              type: "content.delta",
              itemId: `assistant-${assistantMessageId}-${event.index}`,
              payload: { streamKind: "assistant_text", delta: event.delta.text },
            });
          if (main && event.type === "content_block_delta" && event.delta.type === "thinking_delta")
            sink.emit({
              type: "content.delta",
              itemId: `reasoning-${assistantMessageId}-${event.index}`,
              payload: { streamKind: "reasoning_text", delta: event.delta.thinking },
            });
        }
        if (message.type === "assistant") {
          for (const block of message.message.content)
            if (block.type === "tool_use")
              sink.emit({
                type: "item.started",
                itemId: block.id,
                payload: {
                  itemType: "dynamic_tool_call",
                  status: "inProgress",
                  title: block.name,
                  data: block,
                },
              });
        }
        if (message.type === "user" && Array.isArray(message.message.content)) {
          for (const block of message.message.content)
            if (block.type === "tool_result")
              sink.emit({
                type: "item.completed",
                itemId: block.tool_use_id,
                payload: {
                  itemType: "dynamic_tool_call",
                  status: block.is_error ? "failed" : "completed",
                  data: block,
                },
              });
        }
        // Subscription limits; same payload the Claude adapter emitted.
        if (message.type === "rate_limit_event")
          sink.emit({ type: "account.rate-limits.updated", payload: { rateLimits: message } });
        if (message.type === "result") {
          const modelUsages = Object.values(message.modelUsage ?? {});
          const usageModel =
            (activeModel ? message.modelUsage?.[activeModel] : undefined) ??
            (modelUsages.length === 1 ? modelUsages[0] : undefined);
          if (usageModel?.contextWindow && usageModel.contextWindow > 0)
            contextLimit = usageModel.contextWindow;
          // Before the turn finishes (events after it are dropped), add Claude's /context
          // breakdown; one slow answer turns it off for the session.
          const breakdown = await readContextBreakdown();
          if (breakdown) {
            const base = claudeContextUsage(lastCallUsage, contextLimit);
            sink.emit({
              type: "thread.token-usage.updated",
              payload: { usage: { compactsAutomatically: true, ...base, ...breakdown } },
            });
          } else emitUsage();
          if (message.is_error || message.subtype !== "success")
            fail?.(
              new Error(
                describeClaudeBackendError(
                  parseModelBackend(turnModel),
                  "errors" in message
                    ? message.errors.join("; ")
                    : message.result || "Claude turn failed",
                  // The window was measured for the session's first model only.
                  turnModel === selection?.model ? backendEnv?.ollamaWindow : undefined,
                ),
              ),
            );
          else finish?.();
        }
      }
      if (!closed) throw new Error("Claude runtime stream ended");
    } catch (error) {
      if (!closed) {
        const failure = error instanceof Error ? error : new Error("Claude runtime failed");
        fail?.(failure);
        sink.fail(failure);
      }
    }
  })();
  const close = () => {
    if (closed) return;
    closed = true;
    next?.({ done: true, value: undefined });
    next = undefined;
    queued = undefined;
    fail?.(new Error("Claude session stopped"));
    abort.abort();
    runtime.close();
    if (settingsDir) void rm(settingsDir, { recursive: true, force: true });
  };
  try {
    await bounded(runtime.initializationResult());
  } catch (error) {
    close();
    await bounded(pump, 2000).catch(() => {});
    throw error;
  }
  return {
    id,
    async send(turn) {
      assistantMessageId = randomUUID();
      const nextWindow =
        turn.modelSelection?.provider === "claudeAgent"
          ? compactTokens(
              turn.modelSelection.options?.autoCompactWindow ??
                turn.modelSelection.options?.contextWindow ??
                getDefaultAutoCompactWindow(
                  getModelCapabilities(capsProvider, turn.modelSelection.model),
                ) ??
                undefined,
            )
          : autoCompactWindow;
      if (nextWindow !== autoCompactWindow) {
        await bounded(runtime.applyFlagSettings({ autoCompactWindow: nextWindow }));
        autoCompactWindow = nextWindow;
      }
      if (turn.modelSelection?.model) {
        if (turn.modelSelection.model !== activeModel) {
          contextLimit = getModelCapabilities(
            capsProvider,
            turn.modelSelection.model,
          ).contextWindowTokens;
        }
        const turnBackend = parseModelBackend(turn.modelSelection.model);
        turnModel = turn.modelSelection.model;
        await bounded(
          runtime.setModel(
            turnBackend.kind === "default" ? turn.modelSelection.model : turnBackend.model,
          ),
        );
      }
      expectedPermissionMode = turn.interactionMode === "plan" ? "plan" : permissionMode;
      await bounded(runtime.setPermissionMode(expectedPermissionMode));
      const completed = new Promise<void>((resolve, reject) => {
        finish = resolve;
        fail = reject;
      });
      for (const file of turn.files ?? []) {
        attachedPaths.add(file.path);
        if (file.textPath) attachedPaths.add(file.textPath);
      }
      const images = await modelImages(turn.files);
      const message: SDKUserMessage = {
        type: "user",
        session_id: id,
        parent_tool_use_id: null,
        message: {
          role: "user",
          content:
            images.length === 0
              ? turn.input!
              : [
                  { type: "text", text: turn.input! },
                  ...images.map((image) => ({
                    type: "image" as const,
                    source: {
                      type: "base64" as const,
                      media_type: image.mimeType,
                      data: image.data,
                    },
                  })),
                ],
        },
      };
      if (next) {
        const resolve = next;
        next = undefined;
        resolve({ done: false, value: message });
      } else queued = message;
      try {
        await bounded(completed, 30 * 60_000);
      } finally {
        finish = undefined;
        fail = undefined;
      }
    },
    async interrupt() {
      await bounded(runtime.interrupt());
    },
    close,
    async models() {
      if (profile)
        return { models: [...profile.models], source: `${profile.provider}.claude-code` };
      return {
        models: (await bounded(runtime.supportedModels())).map((model) =>
          Object.assign(
            { slug: model.resolvedModel ?? model.value, name: model.displayName },
            model.description ? { description: model.description } : {},
            model.supportedEffortLevels
              ? {
                  supportedReasoningEfforts: model.supportedEffortLevels.map((value) => ({
                    value,
                  })),
                }
              : model.supportsEffort === false
                ? { supportedReasoningEfforts: [] }
                : {},
            model.supportsAutoMode !== undefined
              ? { supportsAutoMode: model.supportsAutoMode }
              : {},
            model.supportsFastMode !== undefined
              ? { supportsFastMode: model.supportsFastMode }
              : {},
          ),
        ),
        source: "claude.agent-sdk",
      };
    },
  };
};
