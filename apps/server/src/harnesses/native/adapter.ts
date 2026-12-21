import { randomUUID } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import {
  ProviderRuntimeEvent,
  ProviderApprovalPolicy,
  RuntimeTurnTiming,
  ProviderSandboxMode,
  ProviderStartOptions,
  ThreadId,
  TurnId,
  type CanonicalRequestType,
  type ProviderSendTurnInput,
  type ProviderSession,
  type ProviderUserInputAnswers,
  type ProviderApprovalDecision,
  type ProviderListCommandsResult,
  type ProviderNativeCommandDescriptor,
  type ProviderListModelsResult,
  type ProviderModelDescriptor,
  type ProviderSessionStartInput,
} from "@djl/contracts";
import {
  backendKeyLabel,
  LOCAL_MODEL_MOVED_MESSAGE,
  modelBackendKey,
  modelBackendLabel,
  parseModelBackend,
} from "../../codingPlans/backend";
import { Effect, Queue, Schema, Stream } from "effect";
import {
  ProviderAdapterRequestError,
  UnusableSavedSessionError,
  type ProviderAdapterError,
} from "../../provider/Errors";
import type { ProviderAdapterShape } from "../../provider/Services/ProviderAdapter";
import { nativeTurn, withAttachedFiles } from "./attachments";
import { fakeUsageLimitError } from "./devFakeUsageLimit";
import { mergeNativeProfile, profileAccountDir } from "./profile";
import { nativeQuestions, nativeApprovalDetail } from "./requests";
import { bounded } from "./protocol";
import {
  nativeTurnCommandsOf,
  type NativeDriver,
  type NativeDriverFactory,
  type NativeProvider,
  type NativeSink,
} from "./types";
import { nativePermissionModes, recordPermissionRejection } from "./permissionCapabilities";
import { isClaudeCallActive } from "../../voice/claudeCall";

const NativeResumeCursor = Schema.Struct({
  nativeSessionId: Schema.NonEmptyString,
  approvalPolicy: Schema.optional(ProviderApprovalPolicy),
  sandboxMode: Schema.optional(ProviderSandboxMode),
  providerOptions: Schema.optional(ProviderStartOptions),
  /** Coding plan backend the native session was started on (absent = default; `ollama` is old). */
  modelBackend: Schema.optional(Schema.String),
});

// Only Claude Code and Codex route plan models through a model-slug prefix.
const backendOf = (provider: NativeProvider, model: string | undefined) =>
  provider === "claudeAgent" || provider === "codex" ? parseModelBackend(model) : undefined;

const assertSameBackend = (
  provider: NativeProvider,
  current: string,
  model: string | undefined,
) => {
  const next = backendOf(provider, model);
  if (next && modelBackendKey(next) !== current)
    throw new Error(
      `This chat runs on ${backendKeyLabel(current)}. Start a new chat to use ${modelBackendLabel(next)}.`,
    );
};

// Waits briefly for a finishing turn to clear, so a late steer can start the next turn.
const settled = async (state: SessionState, turnId: string) => {
  for (let attempt = 0; attempt < 100 && state.session.activeTurnId === turnId; attempt += 1)
    await new Promise((resolve) => setTimeout(resolve, 20));
};

