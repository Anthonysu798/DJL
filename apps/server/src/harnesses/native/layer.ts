import { WorkMcpServer } from "../../work/Services/WorkMcpServer";
import { PluginsService } from "../../plugins/PluginsService";
import { Effect, Layer, ServiceMap, Option } from "effect";
import type { ProviderAdapterShape } from "../../provider/Services/ProviderAdapter";
import { ProviderAdapterRequestError, type ProviderAdapterError } from "../../provider/Errors";
import { ServerSettingsService } from "../../serverSettings";
import { applyChatAccount, chatAccountIdOf, nativeProfileOptions } from "./profile";
import type { NativeDriverFactory, NativeProvider } from "./types";
import { makeNativeAdapter } from "./adapter";
import { createCodexDriver } from "./codex";
import { transcribeNativeCodexVoice } from "./codexTranscription";
import {
  createClaudeDriverWithBackends,
  createGroupMemberClaudeDriver,
  createLentClaudeDriver,
} from "./claude";
import { BotId, type ProviderModelDescriptor } from "@djl/contracts";
import { CodingPlans } from "../../codingPlans/CodingPlans";
import { buildClaudeBackendEnv } from "../../codingPlans/backend";
import { LocalModelsService } from "../../localModels/LocalModelsService";
import { createCursorDriver } from "./cursor";
import { createGeminiDriver } from "./gemini";
import { createGroupDriverFactory } from "./group/groupDriver";
import { createLentAgents } from "./group/lentAgent";
import { GroupDriverBridge } from "../../groups/Services/GroupDriverBridge";
import { resolveAttachmentPath } from "../../attachmentStore";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { GroupMemberProvider } from "@djl/contracts";
import { createGrokDriver } from "./grok";
import { createKimiDriver } from "./kimi";
import { createIFlowDriver } from "./iflow";
import { createQwenDriver } from "./qwen";
import { createCopilotDriver } from "./copilot";
import { createPiDriver } from "./pi";
import { createCodeBuddyDriver } from "./codebuddy";
import { createMuseDriver } from "./muse";
import { createClaudeCompatibleDriverFactory } from "./claudeCompatible";
import { createDjlCloudDriverFactory } from "./djlCloud";
import { createLocalChatDriverFactory } from "./localChat";
import { ServerConfig } from "../../config";
import { VoiceTranscriptionError } from "../../voiceTranscription";

export class NativeCodexAdapter extends ServiceMap.Service<
  NativeCodexAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/CodexAdapter") {}
export class NativeClaudeAdapter extends ServiceMap.Service<
  NativeClaudeAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/ClaudeAdapter") {}
export class NativeCursorAdapter extends ServiceMap.Service<
  NativeCursorAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/CursorAdapter") {}
export class NativeGeminiAdapter extends ServiceMap.Service<
  NativeGeminiAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/GeminiAdapter") {}
export class NativeGrokAdapter extends ServiceMap.Service<
  NativeGrokAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/GrokAdapter") {}

export class NativeKimiAdapter extends ServiceMap.Service<
  NativeKimiAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/KimiAdapter") {}
export class NativeIFlowAdapter extends ServiceMap.Service<
  NativeIFlowAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/IFlowAdapter") {}
export class NativeQwenAdapter extends ServiceMap.Service<
  NativeQwenAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/QwenAdapter") {}
export class NativeCopilotAdapter extends ServiceMap.Service<
  NativeCopilotAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/CopilotAdapter") {}
export class NativeCodeBuddyAdapter extends ServiceMap.Service<
  NativeCodeBuddyAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/CodeBuddyAdapter") {}
export class NativeDjlCloudAdapter extends ServiceMap.Service<
  NativeDjlCloudAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/DjlCloudAdapter") {}
export class NativeLocalChatAdapter extends ServiceMap.Service<
  NativeLocalChatAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/LocalChatAdapter") {}
export class NativeGroupAdapter extends ServiceMap.Service<
  NativeGroupAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/GroupAdapter") {}
export class NativePiAdapter extends ServiceMap.Service<
  NativePiAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/PiAdapter") {}
export class NativeMuseAdapter extends ServiceMap.Service<
  NativeMuseAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/MuseAdapter") {}
export class NativeDoubaoAdapter extends ServiceMap.Service<
  NativeDoubaoAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/DoubaoAdapter") {}
