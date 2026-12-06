import type { PluginGatewaySession } from "../../plugins/PluginGateway";
import type { WorkMcpSessionRegistration } from "../../work/Services/WorkMcpServer";
import type {
  CanonicalRequestType,
  ProviderApprovalDecision,
  ProviderListModelsResult,
  ProviderNativeCommandDescriptor,
  ProviderNativeTurnCommand,
  ProviderSendTurnInput,
  ProviderSessionStartInput,
  ProviderUserInputAnswers,
  RuntimeTurnTimingHook,
} from "@djl/contracts";
export type NativeProvider =
  | "codex"
  | "claudeAgent"
  | "cursor"
  | "gemini"
  | "grok"
  | "kimi"
  | "iflow"
  | "qwen"
  | "copilot"
  | "codebuddy"
  | "pi"
  | "muse"
  | "doubao"
  | "deepseek"
  | "djlCloud"
  | "localChat"
  | "group";
const NATIVE_PROVIDERS: Record<NativeProvider, true> = {
  codex: true,
  claudeAgent: true,
  cursor: true,
  gemini: true,
  grok: true,
  kimi: true,
  iflow: true,
  qwen: true,
  copilot: true,
  codebuddy: true,
  pi: true,
  muse: true,
  doubao: true,
  deepseek: true,
  djlCloud: true,
  localChat: true,
  group: true,
};
/** Whether a native driver in this folder serves the provider (everything but OpenCode). */
export const isNativeProvider = (provider: string): provider is NativeProvider =>
  Object.hasOwn(NATIVE_PROVIDERS, provider);
/** Native harnesses that run on this computer and open attached files themselves. */
// Local chat runs on this computer too, but it only streams text and opens no files.
export const isLocalHarness = (provider: string): boolean =>
  isNativeProvider(provider) && provider !== "djlCloud" && provider !== "localChat";
/** DJL's own computer-use approval: the app, its bundle id, and whether it runs files. */
export interface ComputerAppMarker {
  readonly computerApp?: string;
  readonly computerAppBundleId?: string;
  readonly computerAppOpensFiles?: boolean;
}

export interface NativeSink {
  emit(event: Record<string, unknown>): void;
  request(
    type: CanonicalRequestType,
    args: unknown,
    signal?: AbortSignal,
    /** DJL's own computer-use approval names its app here, out of reach of agent input. */
    options?: ComputerAppMarker,
  ): Promise<ProviderApprovalDecision | ProviderUserInputAnswers>;
  fail(error: Error): void;
  /** The CLI started a turn on its own (a goal continuing); the chat shows it as a turn. */
  providerTurnStarted?(): void;
  /** Ends a turn the CLI started on its own. It never stops the session. */
  providerTurnCompleted?(
    status: "completed" | "failed" | "interrupted",
    errorMessage?: string,
  ): void;
  /** An event about the chat rather than a turn (a goal changing between turns). */
  emitThreadEvent?(event: Record<string, unknown>): void;
}

/**
 * Providers whose CLI runs `/goal` itself, and whether their harness can deliver pending DJL
 * context ahead of the command without starting a reply.
 */
const NATIVE_TURN_COMMANDS: Partial<
  Record<NativeProvider, { readonly names: readonly "goal"[]; readonly context: boolean }>
> = {
  codex: { names: ["goal"], context: true },
  claudeAgent: { names: ["goal"], context: true },
  cursor: { names: ["goal"], context: false },
};
export const nativeTurnCommandsOf = (provider: NativeProvider) =>
  NATIVE_TURN_COMMANDS[provider] ?? { names: [] as const, context: false };
/** An attachment at its saved path. */
export interface NativeTurnFile {
  readonly path: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  /** An image, which a driver may show to the model directly when its protocol can. */
  readonly image: boolean;
  /** Plain text DJL extracted from a PDF or Office file, for a runtime that cannot open one. */
  readonly textPath?: string;
}
/** A turn as a driver receives it: `input` already lists every file's saved path. */
export type NativeTurn = ProviderSendTurnInput & {
  readonly files?: ReadonlyArray<NativeTurnFile>;
};
/** What a driver saw while its CLI started (epoch ms), for the first reply's timing. */
export interface NativeDriverStartup {
  spawnedAt: number;
  /** The CLI began its startup hooks. */
  hooksStartedAt?: number;
  /** Its last startup hook finished (possibly after it was ready). */
  hooksEndedAt?: number;
  readyAt?: number;
  hooks?: ReadonlyArray<RuntimeTurnTimingHook>;
  /** The CLI finished preparing its first turn and began it (Claude: its `init` message). */
  preparedAt?: number;
  /** MCP servers still connecting when the first message reached the CLI. */
  mcpPending?: ReadonlyArray<string>;
}
export interface NativeDriver {
  id: string;
  startup?(): NativeDriverStartup;
  send(input: NativeTurn): Promise<void>;
  /** Adds a message to the running turn; resolves false when no turn can take it. */
  steer?(input: NativeTurn): Promise<boolean | void>;
  interrupt(): Promise<void>;
  close(): void;
  models(): Promise<ProviderListModelsResult>;
  /** The CLI's own slash commands (the adapter keeps only the ones DJL forwards). */
  commands?(): Promise<ReadonlyArray<ProviderNativeCommandDescriptor>>;
  /** Runs a native command beside a running turn (Codex's `/goal pause` mid-turn). */
  command?(command: ProviderNativeTurnCommand): Promise<void>;
}
export type NativeDriverFactory = (
  input: ProviderSessionStartInput,
  sink: NativeSink,
  workTools?: WorkMcpSessionRegistration,
  /** The user's connected plugins, reached through DJL's local gateway. */
  plugins?: PluginGatewaySession,
) => Promise<NativeDriver>;