// Waits for a turn the CLI started on its own to end, so a new message can start the next one.
const idle = async (state: SessionState) => {
  for (let waited = 0; state.session.activeTurnId && !state.stopped; waited += 250) {
    if (waited > 60 * 60_000) throw new Error("A native turn is already running");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (state.stopped) throw new Error("The native session stopped");
};

/** A new chat's CLI started ahead of its first message (see prewarm in makeNativeAdapter). */
interface WarmSession {
  /** What it was started with; the chat must start with exactly the same. */
  key: string;
  /** Resolves to nothing when the CLI could not start. */
  driver: Promise<NativeDriver | undefined>;
  /** The chat's sink, once the chat has adopted it. */
  sink?: NativeSink;
  dead: boolean;
  timer: ReturnType<typeof setTimeout>;
}
// An unsent draft keeps its CLI this long; a few drafts at most keep one at a time.
const WARM_SESSION_IDLE_MS = 10 * 60_000;
// The spare kept for the next Home chat plus two drafts of chats in projects.
const MAX_WARM_SESSIONS = 3;
// Model lists do not depend on the folder, so one discovery serves every chat for a while.
const MODEL_LIST_TTL_MS = 10 * 60_000;

/** A start input as stable text, whatever order its fields were written in. */
const startKey = (input: ProviderSessionStartInput) =>
  JSON.stringify(input, (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : value,
  );

/** How a session's CLI became ready (epoch ms), kept for its first reply's timing. */
interface SessionStart {
  start: "warm" | "cold" | "restart";
  requestedAt: number;
  readyAt: number;
}

/** A DJL turn's moments so far (epoch ms). */
interface TurnClock {
  acceptedAt: number;
  sentAt: number;
  firstTokenAt?: number;
  /** Set on the session's first turn only. */
  session?: SessionStart;
}

interface SessionState {
  session: ProviderSession;
  /** Until the first turn takes it. */
  sessionStart?: SessionStart | undefined;
  turnClock?: TurnClock | undefined;
  modelBackend: string;
  profileOptions: ProviderStartOptions;
  /** The subscription account this session runs on, for tagging its limit readings. */
  accountId: string | undefined;
  driver?: NativeDriver;
  stopped: boolean;
  completed: boolean;
  /** The running turn was started by the CLI itself (a goal continuing), not by a message. */
  providerTurn: boolean;
  /** The CLI started its own turn while DJL's turn was still finishing; it starts right after. */
  pendingProviderTurn: boolean;
  /** The objective of a goal the CLI last reported active, so a stop can say it ended. */
  activeGoal: { objective?: string } | undefined;
  pending: Map<
    string,
    {
      type: CanonicalRequestType;
      resolve: (answer: ProviderApprovalDecision | ProviderUserInputAnswers) => void;
    }
  >;
}

export const makeNativeAdapter = (
  provider: NativeProvider,
  factory: NativeDriverFactory,
  readProfile: () => Promise<ProviderStartOptions> = async () => ({}),
  /** Extra picker models (connected coding plans) appended to the live list. */
  extraModels: () => Promise<ReadonlyArray<ProviderModelDescriptor>> = async () => [],
  // Resolves the account a chat chose into its folder (server-owned; see applyChatAccount).
  applyAccount: (options: ProviderStartOptions) => Promise<ProviderStartOptions> = async (
    options,
  ) => options,
  /** Where chat attachments are saved; without it a turn cannot carry any. */
  attachmentsDir?: string,
  // Names the subscription account a resolved profile runs on (see chatAccountIdOf).
  accountIdOf: (options: ProviderStartOptions) => Promise<string | undefined> = async () =>
    undefined,
) =>
  Effect.gen(function* () {
    const queue = yield* Queue.unbounded<ProviderRuntimeEvent>();
    const sessions = new Map<string, SessionState>();
    // When each chat's last turn ended; kept across stops and restarts, so a message queued
    // behind it counts from when it could start.
    const lastTurnDoneAt = new Map<string, number>();
    const decode = Schema.decodeUnknownSync(ProviderRuntimeEvent);
    const decodeTiming = Schema.decodeUnknownSync(RuntimeTurnTiming);
    const turnCommands = nativeTurnCommandsOf(provider);
    // `/goal` descriptors per profile (the folder does not change them); a live chat answers for
    // itself.
    const commandCache = new Map<string, ProviderListCommandsResult>();
    const modelCache = new Map<string, { at: number; result: ProviderListModelsResult }>();
    const emit = (state: SessionState, event: Record<string, unknown>) => {
      if (event.type === "thread.goal.updated") {
        const goal = event.payload as { status?: string; objective?: string };
        state.activeGoal =
          goal.status === "active"
            ? goal.objective
              ? { objective: goal.objective }
              : {}
            : undefined;
      }
      const canonical = decode({
        eventId: randomUUID(),
        provider,
        threadId: state.session.threadId,
        createdAt: new Date().toISOString(),
        ...(state.session.activeTurnId ? { turnId: state.session.activeTurnId } : {}),
        ...(state.driver ? { providerRefs: { providerThreadId: state.driver.id } } : {}),
        ...event,
        ...(typeof event.itemId === "string" && state.session.activeTurnId
          ? { itemId: `${state.session.activeTurnId}:${event.itemId}` }
          : {}),
      });
      Effect.runSync(Queue.offer(queue, canonical));
    };
    const startProviderTurn = (state: SessionState) => {
      if (state.stopped) return;
      if (state.session.activeTurnId) {
        if (!state.providerTurn) state.pendingProviderTurn = true;
        return;
      }
      state.completed = false;
      state.providerTurn = true;
      state.session = {
        ...state.session,
        status: "running",
        activeTurnId: TurnId.makeUnsafe(randomUUID()),
        updatedAt: new Date().toISOString(),
      };
      emit(state, { type: "turn.started", payload: {} });
    };
    // Where a DJL turn's wait went, counted from when its message was sent.
    const timingOf = (state: SessionState, clock: TurnClock, doneAt: number) => {
      const since = (at: number) => at - clock.acceptedAt;
      const startup = clock.session ? state.driver?.startup?.() : undefined;
      const hooks = startup?.hooks?.toSorted((a, b) => b.ms - a.ms);
      return {
        provider,
        start: clock.session?.start ?? "reused",
        acceptedAt: new Date(clock.acceptedAt).toISOString(),
        ...(clock.session
          ? {
              sessionMs: since(clock.session.requestedAt),
              readyMs: since(startup?.readyAt ?? clock.session.readyAt),
            }
          : {}),
        ...(startup ? { spawnMs: since(startup.spawnedAt) } : {}),
        ...(startup?.hooksStartedAt !== undefined
          ? { hooksMs: since(startup.hooksStartedAt) }
          : {}),
        ...(startup?.hooksEndedAt !== undefined ? { hooksEndMs: since(startup.hooksEndedAt) } : {}),
        sentMs: since(clock.sentAt),
        ...(startup?.preparedAt !== undefined ? { preparedMs: since(startup.preparedAt) } : {}),
        ...(startup?.mcpPending?.length ? { mcpPending: [...startup.mcpPending] } : {}),
        ...(clock.firstTokenAt !== undefined ? { firstTokenMs: since(clock.firstTokenAt) } : {}),
        doneMs: since(doneAt),
        ...(hooks?.length ? { hooks } : {}),
      };
    };
    const complete = (
      state: SessionState,
      status: "completed" | "failed" | "interrupted",
      errorMessage?: string,
      /** Completes only this turn; a late result must not end a turn that began after it. */
      turnId?: string,
    ) => {
      if (!state.session.activeTurnId || state.completed) return;
      if (turnId !== undefined && state.session.activeTurnId !== turnId) return;
      state.completed = true;
      state.providerTurn = false;
      const doneAt = Date.now();
      // Timing is a nicety: a report it cannot record must never keep the turn running.
      let timing: RuntimeTurnTiming | undefined;
      try {
        timing = state.turnClock && decodeTiming(timingOf(state, state.turnClock, doneAt));
      } catch {
        timing = undefined;
      }
      state.turnClock = undefined;
      lastTurnDoneAt.set(state.session.threadId, doneAt);
      emit(state, {
        type: "turn.completed",
        payload: {
          state: status,
          ...(errorMessage ? { errorMessage } : {}),
          ...(timing ? { timing } : {}),
        },
      });
      for (const pending of state.pending.values()) pending.resolve("cancel");
      const { activeTurnId: _, ...session } = state.session;
      state.session = {
        ...session,
        status: status === "failed" ? "error" : "ready",
        updatedAt: new Date().toISOString(),
      };
      if (state.pendingProviderTurn) {
        state.pendingProviderTurn = false;
        startProviderTurn(state);
      }
    };
    const stop = (state: SessionState, announce = true) => {
      if (state.stopped) return;
      state.stopped = true;
      complete(state, "interrupted");
      // The CLI process goes with the session, and so does a goal it was still pursuing.
      if (state.activeGoal)
        emit(state, {
          type: "thread.goal.updated",
          payload: { status: "ended", ...state.activeGoal },
        });
      for (const pending of state.pending.values()) pending.resolve("cancel");
      state.driver?.close();
      state.session = { ...state.session, status: "closed" };
      // A restart may already have put its replacement under this thread id.
      if (sessions.get(state.session.threadId) === state) sessions.delete(state.session.threadId);
      if (announce)
        emit(state, {
          type: "session.exited",
          payload: { reason: "Native runtime stopped", exitKind: "graceful" },
        });
    };
    const requireSession = (threadId: string) => {
      const state = sessions.get(threadId);
      if (!state?.driver || state.stopped)
        throw new Error(`No active ${provider} session for this task`);
      return state;
    };
    const attempt = <A>(method: string, run: () => Promise<A>) =>
      Effect.tryPromise({
        try: run,
        catch: (cause) =>
          cause instanceof UnusableSavedSessionError
            ? cause
            : new ProviderAdapterRequestError({
                provider,
                method,
                detail: cause instanceof Error ? cause.message : "Native runtime operation failed",
              }),
      });
    const assertWorkspace = async (input: ProviderSessionStartInput) => {
      // Hosted and Local chat never read the workspace; agent runtimes still require it.
      if (provider === "djlCloud" || provider === "localChat") return;
      if (!input.cwd || !isAbsolute(input.cwd))
        throw new Error("Native sessions require an explicit absolute project directory");
      const directory = await stat(input.cwd).catch(() => null);
      if (!directory?.isDirectory())
        throw new Error(
          `Working folder is unavailable: ${input.cwd}. Choose an existing project folder before retrying.`,
        );
    };
    // What a session starts with: the chat's request, its saved cursor and the chosen account.
    const resolveStart = async (
      input: ProviderSessionStartInput,
      configured: ProviderStartOptions,
    ) => {
      if (input.modelSelection && input.modelSelection.provider !== provider)
        throw new Error("Model provider does not match runtime");
      // A cleared binding stores its cursor as null: that chat simply starts fresh. One this
      // version cannot read (corrupt, or written by another version) is reported, so the chat can
      // start over with its transcript instead of failing here on every message.
      let saved: typeof NativeResumeCursor.Type | undefined;
      try {
        saved =
          input.resumeCursor == null
            ? undefined
            : Schema.decodeUnknownSync(NativeResumeCursor)(input.resumeCursor);
      } catch (error) {
        throw new UnusableSavedSessionError({
          provider,
          detail: (error as Error).message,
          cause: error,
        });
      }
      if (saved?.modelBackend === "ollama") throw new Error(LOCAL_MODEL_MOVED_MESSAGE);
      const startBackend = backendOf(provider, input.modelSelection?.model);
      const modelBackend = startBackend ? modelBackendKey(startBackend) : "default";
      if (saved && startBackend)
        assertSameBackend(provider, saved.modelBackend ?? "default", input.modelSelection?.model);
      const approvalPolicy = input.approvalPolicy ?? saved?.approvalPolicy;
      const sandboxMode = input.sandboxMode ?? saved?.sandboxMode;
      const providerOptions = await applyAccount(
        mergeNativeProfile(provider, saved?.providerOptions ?? configured, input.providerOptions),
      );
      // A session lives in its account's folder: never resume it under a different account.
      const accountChanged =
        saved !== undefined &&
        profileAccountDir(provider, saved.providerOptions) !==
          profileAccountDir(provider, providerOptions);
      // Claude Code brings a session over from the folder it was made in (see claudeSessionFile),
      // so it resumes under the new account. Any other runtime cannot: its chat starts again with
      // its transcript rather than quietly in an empty session.
      if (accountChanged && provider !== "claudeAgent")
        throw new UnusableSavedSessionError({
          provider,
          detail: "the chat's session belongs to another account",
        });
      const { resumeCursor: _savedCursor, ...inputWithoutResume } = input;
      const effectiveInput = {
        ...(saved === undefined ? inputWithoutResume : input),
        providerOptions,
        ...(approvalPolicy !== undefined ? { approvalPolicy } : {}),
        ...(sandboxMode !== undefined ? { sandboxMode } : {}),
      };
      return { effectiveInput, providerOptions, approvalPolicy, sandboxMode, modelBackend };
    };
    // A new chat's CLI, started while its first message is still being written. The chat adopts
    // it when it starts exactly as warmed; anything else closes it and starts fresh.
    const warm = new Map<string, WarmSession>();
    const discardWarm = (threadId: string, entry: WarmSession) => {
      if (warm.get(threadId) === entry) warm.delete(threadId);
      clearTimeout(entry.timer);
      entry.dead = true;
      void entry.driver.then((driver) => driver?.close());
    };
    const adoptWarm = async (
      threadId: string,
      effectiveInput: ProviderSessionStartInput,
      sink: NativeSink,
    ): Promise<NativeDriver | undefined> => {
      const entry = warm.get(threadId);
      if (!entry) return undefined;
      if (entry.dead || entry.key !== startKey(effectiveInput)) {
        discardWarm(threadId, entry);
        return undefined;
      }
      warm.delete(threadId);
      clearTimeout(entry.timer);
      entry.sink = sink;
      return entry.driver;
    };
    // Set once everything stops for shutdown: a late warm request must not start a CLI then.
    let closed = false;
    // The latest warm request per chat: one overtaken while it read its settings is dropped, so
    // older settings never replace newer ones.
    const latestWarmRequest = new Map<string, symbol>();
    const prewarm = async (input: ProviderSessionStartInput) => {
      if (closed || sessions.has(input.threadId)) return;
      const request = Symbol(input.threadId);
      latestWarmRequest.set(input.threadId, request);
      await assertWorkspace(input);
      const { effectiveInput } = await resolveStart(input, await readProfile());
      const key = startKey(effectiveInput);
      if (latestWarmRequest.get(input.threadId) !== request) return;
      latestWarmRequest.delete(input.threadId);
      // Nothing below awaits, so two prewarms of one chat cannot both start a CLI.
      if (closed || sessions.has(input.threadId)) return;
      const current = warm.get(input.threadId);
      if (current && !current.dead && current.key === key) {
        current.timer.refresh();
        return;
      }
      if (current) discardWarm(input.threadId, current);
      const oldest = warm.size >= MAX_WARM_SESSIONS ? [...warm][0] : undefined;
      if (oldest) discardWarm(oldest[0], oldest[1]);
      const entry: WarmSession = {
        key,
        dead: false,
        driver: Promise.resolve(undefined),
        timer: setTimeout(() => discardWarm(input.threadId, entry), WARM_SESSION_IDLE_MS),
      };
      const forward: NativeSink = {
        emit: (event) => entry.sink?.emit(event),
        // Nothing can be approved before the chat exists.
        request: (type, args, signal, options) =>
          entry.sink ? entry.sink.request(type, args, signal, options) : Promise.resolve("cancel"),
        fail: (error) => (entry.sink ? entry.sink.fail(error) : discardWarm(input.threadId, entry)),
        providerTurnStarted: () => entry.sink?.providerTurnStarted?.(),
        providerTurnCompleted: (status, errorMessage) =>
          entry.sink?.providerTurnCompleted?.(status, errorMessage),
        emitThreadEvent: (event) => entry.sink?.emitThreadEvent?.(event),
      };
      warm.set(input.threadId, entry);
      entry.driver = factory(effectiveInput, forward).catch(() => {
        discardWarm(input.threadId, entry);
        return undefined;
      });
    };
    const validateTurn = (input: ProviderSendTurnInput, state: SessionState) => {
      if (!input.input?.trim()) throw new Error("A text prompt is required");
      // Attachments travel as saved paths (see nativeTurn). Skills are already inlined into the
      // prompt text upstream, so bridges may ignore the references.
      if (input.mentions?.length || input.workTurnPolicy)
        throw new Error("This native bridge currently accepts text prompts only");
      if (input.modelSelection && input.modelSelection.provider !== provider)
        throw new Error("Model provider does not match runtime");
      if (input.modelSelection)
        assertSameBackend(provider, state.modelBackend, input.modelSelection.model);
      if (input.interactionMode === "plan" && provider === "codex")
        throw new Error("Native Codex plan mode is not implemented");
      if (input.nativeCommand && !turnCommands.names.includes(input.nativeCommand.name))
        throw new Error(`/${input.nativeCommand.name} is not available for this provider`);
    };
    const beginTurn = (state: SessionState, input: ProviderSendTurnInput) => {
      validateTurn(input, state);
      const turn = nativeTurn(provider, attachmentsDir, input);
      const turnId = TurnId.makeUnsafe(randomUUID());
      // A message queued behind the previous reply counts from when it could start.
      const sentAt = Date.now();
      const accepted = Date.parse(input.acceptedAt ?? "");
      state.turnClock = {
        acceptedAt: Math.min(
          sentAt,
          Math.max(
            Number.isNaN(accepted) ? sentAt : accepted,
            lastTurnDoneAt.get(state.session.threadId) ?? 0,
          ),
        ),
        sentAt,
        ...(state.sessionStart ? { session: state.sessionStart } : {}),
      };
      state.sessionStart = undefined;
      state.completed = false;
      state.session = {
        ...state.session,
        status: "running",
        activeTurnId: turnId,
        updatedAt: new Date().toISOString(),
      };
      emit(state, { type: "turn.started", payload: {} });
      const fakeLimit = fakeUsageLimitError(provider, state.profileOptions);
      const sent = fakeLimit
        ? Promise.reject(new Error(fakeLimit))
        : withAttachedFiles(turn, attachmentTextDir).then((ready) => state.driver!.send(ready));
      void sent.then(
        () => complete(state, "completed", undefined, turnId),
        (error: unknown) => {
          if (!state.stopped) {
            recordPermissionRejection(
              provider,
              state.session.runtimeMode,
              state.profileOptions,
              error,
            );
            complete(
              state,
              "failed",
              error instanceof Error ? error.message : "Native turn failed",
              turnId,
            );
            stop(state);
          }
        },
      );
      return { threadId: input.threadId, turnId, resumeCursor: state.session.resumeCursor };
    };
    const unsupported = (method: string) =>
      attempt(method, async () => {
        throw new Error(`${method} is not supported by the native ${provider} bridge`);
      });
    // Text extracted from attached PDF and Office files, kept only while this adapter lives.
    let textDir: Promise<string> | undefined;
    const attachmentTextDir = () => (textDir ??= mkdtemp(join(tmpdir(), "djl-attachment-text-")));
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        for (const state of sessions.values()) stop(state);
        void textDir?.then((dir) => rm(dir, { recursive: true, force: true }));
      }),
    );
    const adapter: ProviderAdapterShape<ProviderAdapterError> = {
      provider,
      getComposerCapabilities: () =>
        attempt("getComposerCapabilities", async () => ({
          provider,
          supportsSkillMentions: false,
          supportsSkillDiscovery: false,
          supportsNativeSlashCommandDiscovery: turnCommands.names.length > 0,
          supportsPluginMentions: false,
          supportsPluginDiscovery: false,
          supportsRuntimeModelList: true,
          permissionModes: await nativePermissionModes(provider, await readProfile()),
        })),
      capabilities: {
        sessionModelSwitch: "in-session",
        conversationRollback: "restart-session",
        supportsRuntimeModelList: true,
        supportsSkillMentions: false,
        supportsSkillDiscovery: false,
        supportsNativeSlashCommandDiscovery: turnCommands.names.length > 0,
        supportsPluginMentions: false,
        supportsPluginDiscovery: false,
        supportsTurnSteering:
          provider === "group" || provider === "codex" || provider === "claudeAgent",
        supportsLiveTurnDiffPatch: false,
        ...(turnCommands.names.length > 0
          ? {
              nativeTurnCommands: turnCommands.names,
              nativeTurnCommandContext: turnCommands.context,
            }
          : {}),
      },
      prewarmSession: (input) => attempt("prewarmSession", () => prewarm(input)),
      discardPrewarm: (threadId) =>
        Effect.sync(() => {
          // A warm request still reading its settings is dropped too.
          latestWarmRequest.delete(threadId);
          const entry = warm.get(threadId);
          if (entry) discardWarm(threadId, entry);
        }),
      startSession: (input) =>
        attempt("startSession", async () => {
          const requestedAt = Date.now();
          // Claude Code runs this chat's session for a call; a second Claude would split it.
          if (provider === "claudeAgent" && isClaudeCallActive(input.threadId))
            throw new Error("Claude is on a call in this chat. Hang up to send a message here.");
          await assertWorkspace(input);
          const configured = await readProfile();
          // A restart (new permission mode, model or account) replaces the live session. No exit
          // is announced: the chat carries on in the session started below.
          const previous = sessions.get(input.threadId);
          if (previous) stop(previous, false);
          const { effectiveInput, providerOptions, approvalPolicy, sandboxMode, modelBackend } =
            await resolveStart(input, configured);
          const accountId = await accountIdOf(providerOptions);
          const now = new Date().toISOString();
          const state: SessionState = {
            modelBackend,
            profileOptions: providerOptions,
            accountId,
            session: {
              provider,
              threadId: input.threadId,
              cwd: input.cwd,
              ...(input.modelSelection ? { model: input.modelSelection.model } : {}),
              runtimeMode: input.runtimeMode,
              status: "connecting",
              createdAt: now,
              updatedAt: now,
            },
            stopped: false,
            completed: false,
            providerTurn: false,
            pendingProviderTurn: false,
            activeGoal: undefined,
            pending: new Map(),
          };
          sessions.set(input.threadId, state);
          const sink: NativeSink = {
            emit: (event) => {
              if (state.stopped || !state.session.activeTurnId || state.completed) return;
              if (event.type === "turn.completed") {
                complete(state, "interrupted");
                return;
              }
              if (event.type === "content.delta" && state.turnClock)
                state.turnClock.firstTokenAt ??= Date.now();
              // Limits belong to one account; the web must not show them on another one's card.
              if (event.type === "account.rate-limits.updated" && accountId) {
                emit(state, {
                  ...event,
                  payload: { ...(event.payload as object), cliAccountId: accountId },
                });
                return;
              }
              emit(state, event);
            },
            providerTurnStarted: () => startProviderTurn(state),
            providerTurnCompleted: (status, errorMessage) => {
              if (state.pendingProviderTurn) {
                state.pendingProviderTurn = false;
                return;
              }
              if (state.providerTurn)
                complete(state, status, errorMessage, state.session.activeTurnId);
            },
            emitThreadEvent: (event) => {
              if (!state.stopped) emit(state, event);
            },
            fail: (error) => {
              if (!state.stopped) {
                recordPermissionRejection(provider, input.runtimeMode, providerOptions, error);
                complete(state, "failed", error.message);
                stop(state);
              }
            },
            request: (type, args, signal, options) => {
              if (
                state.stopped ||
                !state.session.activeTurnId ||
                state.completed ||
                signal?.aborted
              )
                return Promise.resolve("cancel");
              let requestPayload: Record<string, unknown>;
              try {
                requestPayload =
                  type === "tool_user_input"
                    ? { questions: nativeQuestions(args) }
                    : {
                        requestType: type,
                        args,
                        detail: nativeApprovalDetail(args),
                        ...(options?.computerApp
                          ? {
                              computerApp: options.computerApp,
                              ...(options.computerAppBundleId
                                ? { computerAppBundleId: options.computerAppBundleId }
                                : {}),
                              ...(options.computerAppReadOnly ? { computerAppReadOnly: true } : {}),
                            }
                          : {}),
                      };
              } catch (error) {
                return Promise.reject(error);
              }
              return new Promise((resolve) => {
                const id = randomUUID();
                const done = (answer: ProviderApprovalDecision | ProviderUserInputAnswers) => {
                  if (!state.pending.delete(id)) return;
                  clearTimeout(timer);
                  signal?.removeEventListener("abort", cancel);
                  emit(state, {
                    type: type === "tool_user_input" ? "user-input.resolved" : "request.resolved",
                    requestId: id,
                    payload:
                      type === "tool_user_input"
                        ? { answers: typeof answer === "string" ? {} : answer }
                        : {
                            requestType: type,
                            ...(typeof answer === "string"
                              ? { decision: answer }
                              : { resolution: answer }),
                          },
                  });
                  resolve(answer);
                };
                const cancel = () => done("cancel");
                const timer = setTimeout(cancel, 5 * 60_000);
                state.pending.set(id, { type, resolve: done });
                signal?.addEventListener("abort", cancel, { once: true });
                emit(state, {
                  type: type === "tool_user_input" ? "user-input.requested" : "request.opened",
                  requestId: id,
                  payload: requestPayload,
                });
              });
            },
          };
          try {
            const warmDriver = await adoptWarm(input.threadId, effectiveInput, sink);
            state.driver = warmDriver ?? (await factory(effectiveInput, sink));
            state.sessionStart = {
              start: previous ? "restart" : warmDriver ? "warm" : "cold",
              requestedAt,
              readyAt: Date.now(),
            };
            if (state.stopped) {
              state.driver.close();
              throw new Error("Session stopped during initialization");
            }
            state.session = {
              ...state.session,
              status: "ready",
              resumeCursor: {
                nativeSessionId: state.driver.id,
                ...(Object.keys(providerOptions[provider] ?? {}).length ? { providerOptions } : {}),
                ...(approvalPolicy !== undefined ? { approvalPolicy } : {}),
                ...(sandboxMode !== undefined ? { sandboxMode } : {}),
                ...(modelBackend !== "default" ? { modelBackend } : {}),
              },
            };
            emit(state, {
              type: "session.started",
              payload: { resume: state.session.resumeCursor },
            });
            return state.session;
          } catch (error) {
            recordPermissionRejection(provider, input.runtimeMode, providerOptions, error);
            stop(state);
            throw error;
          }
        }),
      sendTurn: (input) =>
        attempt("sendTurn", async () => {
          const state = requireSession(input.threadId);
          const running = state.session.activeTurnId;
          if (running) {
            const started = {
              threadId: input.threadId,
              turnId: running,
              resumeCursor: state.session.resumeCursor,
            };
            // `/goal pause` and friends run beside the turn when the CLI can take them then.
            if (input.nativeCommand && state.driver!.command) {
              validateTurn(input, state);
              await state.driver!.command(input.nativeCommand);
              return started;
            }
            if (!state.providerTurn) throw new Error("A native turn is already running");
            // A turn the CLI started itself: steer the message into it, or start after it.
            if (!input.nativeCommand && state.driver!.steer) {
              validateTurn(input, state);
              const steered = await state.driver!.steer(
                await withAttachedFiles(
                  nativeTurn(provider, attachmentsDir, input),
                  attachmentTextDir,
                ),
              );
              if (steered !== false && state.session.activeTurnId === running) return started;
            }
            await idle(state);
          }
          return beginTurn(state, input);
        }),
      // A group round takes a new message at any time; a steer with no round running starts one.
      ...(provider === "group"
        ? {
            steerTurn: (input: ProviderSendTurnInput) =>
              attempt("steerTurn", async () => {
                const state = requireSession(input.threadId);
                if (!state.driver!.steer)
                  throw new Error(`The native ${provider} bridge cannot steer`);
                const turnId = state.session.activeTurnId;
                if (turnId) {
                  if (!input.input?.trim()) throw new Error("A text prompt is required");
                  if ((await state.driver!.steer(input)) !== false)
                    return {
                      threadId: input.threadId,
                      turnId,
                      resumeCursor: state.session.resumeCursor,
                    };
                  // The running turn was finishing; start the message as the next turn.
                  await settled(state, turnId);
                  if (state.session.activeTurnId)
                    throw new Error("A native turn is already running");
                }
                return beginTurn(state, input);
              }),
          }
        : {}),
      // Claude takes a message mid-turn the way its own CLI does; with no turn running, it starts one.
      ...(provider === "claudeAgent"
        ? {
            steerTurn: (input: ProviderSendTurnInput) =>
              attempt("steerTurn", async () => {
                const state = requireSession(input.threadId);
                const turnId = state.session.activeTurnId;
                if (turnId) {
                  validateTurn(input, state);
                  if (
                    state.driver!.steer &&
                    (await state.driver!.steer(
                      await withAttachedFiles(
                        nativeTurn(provider, attachmentsDir, input),
                        attachmentTextDir,
                      ),
                    )) !== false
                  )
                    return {
                      threadId: input.threadId,
                      turnId,
                      resumeCursor: state.session.resumeCursor,
                    };
                  // The running turn was finishing; start the message as the next turn.
                  await settled(state, turnId);
                  if (state.session.activeTurnId)
                    throw new Error("A native turn is already running");
                }
                return beginTurn(state, input);
              }),
          }
        : {}),
      // Codex steers only a turn that is still running.
      ...(provider === "codex"
        ? {
            steerTurn: (input: ProviderSendTurnInput) =>
              attempt("steerTurn", async () => {
                const state = requireSession(input.threadId);
                const turnId = state.session.activeTurnId;
                if (!turnId || state.completed)
                  throw new Error("No active native turn available to steer");
                validateTurn(input, state);
                if (!state.driver?.steer)
                  throw new Error("The native driver does not support steering");
                const steered = await state.driver.steer(
                  await withAttachedFiles(
                    nativeTurn(provider, attachmentsDir, input),
                    attachmentTextDir,
                  ),
                );
                if (steered === false) throw new Error("No active native turn available to steer");
                return {
                  threadId: input.threadId,
                  turnId,
                  resumeCursor: state.session.resumeCursor,
                };
              }),
          }
        : {}),
      interruptTurn: (threadId) =>
        attempt("interruptTurn", async () => {
          const state = requireSession(threadId);
          if (provider === "claudeAgent") {
            // Like Esc in Claude's terminal: the turn stops, the CLI and its context stay.
            complete(state, "interrupted");
            await bounded(state.driver!.interrupt(), 10_000).catch(() => stop(state));
            return;
          }
          try {
            await bounded(state.driver!.interrupt(), 5000);
          } finally {
            stop(state);
          }
        }),
      respondToRequest: (threadId, requestId, decision) =>
        attempt("respondToRequest", async () => {
          const pending = requireSession(threadId).pending.get(requestId);
          if (!pending || pending.type === "tool_user_input")
            throw new Error("Unknown or expired native approval request");
          pending.resolve(decision);
        }),
      respondToUserInput: (threadId, requestId, answers) =>
        attempt("respondToUserInput", async () => {
          const pending = requireSession(threadId).pending.get(requestId);
          if (!pending || pending.type !== "tool_user_input")
            throw new Error("Unknown or expired native input request");
          pending.resolve(answers);
        }),
      stopSession: (threadId) =>
        Effect.sync(() => {
          const state = sessions.get(threadId);
          if (state) stop(state);
        }),
      stopAll: () =>
        Effect.sync(() => {
          closed = true;
          for (const state of sessions.values()) stop(state);
          for (const [threadId, entry] of warm) discardWarm(threadId, entry);
        }),
      listSessions: () => Effect.sync(() => [...sessions.values()].map((state) => state.session)),
      hasSession: (threadId) => Effect.sync(() => sessions.has(threadId)),
      readThread: () => unsupported("readThread"),
      rollbackThread: () => unsupported("rollbackThread"),
      listModels: (input) =>
        attempt("listModels", async () => {
          const providerOptions = mergeNativeProfile(provider, await readProfile(), {
            [provider]: {
              ...(input.binaryPath ? { binaryPath: input.binaryPath } : {}),
              ...(provider === "codex" && input.homePath ? { homePath: input.homePath } : {}),
              ...(provider === "cursor" && input.apiEndpoint
                ? { apiEndpoint: input.apiEndpoint }
                : {}),
            },
          });
          const existing = [...sessions.values()].find((state) => {
            const saved =
              state.session.resumeCursor === undefined
                ? undefined
                : Schema.decodeUnknownSync(NativeResumeCursor)(state.session.resumeCursor);
            return (
              state.session.cwd === input.cwd &&
              !state.stopped &&
              JSON.stringify(saved?.providerOptions) === JSON.stringify(providerOptions)
            );
          });
          const withExtras = async (result: ProviderListModelsResult) => {
            const extras = await extraModels().catch(() => []);
            return extras.length ? { ...result, models: [...result.models, ...extras] } : result;
          };
          const nativeModels = async (): Promise<ProviderListModelsResult> => {
            if (existing?.driver) return existing.driver.models();
            const key = JSON.stringify(providerOptions);
            const known = modelCache.get(key);
            if (known && Date.now() - known.at < MODEL_LIST_TTL_MS) return known.result;
            // Discovery uses the current configured profile, never another active account/profile.
            const driver = await factory(
              {
                threadId: ThreadId.makeUnsafe(randomUUID()),
                provider,
                cwd: input.cwd ?? process.cwd(),
                runtimeMode: "approval-required",
                providerOptions,
              },
              { emit: () => {}, request: async () => "cancel", fail: () => {} },
            );
            try {
              const result = await driver.models();
              modelCache.set(key, { at: Date.now(), result });
              return result;
            } finally {
              driver.close();
            }
          };
          try {
            return await withExtras(await nativeModels());
          } catch (error) {
            // A signed-out harness cannot list its own models, but coding-plan models need no
            // harness login, so they stay selectable.
            const extras = await extraModels().catch(() => []);
            if (extras.length) return { models: [...extras] };
            throw error;
          }
        }),
      listCommands: (input) =>
        attempt("listCommands", async (): Promise<ProviderListCommandsResult> => {
          const source = `${provider}.native`;
          if (turnCommands.names.length === 0) return { commands: [], source, cached: false };
          const forwarded = (commands: ReadonlyArray<ProviderNativeCommandDescriptor>) =>
            commands.filter((command) =>
              turnCommands.names.some((name) => name === command.name.toLowerCase()),
            );
          // A live chat knows its own commands (Codex hides /goal in Computer chats).
          const live = input.threadId ? sessions.get(input.threadId) : undefined;
          if (live?.driver && !live.stopped)
            return {
              commands: live.driver.commands ? forwarded(await live.driver.commands()) : [],
              source,
              cached: false,
            };
          const providerOptions = mergeNativeProfile(provider, await readProfile(), {
            [provider]: input.binaryPath ? { binaryPath: input.binaryPath } : {},
          });
          const key = JSON.stringify(providerOptions);
          const cached = commandCache.get(key);
          if (cached && !input.forceReload) return { ...cached, cached: true };
          const driver = await factory(
            {
              threadId: ThreadId.makeUnsafe(randomUUID()),
              provider,
              cwd: input.cwd,
              runtimeMode: "approval-required",
              providerOptions,
            },
            { emit: () => {}, request: async () => "cancel", fail: () => {} },
          );
          try {
            const result = {
              commands: driver.commands ? forwarded(await driver.commands()) : [],
              source,
            };
            commandCache.set(key, result);
            return { ...result, cached: false };
          } finally {
            driver.close();
          }
        }),
      streamEvents: Stream.fromQueue(queue),
    };
    return adapter;
  });