export class NativeDeepSeekAdapter extends ServiceMap.Service<
  NativeDeepSeekAdapter,
  ProviderAdapterShape<ProviderAdapterError>
>()("djl/native/DeepSeekAdapter") {}

/**
 * Harnesses that are handed DJL's work tools (computer use included) over MCP. Pi takes tools
 * through a DJL extension rather than MCP, and local chat has no tools.
 */
const WORK_TOOL_PROVIDERS: ReadonlyArray<NativeProvider> = [
  "codex",
  "claudeAgent",
  "djlCloud",
  "cursor",
  "gemini",
  "grok",
  "kimi",
  "iflow",
  "qwen",
  "copilot",
  "codebuddy",
  "muse",
  "doubao",
  "deepseek",
];

/** Harnesses that are handed the user's connected plugins. */
// Pi reaches them through a DJL extension and DJL Cloud through its own tool loop. Local chat has
// no tools, so it is left out.
const PLUGIN_PROVIDERS: ReadonlyArray<NativeProvider> = [
  "codex",
  "claudeAgent",
  "cursor",
  "gemini",
  "grok",
  "kimi",
  "iflow",
  "qwen",
  "copilot",
  "codebuddy",
  "pi",
  "muse",
  "doubao",
  "deepseek",
  "djlCloud",
  "group",
];

export const makeConfiguredNativeAdapter = (
  provider: NativeProvider,
  baseFactory: NativeDriverFactory,
  extraModels?: () => Promise<ReadonlyArray<ProviderModelDescriptor>>,
) =>
  Effect.gen(function* () {
    const settings = yield* ServerSettingsService;
    const workTools = yield* Effect.serviceOption(WorkMcpServer);
    const plugins = yield* Effect.serviceOption(PluginsService);
    const config = yield* Effect.serviceOption(ServerConfig);
    const factory: NativeDriverFactory = async (input, sink, registration) => {
      if (Option.isNone(plugins) || !PLUGIN_PROVIDERS.includes(provider))
        return baseFactory(input, sink, registration);
      const service = plugins.value;
      // A chat must still start when plugins cannot be loaded; it just runs without them.
      // The chat's thread and folder let a bot's chat get only the bot's apps.
      const session = await Effect.runPromise(
        service
          .registerSession({ threadId: input.threadId, cwd: input.cwd })
          .pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("plugins unavailable for session", cause).pipe(
                Effect.as(undefined),
              ),
            ),
          ),
      );
      if (!session) return baseFactory(input, sink, registration);
      const release = () => void Effect.runPromise(service.unregisterSession(session.bearerToken));
      try {
        const driver = await baseFactory(input, sink, registration, session);
        return {
          ...driver,
          close: () => {
            try {
              driver.close();
            } finally {
              release();
            }
          },
        };
      } catch (error) {
        release();
        throw error;
      }
    };
    const scopedFactory: NativeDriverFactory = async (input, sink) => {
      if (!WORK_TOOL_PROVIDERS.includes(provider) || Option.isNone(workTools) || !input.cwd)
        return factory(input, sink);
      const tools = workTools.value;
      const registration = await Effect.runPromise(
        tools.registerSession({
          threadId: input.threadId,
          provider,
          requestComputerApproval: async (request, signal) => {
            const answer = await sink.request(
              "command_execution_approval",
              {
                tool: request.tool,
                input: request.arguments,
                computerControl: true,
                foreground: request.foreground,
              },
              signal,
              request.computerApp
                ? {
                    computerApp: request.computerApp,
                    ...(request.computerAppBundleId
                      ? { computerAppBundleId: request.computerAppBundleId }
                      : {}),
                    ...(request.computerAppOpensFiles ? { computerAppOpensFiles: true } : {}),
                  }
                : undefined,
            );
            return typeof answer === "string" ? answer : "decline";
          },
          authorizedRoot: input.cwd,
          ...(Option.isSome(config) ? { attachmentsRoot: config.value.attachmentsDir } : {}),
        }),
      );
      try {
        const driver = await factory(input, sink, registration);
        return {
          ...driver,
          send: async (request) => {
            const computerTurnId = await registration.computer?.begin(
              request.computerControl,
              request.computerActivityHistory === true,
            );
            try {
              await driver.send(request);
            } finally {
              if (computerTurnId) await registration.computer?.end(computerTurnId);
            }
          },
          interrupt: async () => {
            registration.stopComputer?.();
            await registration.computer?.end();
            await driver.interrupt();
          },
          close: () => {
            registration.stopComputer?.();
            void registration.computer?.end().catch(() => undefined);
            try {
              driver.close();
            } finally {
              void Effect.runPromise(tools.unregisterSession(registration.bearerToken)).catch(
                () => undefined,
              );
            }
          },
        };
      } catch (error) {
        await Effect.runPromise(tools.unregisterSession(registration.bearerToken));
        throw error;
      }
    };
    const adapter = yield* makeNativeAdapter(
      provider,
      scopedFactory,
      async () => nativeProfileOptions(provider, await Effect.runPromise(settings.getSettings)),
      extraModels,
      async (options) =>
        applyChatAccount(provider, options, await Effect.runPromise(settings.getSettings)),
      Option.getOrUndefined(config)?.attachmentsDir,
      async (options) =>
        chatAccountIdOf(provider, options, await Effect.runPromise(settings.getSettings)),
    );
    if (provider !== "codex") return adapter;
    return {
      ...adapter,
      transcribeVoice: (input) =>
        Effect.tryPromise({
          try: async () =>
            transcribeNativeCodexVoice(
              input,
              nativeProfileOptions("codex", await Effect.runPromise(settings.getSettings)),
            ),
          catch: (cause) =>
            new ProviderAdapterRequestError({
              provider: "codex",
              method: "transcribeVoice",
              detail: cause instanceof Error ? cause.message : "Native voice transcription failed.",
              ...(cause instanceof VoiceTranscriptionError ? { cause } : {}),
            }),
        }),
    } satisfies ProviderAdapterShape<ProviderAdapterError>;
  });

