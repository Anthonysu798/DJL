import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { modelImages } from "./attachments";
import { UnusableSavedSessionError } from "../../provider/Errors";
import { claudeSessionSearchDirs, ensureClaudeSessionAvailable } from "./claudeSessionFile";
import { claudeSessionStartHookSources, type ClaudeHookSource } from "./claudeStartupHooks";
import { withDjlThreadId } from "./driverEnv";
import type {
  PermissionMode,
  SDKActiveGoalMessage,
  SDKUserMessage,
  SlashCommand,
} from "@anthropic-ai/claude-agent-sdk";
import { bounded, object, string } from "./protocol";
import type { NativeDriverFactory, NativeTurn } from "./types";
import { resolveClaudeExecutable } from "./claudeExecutable";
import {
  getDefaultAutoCompactWindow,
  getDefaultEffort,
  getEffectiveClaudeCodeEffort,
  getModelCapabilities,
} from "@djl/shared/model";
import { claudeContextBreakdown, claudeContextUsage } from "./usage";
import { COMPUTER_USE_TOOL_NAMES } from "../../computerUse/computerUse";
import { CLAUDE_CODE_EFFORT_OPTIONS, effectiveRuntimeMode } from "@djl/contracts";
import {
  type ClaudeBackendEnv,
  type ModelBackend,
  parseModelBackend,
} from "../../codingPlans/backend";

/** Builds the per-session env for a coding plan model; undefined keeps the default. */
export type ClaudeBackendResolver = (
  backend: ModelBackend,
) => Promise<ClaudeBackendEnv | undefined>;

const defaultBackendOnly: ClaudeBackendResolver = async (backend) => {
  if (backend.kind === "default") return undefined;
  throw new Error("Coding plans are not available for this Claude session");
};

const compactTokens = (value: string | undefined) =>
  value === "200k" ? 200_000 : value === "1m" ? 1_000_000 : null;

/** A turn fails only after Claude says nothing for this long; a goal may run for hours. */
export const claudeWatchdog = { limitMs: 30 * 60_000, everyMs: 30_000 };

// `active_goal` is typed only on the CLI's stdout union, but the SDK forwards it.
const isActiveGoal = (message: unknown): message is SDKActiveGoalMessage =>
  typeof message === "object" && message !== null && object(message).type === "active_goal";

// Claude Code 2.1.333 prints local command output ("Goal set: …") as a synthetic assistant
// message tagged with `local_command_source`; older builds sent `local_command_output`.
const localCommandText = (message: unknown): string | undefined => {
  const value = object(message);
  if (value.type === "system" && value.subtype === "local_command_output")
    return typeof value.content === "string" ? value.content : undefined;
  if (value.type !== "assistant" || value.local_command_source === undefined) return undefined;
  const content = object(value.message ?? {}).content;
  return Array.isArray(content)
    ? content
        .map((block) => (object(block).type === "text" ? String(object(block).text ?? "") : ""))
        .join("")
    : undefined;
};

// The `/goal` Stop hook's verdict when the condition is not met yet.
const goalFeedback = (message: unknown) => {
  const value = object(message);
  if (value.type !== "user" || value.isSynthetic !== true) return undefined;
  const content = object(value.message ?? {}).content;
  const text = Array.isArray(content)
    ? content.map((block) => String(object(block).text ?? "")).join("")
    : typeof content === "string"
      ? content
      : "";
  const match = /^Stop hook feedback:\n\[([\s\S]*?)\]: ([\s\S]*)$/.exec(text.trim());
  return match ? { condition: match[1]!.trim(), reason: match[2]!.trim() } : undefined;
};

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