const NativeClaudeAdapterLive = Layer.effect(
  NativeClaudeAdapter,
  Effect.gen(function* () {
    const plans = yield* Effect.serviceOption(CodingPlans);
    return yield* makeConfiguredNativeAdapter(
      "claudeAgent",
      createClaudeDriverWithBackends(async (backend) => {
        if (backend.kind === "default") return undefined;
        const key = Option.isSome(plans) ? await plans.value.readKey(backend.plan.id) : null;
        return buildClaudeBackendEnv(process.env, backend, key ?? undefined);
      }),
      async () => (Option.isSome(plans) ? await plans.value.connectedModels() : []),
    );
  }),
);

/**
 * Local chat streams from the user's Ollama or LM Studio, never from DJL's old copy; in the desktop
 * app a stopped Ollama starts on a turn.
 */
const NativeLocalChatAdapterLive = Layer.effect(
  NativeLocalChatAdapter,
  Effect.gen(function* () {
    const localModels = yield* Effect.serviceOption(LocalModelsService);
    const config = yield* Effect.serviceOption(ServerConfig);
    return yield* makeConfiguredNativeAdapter(
      "localChat",
      createLocalChatDriverFactory({
        ...(Option.isSome(config) ? { stateDir: config.value.stateDir } : {}),
        // Only the desktop app manages runtimes; elsewhere every start fails by design.
        ...(Option.isSome(localModels) && Option.isSome(config) && config.value.mode === "desktop"
          ? {
              ensureOllama: (modelSlug: string) =>
                Effect.runPromise(localModels.value.ensureRuntimeForModel(modelSlug)),
            }
          : {}),
      }),
    );
  }),
);

const MAX_PASTED_SKILL_CHARS = 24_000;

const NativeGroupAdapterLive = Layer.effect(
  NativeGroupAdapter,
  Effect.gen(function* () {
    const settings = yield* ServerSettingsService;
    const bridge = yield* GroupDriverBridge;
    const config = yield* ServerConfig;
    const plugins = yield* Effect.serviceOption(PluginsService);
    // A member that is a DJL Bot gets a session of its own, limited to the bot's apps. When it
    // cannot be registered the member runs with no apps, never with the group's.
    const botPlugins = async (botId: string) => {
      if (Option.isNone(plugins)) return null;
      const service = plugins.value;
      const session = await Effect.runPromise(
        service
          .registerSession({ botId: BotId.makeUnsafe(botId) })
          .pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("plugins unavailable for a bot group member", cause).pipe(
                Effect.as(undefined),
              ),
            ),
          ),
      );
      if (!session) return null;
      return {
        session,
        release: () => void Effect.runPromise(service.unregisterSession(session.bearerToken)),
      };
    };
    // Members run the plain drivers: DJL's work tools are registered per thread, and every
    // member shares the group's thread.
    const childFactories = {
      codex: createCodexDriver,
      claudeAgent: createGroupMemberClaudeDriver,
      cursor: createCursorDriver,
      gemini: createGeminiDriver,
      grok: createGrokDriver,
      kimi: createKimiDriver,
      iflow: createIFlowDriver,
      qwen: createQwenDriver,
      codebuddy: createCodeBuddyDriver,
      pi: createPiDriver,
    };
    const childOptions = async (provider: GroupMemberProvider) =>
      nativeProfileOptions(provider, await Effect.runPromise(settings.getSettings));
    bridge.attachLentAgents(
      createLentAgents({
        childFactories: { claudeAgent: createLentClaudeDriver },
        childOptions,
        workRoot: join(config.stateDir, "lent-agents"),
      }),
    );
    return yield* makeConfiguredNativeAdapter(
      "group",
      createGroupDriverFactory({
        bridge: () => bridge.current(),
        childFactories,
        childOptions,
        resolveAttachment: (attachment) =>
          resolveAttachmentPath({ attachmentsDir: config.attachmentsDir, attachment }),
        readSkill: async (path) =>
          (await readFile(path, "utf8")).trim().slice(0, MAX_PASTED_SKILL_CHARS),
        botPlugins,
      }),
    );
  }),
);

export const NativeHarnessesLive = Layer.mergeAll(
  NativeGroupAdapterLive,
  Layer.effect(NativeCodexAdapter, makeConfiguredNativeAdapter("codex", createCodexDriver)),
  NativeClaudeAdapterLive,
  Layer.effect(NativeCursorAdapter, makeConfiguredNativeAdapter("cursor", createCursorDriver)),
  Layer.effect(NativeGeminiAdapter, makeConfiguredNativeAdapter("gemini", createGeminiDriver)),
  Layer.effect(NativeGrokAdapter, makeConfiguredNativeAdapter("grok", createGrokDriver)),
  Layer.effect(NativeKimiAdapter, makeConfiguredNativeAdapter("kimi", createKimiDriver)),
  Layer.effect(NativeIFlowAdapter, makeConfiguredNativeAdapter("iflow", createIFlowDriver)),
  Layer.effect(NativeQwenAdapter, makeConfiguredNativeAdapter("qwen", createQwenDriver)),
  Layer.effect(NativeCopilotAdapter, makeConfiguredNativeAdapter("copilot", createCopilotDriver)),
  Layer.effect(
    NativeCodeBuddyAdapter,
    makeConfiguredNativeAdapter("codebuddy", createCodeBuddyDriver),
  ),
  Layer.effect(NativePiAdapter, makeConfiguredNativeAdapter("pi", createPiDriver)),
  Layer.effect(NativeMuseAdapter, makeConfiguredNativeAdapter("muse", createMuseDriver)),
  Layer.effect(
    NativeDoubaoAdapter,
    Effect.gen(function* () {
      const config = yield* ServerConfig;
      return yield* makeConfiguredNativeAdapter(
        "doubao",
        createClaudeCompatibleDriverFactory({ provider: "doubao", secretsDir: config.secretsDir }),
      );
    }),
  ),
  Layer.effect(
    NativeDeepSeekAdapter,
    Effect.gen(function* () {
      const config = yield* ServerConfig;
      return yield* makeConfiguredNativeAdapter(
        "deepseek",
        createClaudeCompatibleDriverFactory({
          provider: "deepseek",
          secretsDir: config.secretsDir,
        }),
      );
    }),
  ),
  Layer.effect(
    NativeDjlCloudAdapter,
    Effect.gen(function* () {
      const config = yield* ServerConfig;
      return yield* makeConfiguredNativeAdapter(
        "djlCloud",
        createDjlCloudDriverFactory({ secretsDir: config.secretsDir }),
      );
    }),
  ),
  NativeLocalChatAdapterLive,
);