/** The Claude Code permission mode a DJL runtime mode stands for. */
export function claudePermissionModeFor(
  runtimeMode: Parameters<NativeDriverFactory>[0]["runtimeMode"],
): "bypassPermissions" | "auto" | "acceptEdits" | "default" {
  const mode = effectiveRuntimeMode("claudeAgent", runtimeMode);
  return mode === "bypass-permissions"
    ? "bypassPermissions"
    : mode === "auto-approval"
      ? "auto"
      : mode === "accept-edits"
        ? "acceptEdits"
        : "default";
}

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
  // Plan models carry a backend prefix in their slug; the SDK gets the bare id and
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
  let contextLimit = caps.contextWindowTokens;
  const emitUsage = () => {
    const usage = claudeContextUsage(lastCallUsage, contextLimit);
    if (usage) sink.emit({ type: "thread.token-usage.updated", payload: { usage } });
  };
  const selectedMode = claudePermissionModeFor(input.runtimeMode);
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
  // In order: a `/goal` may follow the context Claude should read first.
  const queued: SDKUserMessage[] = [];
  const push = (message: SDKUserMessage) => {
    if (!next) {
      queued.push(message);
      return;
    }
    const resolve = next;
    next = undefined;
    resolve({ done: false, value: message });
  };
  let closed = false;
  const attachedPaths = new Set<string>();
  // A message's text, with its images shown to Claude directly.
  const userContent = async (turn: NativeTurn): Promise<SDKUserMessage["message"]["content"]> => {
    for (const file of turn.files ?? []) {
      attachedPaths.add(file.path);
      if (file.textPath) attachedPaths.add(file.textPath);
    }
    const images = await modelImages(turn.files);
    return images.length === 0
      ? turn.input!
      : [
          { type: "text", text: turn.input! },
          ...images.map((image) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: image.mimeType, data: image.data },
          })),
        ];
  };
  const prompt: AsyncIterable<SDKUserMessage> = {
    [Symbol.asyncIterator]() {
      return {
        next: () => {
          if (closed) return Promise.resolve({ done: true as const, value: undefined });
          const value = queued.shift();
          if (value) return Promise.resolve({ done: false as const, value });
          return new Promise<IteratorResult<SDKUserMessage>>((resolve) => {
            next = resolve;
          });
        },
      };
    },
  };
  // A resumed chat must be in the folder Claude runs with: Claude quietly starts an empty
  // session for one it cannot find, so it is copied in, or reported gone for a fresh start that
  // is handed the chat's transcript.
  if (input.resumeCursor !== undefined) {
    const defaultDir = process.env.CLAUDE_CONFIG_DIR?.trim() || join(homedir(), ".claude");
    const configDir =
      profile?.env.CLAUDE_CONFIG_DIR ?? ((!profile && configured?.configDir) || defaultDir);
    // A failed check (a folder it cannot read) leaves the resume to Claude, as before.
    const availability = await ensureClaudeSessionAvailable({
      configDir,
      cwd: input.cwd!,
      sessionId: id,
      searchDirs: await claudeSessionSearchDirs({ configDir, defaultDir }),
    }).catch(() => "present" as const);
    if (availability === "missing")
      throw new UnusableSavedSessionError({
        provider: capsProvider,
        detail: `No conversation found with session id ${id}`,
      });
  }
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
  // What Claude did as it started (epoch ms), and its SessionStart hooks in the order it ran them.
  const startup: {
    spawnedAt: number;
    readyAt?: number;
    hooksEndedAt?: number;
    preparedAt?: number;
    mcpPending?: string[];
  } = { spawnedAt: Date.now() };
  const startHooks: Array<{ id: string; startedAt: number; ms?: number; async?: boolean }> = [];
  let startHookName: string | undefined;
  let startHookSources: ClaudeHookSource[] | undefined;
  let mcpChecked = false;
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
        // DJL's own HTTP tool server makes Claude hold the first turn for every MCP server the
        // user has, for up to 30 seconds. Slower ones join when they connect, as in the terminal.
        CLAUDE_CODE_MCP_STARTUP_WAIT_MS: "2000",
        ...withDjlThreadId(backendEnv?.env ?? process.env, input.threadId),
        // Says when Claude starts and stops working, including turns it starts itself.
        CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS: "1",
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
        // DJL asks once per app per chat before computer use; a card per call would be noise.
        const computerTool =
          workTools && tool.startsWith(`mcp__${workTools.name}__`)
            ? tool.slice(`mcp__${workTools.name}__`.length)
            : undefined;
        if (computerTool && COMPUTER_USE_TOOL_NAMES.has(computerTool)) {
          // Planning reads, it doesn't act: computer actions wait for the plan's approval.
          if (computerTool === "computer_act" && expectedPermissionMode === "plan")
            return {
              behavior: "deny",
              message: "Computer actions are off in Plan mode. Finish the plan first.",
            };
          return { behavior: "allow", updatedInput: args };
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
  let lastActivity = Date.now();
  // A message's turn is waiting for its result.
  let djlTurn = false;
  // Context sent ahead of a `/goal` (shouldQuery: false) ends in an empty result of its own.
  let skipResults = 0;
  // Assistant text reached the chat in this turn; otherwise the result text is the reply.
  let textInTurn = false;
  // Claude working without a message from DJL (a goal or background task carrying on).
  let providerRun: "idle" | "pending" | "running" = "idle";
  // Claude reports `idle` only once nothing is left to run. A message sent mid-run, or a
  // background task's report queued ahead of one, is answered before then, often in a run of its
  // own after a result. So a run ends at `idle`, not at its first result, once Claude reports
  // its state; `held` keeps the last result's outcome until then.
  let reportsIdle = false;
  let held: { error?: string } | undefined;
  // Set while Stop waits for Claude to wind down: like Esc in its terminal, Stop ends the work
  // but keeps the session, and the stopped run ends as stopped, not failed.
  let stopping: ReturnType<typeof Promise.withResolvers<void>> | undefined;
  const settleStop = () => {
    const stop = stopping;
    stopping = undefined;
    stop?.resolve();
    return stop !== undefined;
  };
  let goal: { objective: string; iterations: number } | undefined;
  let goalCap: string | undefined;
  let commandList: SlashCommand[] | undefined;
  const emitText = (text: string) => {
    if (!text.trim()) return;
    textInTurn = true;
    sink.emit({
      type: "content.delta",
      itemId: `assistant-local-${randomUUID()}`,
      payload: { streamKind: "assistant_text", delta: text },
    });
  };
  const emitGoal = (payload: Record<string, unknown>) =>
    (sink.emitThreadEvent ?? sink.emit)({ type: "thread.goal.updated", payload });
  // A goal ends with the turn: the Stop hook either found the condition met or gave up.
  const settleGoal = () => {
    if (!goal) return;
    if (goalCap) {
      emitGoal({ status: "active", objective: goal.objective, lastReason: goalCap });
      goalCap = undefined;
      return;
    }
    emitGoal({
      status: "complete",
      objective: goal.objective,
      ...(goal.iterations > 0 ? { iterations: goal.iterations } : {}),
    });
    goal = undefined;
  };
  const touchProviderRun = () => {
    if (djlTurn || providerRun !== "pending") return;
    providerRun = "running";
    textInTurn = false;
    sink.providerTurnStarted?.();
  };
  const endProviderRun = (status: "completed" | "failed", errorMessage?: string) => {
    if (providerRun === "running") sink.providerTurnCompleted?.(status, errorMessage);
    providerRun = "idle";
  };
  const pump = (async () => {
    try {
      for await (const message of runtime) {
        if (closed) break;
        lastActivity = Date.now();
        if (
          message.type === "system" &&
          (message.subtype === "hook_started" || message.subtype === "hook_response")
        ) {
          // Only the start's batch (`SessionStart:startup` or `:resume`); compaction runs its own.
          if (
            message.hook_event === "SessionStart" &&
            /^SessionStart:(startup|resume)$/.test(message.hook_name) &&
            (startHookName ??= message.hook_name) === message.hook_name
          ) {
            if (message.subtype === "hook_started")
              startHooks.push({ id: message.hook_id, startedAt: Date.now() });
            const hook = startHooks.find((entry) => entry.id === message.hook_id);
            if (hook && message.subtype === "hook_response") {
              hook.ms = Date.now() - hook.startedAt;
              // Claude waits for these before its first turn, which can be after it is ready;
              // not for one that went async (its output starts with `{"async": true}`).
              if (/^\s*\{[^\n]*"async"\s*:\s*true/.test(message.output ?? "")) hook.async = true;
              else startup.hooksEndedAt = Date.now();
            }
          }
          continue;
        }
        // The first turn begins only once every MCP server has connected or failed. Its init
        // lists the plugins Claude loaded, in the order it ran their hooks.
        if (
          message.type === "system" &&
          message.subtype === "init" &&
          djlTurn &&
          startup.preparedAt === undefined
        ) {
          startup.preparedAt = Date.now();
          if (startHookName && !lent)
            void claudeSessionStartHookSources({
              configDir:
                (!profile && configured?.configDir) ||
                process.env.CLAUDE_CONFIG_DIR ||
                join(homedir(), ".claude"),
              cwd: input.cwd!,
              trigger: startHookName.split(":")[1]!,
              plugins: message.plugins ?? [],
            }).then(
              (sources) => {
                startHookSources = sources;
              },
              () => {},
            );
        }
        if (message.type === "system" && message.subtype === "session_state_changed") {
          reportsIdle = true;
          if (message.state === "running" && !djlTurn && providerRun === "idle")
            providerRun = "pending";
          if (message.state === "idle") {
            const outcome = settleStop() ? {} : held;
            held = undefined;
            if (outcome && djlTurn) {
              djlTurn = false;
              if (outcome.error === undefined) finish?.();
              else fail?.(new Error(outcome.error));
            } else if (outcome?.error !== undefined) endProviderRun("failed", outcome.error);
            else endProviderRun("completed");
          }
          continue;
        }
        if (message.type === "system" && message.subtype === "commands_changed") {
          commandList = message.commands;
          continue;
        }
        if (
          message.type === "stream_event" ||
          message.type === "assistant" ||
          message.type === "user"
        )
          touchProviderRun();
        if (message.type === "system" && message.subtype === "notification") {
          const note = object(message);
          if (note.key === "stop-hook-block-cap" && typeof note.text === "string")
            goalCap = note.text.trim() || undefined;
        }
        const forwarded: unknown = message;
        if (isActiveGoal(forwarded) && forwarded.value) {
          const { condition, iterations, last_reason } = forwarded.value;
          goal = { objective: condition, iterations };
          emitGoal({
            status: "active",
            objective: condition,
            iterations,
            ...(last_reason?.trim() ? { lastReason: last_reason.trim() } : {}),
          });
        }
        const local = localCommandText(message);
        if (local !== undefined) {
          emitText(local);
          const set = /^Goal set: ([\s\S]+)$/.exec(local.trim());
          if (set) {
            goal = { objective: set[1]!.trim(), iterations: 0 };
            goalCap = undefined;
            emitGoal({ status: "active", objective: goal.objective });
          } else if (/^Goal cleared\b/.test(local.trim())) {
            const cleared = goal;
            goal = undefined;
            emitGoal({
              status: "cleared",
              ...(cleared ? { objective: cleared.objective } : {}),
            });
          }
        }
        const feedback = goalFeedback(message);
        if (feedback) {
          goal = { objective: feedback.condition, iterations: (goal?.iterations ?? 0) + 1 };
          emitGoal({
            status: "active",
            objective: goal.objective,
            iterations: goal.iterations,
            ...(feedback.reason ? { lastReason: feedback.reason } : {}),
          });
        }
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
          if (main && event.type === "content_block_delta" && event.delta.type === "text_delta") {
            textInTurn = true;
            sink.emit({
              type: "content.delta",
              itemId: `assistant-${assistantMessageId}-${event.index}`,
              payload: { streamKind: "assistant_text", delta: event.delta.text },
            });
          }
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
        if (message.type === "result" && djlTurn && skipResults > 0) {
          skipResults -= 1;
          continue;
        }
        if (message.type === "result") {
          const modelUsages = Object.values(message.modelUsage ?? {});
          const usageModel =
            (activeModel ? message.modelUsage?.[activeModel] : undefined) ??
            (modelUsages.length === 1 ? modelUsages[0] : undefined);
          if (usageModel?.contextWindow && usageModel.contextWindow > 0)
            contextLimit = usageModel.contextWindow;
          emitUsage();
          // Claude's /context breakdown follows for the chat once it answers, so the reply never
          // waits on it; one slow answer turns it off for the session.
          const base = claudeContextUsage(lastCallUsage, contextLimit);
          void readContextBreakdown().then((breakdown) => {
            if (breakdown && !closed)
              sink.emitThreadEvent?.({
                type: "thread.token-usage.updated",
                payload: { usage: { compactsAutomatically: true, ...base, ...breakdown } },
              });
          });
          const succeeded = !message.is_error && message.subtype === "success";
          // A local command (`/goal clear`) may answer only in the result.
          if (succeeded && !textInTurn && "result" in message) emitText(message.result);
          if (succeeded) settleGoal();
          const error = succeeded
            ? undefined
            : "errors" in message
              ? message.errors.join("; ")
              : message.result || "Claude turn failed";
          if (reportsIdle) {
            held = error === undefined ? {} : { error };
            // A run that follows before `idle` may answer only in its result too.
            textInTurn = false;
            continue;
          }
          const outcome = settleStop() ? undefined : error;
          if (!djlTurn) {
            endProviderRun(outcome === undefined ? "completed" : "failed", outcome);
            continue;
          }
          djlTurn = false;
          if (outcome !== undefined) fail?.(new Error(outcome));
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
    queued.length = 0;
    fail?.(new Error("Claude session stopped"));
    settleStop();
    abort.abort();
    runtime.close();
    if (settingsDir) void rm(settingsDir, { recursive: true, force: true });
  };
  try {
    await bounded(runtime.initializationResult());
    startup.readyAt = Date.now();
  } catch (error) {
    close();
    await bounded(pump, 2000).catch(() => {});
    throw error;
  }
  return {
    id,
    startup() {
      // Named only when DJL found exactly the hooks Claude ran; otherwise a name could be wrong.
      const sources = startHookSources?.length === startHooks.length ? startHookSources : undefined;
      return {
        ...startup,
        ...(startHooks[0] ? { hooksStartedAt: startHooks[0].startedAt } : {}),
        hooks: startHooks.flatMap((hook, index) =>
          hook.ms === undefined
            ? []
            : [
                {
                  ms: hook.ms,
                  ...(sources?.[index] ?? { source: "unknown" as const }),
                  ...(hook.async ? { async: true } : {}),
                },
              ],
        ),
      };
    },
    async send(turn) {
      // A message sent right after Stop waits for the stopped run to end, so its end is not taken
      // for this turn's.
      await stopping?.promise;
      if (closed) throw new Error("Claude session stopped");
      assistantMessageId = randomUUID();
      textInTurn = false;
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
      const content = await userContent(turn);
      const command = turn.nativeCommand;
      const message: SDKUserMessage = {
        type: "user",
        session_id: id,
        parent_tool_use_id: null,
        message: {
          role: "user",
          content: command
            ? command.args
              ? `/${command.name} ${command.args}`
              : `/${command.name}`
            : content,
        },
      };
      // A Claude run of its own ends here; this message starts the next turn.
      providerRun = "idle";
      held = undefined;
      djlTurn = true;
      lastActivity = Date.now();
      // Context Claude reads before `/goal` parses, without starting a reply of its own.
      if (command?.context) {
        skipResults += 1;
        push({
          type: "user",
          session_id: id,
          parent_tool_use_id: null,
          shouldQuery: false,
          message: { role: "user", content: command.context },
        });
      }
      push(message);
      if (!mcpChecked) {
        mcpChecked = true;
        void runtime.mcpServerStatus().then(
          (servers) => {
            startup.mcpPending = servers
              .filter((server) => server.status === "pending")
              .map((server) => server.name.replace(/^plugin:[^:]+:(?=.)/, ""));
          },
          () => {},
        );
      }
      const watchdog = setInterval(() => {
        if (Date.now() - lastActivity > claudeWatchdog.limitMs)
          fail?.(new Error("Claude stopped responding"));
      }, claudeWatchdog.everyMs);
      try {
        await completed;
      } finally {
        clearInterval(watchdog);
        djlTurn = false;
        skipResults = 0;
        held = undefined;
        finish = undefined;
        fail = undefined;
      }
    },
    // Like typing while Claude works in its own terminal: the message joins the running work,
    // which Claude takes up at its next step, or right after it when it was already finishing.
    async steer(turn) {
      if (closed || turn.nativeCommand || (!djlTurn && providerRun === "idle")) return false;
      const content = await userContent(turn);
      if (closed || (!djlTurn && providerRun === "idle")) return false;
      lastActivity = Date.now();
      push({
        type: "user",
        session_id: id,
        parent_tool_use_id: null,
        message: { role: "user", content },
      });
      return true;
    },
    async interrupt() {
      if (closed || (!djlTurn && providerRun === "idle")) return;
      const stop = (stopping ??= Promise.withResolvers<void>());
      await bounded(runtime.interrupt());
      // Resolves once Claude reports the stopped run over; the session itself stays open.
      await bounded(stop.promise, 5000);
    },
    close,
    async commands() {
      commandList ??= await bounded(runtime.supportedCommands());
      return commandList.map((command) =>
        Object.assign(
          { name: command.name },
          command.description?.trim() ? { description: command.description.trim() } : {},
          command.argumentHint?.trim() ? { argumentHint: command.argumentHint.trim() } : {},
        ),
      );
    },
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
