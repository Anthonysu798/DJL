// FILE: appSettings.ts
// Purpose: Normalizes persisted UI settings and maps them to server/provider options.
// Layer: Web settings state
// Exports: app setting schema, normalization helpers, provider option builders

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import * as SchemaGetter from "effect/SchemaGetter";
import {
  AppLocalePreference,
  type AppLocalePreference as AppLocalePreferenceType,
  type AssistantDeliveryMode,
  DEFAULT_GIT_TEXT_GENERATION_MODEL,
  DEFAULT_SERVER_SETTINGS,
  TrimmedNonEmptyString,
  ProviderKind,
  type ProviderStartOptions,
  type ServerSettings,
  type ServerSettingsPatch,
} from "@djl/contracts";
import { normalizeAppLocalePreference, normalizeReleaseLocalePreference } from "@djl/shared/locale";
import {
  getDefaultModel,
  getModelOptions,
  normalizeModelSlug,
  resolveSelectableModel,
} from "@djl/shared/model";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { EnvMode } from "./components/BranchToolbar.logic";
import { formatProviderModelOptionName, type ProviderModelOption } from "./providerModelOptions";
import {
  DEFAULT_PROVIDER_ORDER,
  normalizeHiddenProviders,
  normalizeProviderOrder,
} from "./providerOrdering";
import { ensureNativeApi } from "./nativeApi";
import { providerDiscoveryQueryKeys } from "./lib/providerDiscoveryReactQuery";
import { serverQueryKeys, serverSettingsQueryOptions } from "./lib/serverReactQuery";
import {
  DEFAULT_UI_DENSITY,
  UI_DENSITY_MODES,
  normalizeUiDensity as normalizeUiDensityValue,
} from "./lib/appDensity";
import { APP_SETTINGS_STORAGE_KEY } from "./appSettingsStorage";

const SERVER_SETTINGS_MIGRATION_STORAGE_KEY = "djl:server-settings-migrated:v1";
const MAX_CUSTOM_MODEL_COUNT = 32;
export const MAX_CUSTOM_MODEL_LENGTH = 256;
export const MIN_CHAT_FONT_SIZE_PX = 11;
export const MAX_CHAT_FONT_SIZE_PX = 18;
export const DEFAULT_CHAT_FONT_SIZE_PX = 12;
export const MIN_TERMINAL_FONT_SIZE_PX = 10;
export const MAX_TERMINAL_FONT_SIZE_PX = 22;
export const DEFAULT_TERMINAL_FONT_SIZE_PX = 12;
export const DEFAULT_APP_LANGUAGE: AppLocalePreferenceType = "system";

// Terminal font is a free-form font-family value: the user can type any font
// installed on their machine. An empty value keeps the bundled default stack
// (defined in index.css). The list below is only autocomplete inspiration shown
// in the settings input — it does NOT restrict what can be entered.
export const DEFAULT_TERMINAL_FONT_FAMILY = "";

export const TERMINAL_FONT_FAMILY_SUGGESTIONS: ReadonlyArray<string> = [
  "JetBrains Mono",
  "Fira Code",
  "Cascadia Code",
  "SF Mono",
  "Menlo",
  "Source Code Pro",
  "IBM Plex Mono",
  "Hack",
  "Roboto Mono",
  "Ubuntu Mono",
  "Consolas",
];

export const TimestampFormat = Schema.Literals(["locale", "12-hour", "24-hour"]);
export type TimestampFormat = typeof TimestampFormat.Type;
export const DEFAULT_TIMESTAMP_FORMAT: TimestampFormat = "locale";
export const SidebarProjectSortOrder = Schema.Literals(["updated_at", "created_at", "manual"]);
export type SidebarProjectSortOrder = typeof SidebarProjectSortOrder.Type;
export const DEFAULT_SIDEBAR_PROJECT_SORT_ORDER: SidebarProjectSortOrder = "manual";
export const SidebarThreadSortOrder = Schema.Literals(["updated_at", "created_at"]);
export type SidebarThreadSortOrder = typeof SidebarThreadSortOrder.Type;
export const DEFAULT_SIDEBAR_THREAD_SORT_ORDER: SidebarThreadSortOrder = "updated_at";

export const ComputerPreviewSize = Schema.Literals(["compact", "large"]);
export type ComputerPreviewSize = typeof ComputerPreviewSize.Type;
export const DEFAULT_COMPUTER_PREVIEW_SIZE: ComputerPreviewSize = "compact";
export const AgentCursorColorMode = Schema.Literals(["stock", "custom"]);
export type AgentCursorColorMode = typeof AgentCursorColorMode.Type;
export const DEFAULT_AGENT_CURSOR_COLOR_MODE: AgentCursorColorMode = "stock";

export const UiDensity = Schema.Literals(UI_DENSITY_MODES);
export type UiDensity = typeof UiDensity.Type;
export { DEFAULT_UI_DENSITY };

export function getDefaultNativeFontSmoothing(platform = globalThis.navigator?.platform ?? "") {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

type CustomModelSettingsKey =
  | "customCodexModels"
  | "customClaudeModels"
  | "customCursorModels"
  | "customGeminiModels"
  | "customGrokModels"
  | "customKimiModels"
  | "customIflowModels"
  | "customQwenModels"
  | "customCopilotModels"
  | "customCodebuddyModels"
  | "customDoubaoModels"
  | "customDeepseekModels"
  | "customDroidModels"
  | "customKiloModels"
  | "customOpenCodeModels"
  | "customPiModels"
  | "customMuseModels"
  | "customDjlCloudModels";
export type ProviderCustomModelConfig = {
  provider: ProviderKind;
  settingsKey: CustomModelSettingsKey;
  defaultSettingsKey: CustomModelSettingsKey;
  title: string;
  example: string;
};

const BUILT_IN_MODEL_SLUGS_BY_PROVIDER: Record<ProviderKind, ReadonlySet<string>> = {
  codex: new Set(getModelOptions("codex").map((option) => option.slug)),
  claudeAgent: new Set(getModelOptions("claudeAgent").map((option) => option.slug)),
  cursor: new Set(getModelOptions("cursor").map((option) => option.slug)),
  gemini: new Set(getModelOptions("gemini").map((option) => option.slug)),
  grok: new Set(getModelOptions("grok").map((option) => option.slug)),
  kimi: new Set(getModelOptions("kimi").map((option) => option.slug)),
  iflow: new Set(getModelOptions("iflow").map((option) => option.slug)),
  qwen: new Set(getModelOptions("qwen").map((option) => option.slug)),
  copilot: new Set(getModelOptions("copilot").map((option) => option.slug)),
  codebuddy: new Set(getModelOptions("codebuddy").map((option) => option.slug)),
  doubao: new Set(getModelOptions("doubao").map((option) => option.slug)),
  deepseek: new Set(getModelOptions("deepseek").map((option) => option.slug)),
  droid: new Set(getModelOptions("droid").map((option) => option.slug)),
  kilo: new Set(getModelOptions("kilo").map((option) => option.slug)),
  opencode: new Set(getModelOptions("opencode").map((option) => option.slug)),
  pi: new Set(getModelOptions("pi").map((option) => option.slug)),
  muse: new Set(getModelOptions("muse").map((option) => option.slug)),
  djlCloud: new Set(getModelOptions("djlCloud").map((option) => option.slug)),
  localChat: new Set<string>(),
  group: new Set<string>(),
};

const withDefaults =
  <
    S extends Schema.Top & Schema.WithoutConstructorDefault,
    D extends S["~type.make.in"] & S["Encoded"],
  >(
    fallback: () => D,
  ) =>
  (schema: S) =>
    schema.pipe(
      Schema.withConstructorDefault(() => Option.some(fallback())),
      Schema.withDecodingDefault(() => fallback()),
    );

export const AppSettingsSchema = Schema.Struct({
  language: Schema.Unknown.pipe(
    Schema.decodeTo(AppLocalePreference, {
      decode: SchemaGetter.transform(normalizeAppLocalePreference),
      encode: SchemaGetter.transform((value) => value),
    }),
    withDefaults(() => DEFAULT_APP_LANGUAGE),
  ),
  claudeBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  uiDensity: UiDensity.pipe(withDefaults(() => DEFAULT_UI_DENSITY)),
  chatFontSizePx: Schema.Number.pipe(withDefaults(() => DEFAULT_CHAT_FONT_SIZE_PX)),
  chatCodeFontFamily: Schema.String.check(Schema.isMaxLength(256)).pipe(withDefaults(() => "")),
  terminalFontSizePx: Schema.Number.pipe(withDefaults(() => DEFAULT_TERMINAL_FONT_SIZE_PX)),
  terminalFontFamily: Schema.String.check(Schema.isMaxLength(256)).pipe(
    withDefaults(() => DEFAULT_TERMINAL_FONT_FAMILY),
  ),
  codexBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  codexHomePath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  cursorBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  cursorApiEndpoint: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  geminiBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  grokBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  kimiRegion: Schema.Literals(["existing", "global", "mainland-cn"]).pipe(
    withDefaults(() => "existing" as const),
  ),
  kimiBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  iflowBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  qwenBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  copilotBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  codebuddyBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  doubaoBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  doubaoRegion: Schema.Literals(["china", "international"]).pipe(
    withDefaults(() => "china" as const),
  ),
  deepseekBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  droidBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  kiloBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  kiloServerUrl: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  kiloServerPassword: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  openCodeBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  piBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  piAgentDir: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  museBinaryPath: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  openCodeServerUrl: Schema.String.check(Schema.isMaxLength(4096)).pipe(withDefaults(() => "")),
  openCodeServerPassword: Schema.String.check(Schema.isMaxLength(4096)).pipe(
    withDefaults(() => ""),
  ),
  openCodeExperimentalWebSockets: Schema.Boolean.pipe(withDefaults(() => false)),
  defaultThreadEnvMode: EnvMode.pipe(withDefaults(() => "local" as const satisfies EnvMode)),
  confirmThreadDelete: Schema.Boolean.pipe(withDefaults(() => true)),
  confirmThreadArchive: Schema.Boolean.pipe(withDefaults(() => false)),
  confirmTerminalTabClose: Schema.Boolean.pipe(withDefaults(() => true)),
  diffWordWrap: Schema.Boolean.pipe(withDefaults(() => false)),
  // Local-only UI preferences for hiding sidebar surfaces a user doesn't want.
  // `showChatsSection` controls the standalone "Chats" list in the sidebar footer
  // (rootless chats not tied to a project). `showStudioSection` and
  // `showWorkspaceSection` control optional tabs in the section switcher.
  showChatsSection: Schema.Boolean.pipe(withDefaults(() => true)),
  showStudioSection: Schema.Boolean.pipe(withDefaults(() => true)),
  showWorkspaceSection: Schema.Boolean.pipe(withDefaults(() => false)),
  // Local-only UI preferences: which optional sections of the chat Environment panel are
  // shown. The git block (Changes/Worktree/branch/Commit and Push) is always visible; these
  // toggle the sections beneath it via the panel header's gear menu.
  // When false (default), normal chats start with the Environment panel closed. User toggles
  // also write back here so the last explicit open/close survives reloads.
  environmentPanelDefaultOpen: Schema.Boolean.pipe(withDefaults(() => false)),
  showEnvironmentUsage: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentRepository: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentPullRequest: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentEditor: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentRecap: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentPinned: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentMarkers: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentInstructions: Schema.Boolean.pipe(withDefaults(() => true)),
  showEnvironmentNotepad: Schema.Boolean.pipe(withDefaults(() => true)),
  // Show the in-chat Computer preview when an agent starts driving the desktop.
  autoOpenComputerPane: Schema.Boolean.pipe(withDefaults(() => true)),
  // In-chat computer preview footprint. Compact is the default: a small
  // glanceable card that reserves a narrow gutter. Large restores the
  // previous wide card for users who want the detail inline.
  computerPreviewSize: ComputerPreviewSize.pipe(withDefaults(() => DEFAULT_COMPUTER_PREVIEW_SIZE)),
  // Computer control is off by default. When on, the agent may use the desktop
  // in any chat. Approval gates and Stop still apply.
  computerControlEnabled: Schema.Boolean.pipe(withDefaults(() => false)),
  // The agent cursor's colors. Stock is the default monochrome treatment and
  // stores no overrides; "custom" opts into a fill and rim, persisted as
  // lowercase `#rrggbb` strings and pushed to the desktop cursor host.
  agentCursorColorMode: AgentCursorColorMode.pipe(
    withDefaults(() => DEFAULT_AGENT_CURSOR_COLOR_MODE),
  ),
  agentCursorFillColor: Schema.String.check(Schema.isMaxLength(7)).pipe(withDefaults(() => "")),
  agentCursorRimColor: Schema.String.check(Schema.isMaxLength(7)).pipe(withDefaults(() => "")),
  // DJL's own cursor, focus ring and window highlight while an agent uses an app.
  computerShowCursor: Schema.Boolean.pipe(withDefaults(() => true)),
  // The floating preview of the app an agent is using, with its Stop button.
  computerShowPreview: Schema.Boolean.pipe(withDefaults(() => true)),
  dismissedComputerControlEffortHint: Schema.Boolean.pipe(withDefaults(() => false)),
  enableAssistantStreaming: Schema.Boolean.pipe(withDefaults(() => true)),
  showNextMessageSuggestions: Schema.Boolean.pipe(withDefaults(() => true)),
  enableProviderUpdateChecks: Schema.Boolean.pipe(withDefaults(() => true)),
  importPastChats: Schema.Boolean.pipe(withDefaults(() => true)),
  enableNativeFontSmoothing: Schema.Boolean.pipe(withDefaults(getDefaultNativeFontSmoothing)),
  enableTaskCompletionToasts: Schema.Boolean.pipe(withDefaults(() => true)),
  enableSystemTaskCompletionNotifications: Schema.Boolean.pipe(withDefaults(() => true)),
  sidebarProjectSortOrder: SidebarProjectSortOrder.pipe(
    withDefaults(() => DEFAULT_SIDEBAR_PROJECT_SORT_ORDER),
  ),
  sidebarThreadSortOrder: SidebarThreadSortOrder.pipe(
    withDefaults(() => DEFAULT_SIDEBAR_THREAD_SORT_ORDER),
  ),
  timestampFormat: TimestampFormat.pipe(withDefaults(() => DEFAULT_TIMESTAMP_FORMAT)),
  customCodexModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customClaudeModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customCursorModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customGeminiModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customGrokModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customKimiModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customIflowModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customQwenModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customCopilotModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customCodebuddyModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customDoubaoModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customDeepseekModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customDroidModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customKiloModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customOpenCodeModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customPiModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customMuseModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  customDjlCloudModels: Schema.Array(Schema.String).pipe(withDefaults(() => [])),
  textGenerationProvider: ProviderKind.pipe(withDefaults(() => "opencode" as const)),
  textGenerationModel: Schema.optional(TrimmedNonEmptyString),
  uiFontFamily: Schema.String.check(Schema.isMaxLength(256)).pipe(withDefaults(() => "")),
  defaultProvider: ProviderKind.pipe(withDefaults(() => "opencode" as const)),
  // Local-only UI preference: providers explicitly hidden from the composer picker.
  // The active/locked provider for a thread is always shown regardless, so users
  // never get stuck on a thread whose provider they later chose to hide.
  hiddenProviders: Schema.Array(ProviderKind).pipe(withDefaults(() => [])),
  // Local-only UI preference: top-level provider order in Settings and the composer picker.
  providerOrder: Schema.Array(ProviderKind).pipe(withDefaults(() => [...DEFAULT_PROVIDER_ORDER])),
  // Deprecated local-only preference kept for backward-compatible decoding.
  // Model-level hiding caused too many edge cases, so the app now normalizes it away.
  hiddenModels: Schema.Array(
    Schema.Struct({
      provider: ProviderKind,
      slug: Schema.String,
    }),
  ).pipe(withDefaults(() => [])),
});
export type AppSettings = typeof AppSettingsSchema.Type;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type MutableServerSettingsPatch = Mutable<ServerSettingsPatch>;
type MutableServerSettingsProvidersPatch = Mutable<NonNullable<ServerSettingsPatch["providers"]>>;

export interface AppModelOption extends ProviderModelOption {
  provider: ProviderKind;
  isCustom: boolean;
}

const DEFAULT_APP_SETTINGS = AppSettingsSchema.makeUnsafe({});
let serverSettingsMigrationInFlight = false;

// Group threads have no models of their own, and Local chat lists the models of the user's running
// runtime, so neither has custom-model settings.
const PROVIDER_CUSTOM_MODEL_CONFIG: Record<
  Exclude<ProviderKind, "group" | "localChat">,
  ProviderCustomModelConfig
> = {
  codex: {
    provider: "codex",
    settingsKey: "customCodexModels",
    defaultSettingsKey: "customCodexModels",
    title: "Codex",
    example: "gpt-6.7-codex-ultra-preview",
  },
  claudeAgent: {
    provider: "claudeAgent",
    settingsKey: "customClaudeModels",
    defaultSettingsKey: "customClaudeModels",
    title: "Claude",
    example: "claude-custom-model",
  },
  cursor: {
    provider: "cursor",
    settingsKey: "customCursorModels",
    defaultSettingsKey: "customCursorModels",
    title: "Cursor",
    example: "composer-2",
  },
  gemini: {
    provider: "gemini",
    settingsKey: "customGeminiModels",
    defaultSettingsKey: "customGeminiModels",
    title: "Gemini",
    example: "gemini-3.5-pro-preview",
  },
  grok: {
    provider: "grok",
    settingsKey: "customGrokModels",
    defaultSettingsKey: "customGrokModels",
    title: "Grok",
    example: "grok-build-0.1",
  },
  kimi: {
    provider: "kimi",
    settingsKey: "customKimiModels",
    defaultSettingsKey: "customKimiModels",
    title: "Kimi Code",
    example: "kimi-code/k3",
  },
  iflow: {
    provider: "iflow",
    settingsKey: "customIflowModels",
    defaultSettingsKey: "customIflowModels",
    title: "iFlow CLI",
    example: "glm-5",
  },
  qwen: {
    provider: "qwen",
    settingsKey: "customQwenModels",
    defaultSettingsKey: "customQwenModels",
    title: "Qwen Code",
    example: "qwen3-coder-next",
  },
  copilot: {
    provider: "copilot",
    settingsKey: "customCopilotModels",
    defaultSettingsKey: "customCopilotModels",
    title: "GitHub Copilot",
    example: "gpt-5",
  },
  codebuddy: {
    provider: "codebuddy",
    settingsKey: "customCodebuddyModels",
    defaultSettingsKey: "customCodebuddyModels",
    title: "CodeBuddy Code",
    example: "deep-model",
  },
  doubao: {
    provider: "doubao",
    settingsKey: "customDoubaoModels",
    defaultSettingsKey: "customDoubaoModels",
    title: "Doubao",
    example: "doubao-seed-code",
  },
  deepseek: {
    provider: "deepseek",
    settingsKey: "customDeepseekModels",
    defaultSettingsKey: "customDeepseekModels",
    title: "DeepSeek",
    example: "deepseek-chat",
  },
  droid: {
    provider: "droid",
    settingsKey: "customDroidModels",
    defaultSettingsKey: "customDroidModels",
    title: "Droid",
    example: "claude-opus-4-8",
  },
  kilo: {
    provider: "kilo",
    settingsKey: "customKiloModels",
    defaultSettingsKey: "customKiloModels",
    title: "Kilo",
    example: "kilo/kilo-auto/free",
  },
  opencode: {
    provider: "opencode",
    settingsKey: "customOpenCodeModels",
    defaultSettingsKey: "customOpenCodeModels",
    title: "DJL",
    example: "openai/gpt-5",
  },
  pi: {
    provider: "pi",
    settingsKey: "customPiModels",
    defaultSettingsKey: "customPiModels",
    title: "Pi",
    example: "anthropic/claude-sonnet-4-5",
  },
  muse: {
    provider: "muse",
    settingsKey: "customMuseModels",
    defaultSettingsKey: "customMuseModels",
    title: "Muse Code",
    example: "muse-code",
  },
  djlCloud: {
    provider: "djlCloud",
    settingsKey: "customDjlCloudModels",
    defaultSettingsKey: "customDjlCloudModels",
    title: "DJL Cloud",
    example: "claude-sonnet-5",
  },
};

export const MODEL_PROVIDER_SETTINGS = Object.values(PROVIDER_CUSTOM_MODEL_CONFIG);

export function normalizeCustomModelSlugs(
  models: Iterable<string | null | undefined>,
  provider: ProviderKind = "codex",
): string[] {
  const normalizedModels: string[] = [];
  const seen = new Set<string>();
  const builtInModelSlugs = BUILT_IN_MODEL_SLUGS_BY_PROVIDER[provider];

  for (const candidate of models) {
    const normalized = normalizeModelSlug(candidate, provider);
    if (
      !normalized ||
      normalized.length > MAX_CUSTOM_MODEL_LENGTH ||
      builtInModelSlugs.has(normalized) ||
      seen.has(normalized)
    ) {
      continue;
    }

    seen.add(normalized);
    normalizedModels.push(normalized);
    if (normalizedModels.length >= MAX_CUSTOM_MODEL_COUNT) {
      break;
    }
  }

  return normalizedModels;
}

export function normalizeChatFontSizePx(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_CHAT_FONT_SIZE_PX;
  }

  return Math.min(MAX_CHAT_FONT_SIZE_PX, Math.max(MIN_CHAT_FONT_SIZE_PX, Math.round(value)));
}

export function normalizeTerminalFontSizePx(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_TERMINAL_FONT_SIZE_PX;
  }

  return Math.min(
    MAX_TERMINAL_FONT_SIZE_PX,
    Math.max(MIN_TERMINAL_FONT_SIZE_PX, Math.round(value)),
  );
}

export function normalizeTerminalFontFamily(value: string | null | undefined): string {
  // Free-form font-family text. Only strip characters that can't legitimately
  // appear in a CSS font-family value so the typed name can't break out of the
  // custom property (`;`, `{}`, angle brackets, newlines) or smuggle in other
  // declarations. Whitespace is intentionally preserved here so multi-word names
  // ("Fira Code") remain typable in a controlled input; the CSS resolver trims.
  return (value ?? "").replace(/[;{}<>\n\r]/g, "").slice(0, 256);
}

// Build the CSS font-family stack written to `--terminal-font-family`, or null
// when the bundled default (defined in index.css) should stay in effect.
//
// Accepts either a single family name (`Fira Code`) or a full comma-separated
// stack (`"Fira Code", Menlo, monospace`). Single names are quoted when needed,
// and a `monospace` fallback is appended so an uninstalled font degrades.
export function resolveTerminalFontFamilyStack(value: string | null | undefined): string | null {
  const normalized = normalizeTerminalFontFamily(value).replace(/\s+/g, " ").trim();
  if (!normalized) {
    return null;
  }

  const hasGenericFallback = /\b(?:monospace|serif|sans-serif|system-ui|ui-monospace)\b/.test(
    normalized,
  );

  if (normalized.includes(",")) {
    return hasGenericFallback ? normalized : `${normalized}, monospace`;
  }

  const isQuoted = /^(["']).*\1$/.test(normalized);
  const family = !isQuoted && /\s/.test(normalized) ? `"${normalized}"` : normalized;
  return hasGenericFallback ? family : `${family}, monospace`;
}

function normalizeProviderBinaryPathOverride(
  provider: Exclude<ProviderKind, "djlCloud" | "localChat" | "group">,
  value: string | null | undefined,
): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || trimmed === DEFAULT_SERVER_SETTINGS.providers[provider].binaryPath) {
    return "";
  }
  return trimmed;
}

/** Normalize a cursor color to lowercase `#rrggbb`, or "" for anything else. */
export function normalizeCursorHexColor(value: string | null | undefined): string {
  const candidate = (value ?? "").trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(candidate) ? candidate : "";
}

/**
 * The custom agent-cursor colors to push to the desktop cursor host, or null
 * for the stock monochrome cursor. Stock mode resolves to null no matter what
 * colors are stored, so switching back to stock never leaves a stale override
 * in the pushed payload. A channel with no valid color is omitted, not sent
 * empty, because the driver treats an omitted channel as stock.
 */
export function resolveAgentCursorColors(
  settings: Pick<
    AppSettings,
    "agentCursorColorMode" | "agentCursorFillColor" | "agentCursorRimColor"
  >,
): { fill?: string; rim?: string } | null {
  if ((settings.agentCursorColorMode ?? DEFAULT_AGENT_CURSOR_COLOR_MODE) !== "custom") return null;
  const fill = normalizeCursorHexColor(settings.agentCursorFillColor);
  const rim = normalizeCursorHexColor(settings.agentCursorRimColor);
  if (!fill && !rim) return null;
  return { ...(fill ? { fill } : {}), ...(rim ? { rim } : {}) };
}

export type AppSettingsBinding = {
  readonly settings: AppSettings;
  readonly defaults: AppSettings;
  readonly updateSettings: (patch: Partial<AppSettings>) => void;
};

export function applyLocalAppSettingsPatch(
  settings: AppSettings,
  patch: Partial<AppSettings>,
): AppSettings {
  return normalizeAppSettings({ ...settings, ...patch });
}

function normalizeAppSettings(settings: AppSettings): AppSettings {
  return {
    ...settings,
    language: normalizeReleaseLocalePreference(settings.language, import.meta.env.PROD),
    agentCursorFillColor: normalizeCursorHexColor(settings.agentCursorFillColor),
    agentCursorRimColor: normalizeCursorHexColor(settings.agentCursorRimColor),
    defaultProvider: DEFAULT_PROVIDER_ORDER.includes(settings.defaultProvider)
      ? settings.defaultProvider
      : "opencode",
    textGenerationProvider: "opencode",
    ...(settings.textGenerationProvider === "opencode" ? {} : { textGenerationModel: undefined }),
    claudeBinaryPath: normalizeProviderBinaryPathOverride("claudeAgent", settings.claudeBinaryPath),
    codexBinaryPath: normalizeProviderBinaryPathOverride("codex", settings.codexBinaryPath),
    cursorBinaryPath: normalizeProviderBinaryPathOverride("cursor", settings.cursorBinaryPath),
    geminiBinaryPath: normalizeProviderBinaryPathOverride("gemini", settings.geminiBinaryPath),
    grokBinaryPath: normalizeProviderBinaryPathOverride("grok", settings.grokBinaryPath),
    kimiBinaryPath: normalizeProviderBinaryPathOverride("kimi", settings.kimiBinaryPath),
    iflowBinaryPath: normalizeProviderBinaryPathOverride("iflow", settings.iflowBinaryPath),
    qwenBinaryPath: normalizeProviderBinaryPathOverride("qwen", settings.qwenBinaryPath),
    copilotBinaryPath: normalizeProviderBinaryPathOverride("copilot", settings.copilotBinaryPath),
    codebuddyBinaryPath: normalizeProviderBinaryPathOverride(
      "codebuddy",
      settings.codebuddyBinaryPath,
    ),
    doubaoBinaryPath: normalizeProviderBinaryPathOverride("doubao", settings.doubaoBinaryPath),
    deepseekBinaryPath: normalizeProviderBinaryPathOverride(
      "deepseek",
      settings.deepseekBinaryPath,
    ),
    droidBinaryPath: normalizeProviderBinaryPathOverride("droid", settings.droidBinaryPath),
    kiloBinaryPath: normalizeProviderBinaryPathOverride("kilo", settings.kiloBinaryPath),
    openCodeBinaryPath: "",
    openCodeServerUrl: "",
    openCodeServerPassword: "",
    piBinaryPath: normalizeProviderBinaryPathOverride("pi", settings.piBinaryPath),
    museBinaryPath: normalizeProviderBinaryPathOverride("muse", settings.museBinaryPath),
    uiDensity: normalizeUiDensityValue(settings.uiDensity),
    chatFontSizePx: normalizeChatFontSizePx(settings.chatFontSizePx),
    terminalFontSizePx: normalizeTerminalFontSizePx(settings.terminalFontSizePx),
    terminalFontFamily: normalizeTerminalFontFamily(settings.terminalFontFamily),
    customCodexModels: normalizeCustomModelSlugs(settings.customCodexModels, "codex"),
    customClaudeModels: normalizeCustomModelSlugs(settings.customClaudeModels, "claudeAgent"),
    customCursorModels: normalizeCustomModelSlugs(settings.customCursorModels, "cursor"),
    customGeminiModels: normalizeCustomModelSlugs(settings.customGeminiModels, "gemini"),
    customGrokModels: normalizeCustomModelSlugs(settings.customGrokModels, "grok"),
    customKimiModels: normalizeCustomModelSlugs(settings.customKimiModels, "kimi"),
    customIflowModels: normalizeCustomModelSlugs(settings.customIflowModels, "iflow"),
    customQwenModels: normalizeCustomModelSlugs(settings.customQwenModels, "qwen"),
    customCopilotModels: normalizeCustomModelSlugs(settings.customCopilotModels, "copilot"),
    customCodebuddyModels: normalizeCustomModelSlugs(settings.customCodebuddyModels, "codebuddy"),
    customDoubaoModels: normalizeCustomModelSlugs(settings.customDoubaoModels, "doubao"),
    customDeepseekModels: normalizeCustomModelSlugs(settings.customDeepseekModels, "deepseek"),
    customDroidModels: normalizeCustomModelSlugs(settings.customDroidModels, "droid"),
    customKiloModels: normalizeCustomModelSlugs(settings.customKiloModels, "kilo"),
    customOpenCodeModels: normalizeCustomModelSlugs(settings.customOpenCodeModels, "opencode"),
    customPiModels: normalizeCustomModelSlugs(settings.customPiModels, "pi"),
    customMuseModels: normalizeCustomModelSlugs(settings.customMuseModels, "muse"),
    customDjlCloudModels: normalizeCustomModelSlugs(settings.customDjlCloudModels, "djlCloud"),
    hiddenProviders: normalizeHiddenProviders(settings.hiddenProviders),
    providerOrder: normalizeProviderOrder(settings.providerOrder),
    hiddenModels: [],
  };
}

function serverSettingsToAppSettings(settings: ServerSettings): Partial<AppSettings> {
  return {
    claudeBinaryPath: settings.providers.claudeAgent.binaryPath,
    codexBinaryPath: settings.providers.codex.binaryPath,
    codexHomePath: settings.providers.codex.homePath,
    cursorApiEndpoint: settings.providers.cursor.apiEndpoint,
    cursorBinaryPath: settings.providers.cursor.binaryPath,
    defaultThreadEnvMode: settings.defaultThreadEnvMode,
    enableAssistantStreaming: settings.enableAssistantStreaming,
    enableProviderUpdateChecks: settings.enableProviderUpdateChecks,
    importPastChats: settings.importPastChats,
    geminiBinaryPath: settings.providers.gemini.binaryPath,
    grokBinaryPath: settings.providers.grok.binaryPath,
    kimiBinaryPath: settings.providers.kimi.binaryPath,
    kimiRegion: settings.providers.kimi.region,
    iflowBinaryPath: settings.providers.iflow.binaryPath,
    qwenBinaryPath: settings.providers.qwen.binaryPath,
    copilotBinaryPath: settings.providers.copilot.binaryPath,
    codebuddyBinaryPath: settings.providers.codebuddy.binaryPath,
    doubaoBinaryPath: settings.providers.doubao.binaryPath,
    doubaoRegion: settings.providers.doubao.region,
    deepseekBinaryPath: settings.providers.deepseek.binaryPath,
    droidBinaryPath: settings.providers.droid.binaryPath,
    kiloBinaryPath: settings.providers.kilo.binaryPath,
    kiloServerPassword: settings.providers.kilo.serverPassword,
    kiloServerUrl: settings.providers.kilo.serverUrl,
    openCodeBinaryPath: settings.providers.opencode.binaryPath,
    openCodeExperimentalWebSockets: settings.providers.opencode.experimentalWebSockets,
    openCodeServerPassword: settings.providers.opencode.serverPassword,
    openCodeServerUrl: settings.providers.opencode.serverUrl,
    piAgentDir: settings.providers.pi.agentDir,
    piBinaryPath: settings.providers.pi.binaryPath,
    museBinaryPath: settings.providers.muse.binaryPath,
    customCodexModels: settings.providers.codex.customModels,
    customClaudeModels: settings.providers.claudeAgent.customModels,
    customCursorModels: settings.providers.cursor.customModels,
    customGeminiModels: settings.providers.gemini.customModels,
    customGrokModels: settings.providers.grok.customModels,
    customKimiModels: settings.providers.kimi.customModels,
    customIflowModels: settings.providers.iflow.customModels,
    customQwenModels: settings.providers.qwen.customModels,
    customCopilotModels: settings.providers.copilot.customModels,
    customCodebuddyModels: settings.providers.codebuddy.customModels,
    customDoubaoModels: settings.providers.doubao.customModels,
    customDeepseekModels: settings.providers.deepseek.customModels,
    customDroidModels: settings.providers.droid.customModels,
    customKiloModels: settings.providers.kilo.customModels,
    customOpenCodeModels: settings.providers.opencode.customModels,
    customPiModels: settings.providers.pi.customModels,
    customMuseModels: settings.providers.muse.customModels,
    textGenerationProvider: settings.textGenerationModelSelection.provider,
    textGenerationModel: settings.textGenerationModelSelection.model,
  };
}

function resolveTextGenerationProvider(input: {
  readonly provider?: ProviderKind | null;
  readonly model?: string | null;
}): ProviderKind {
  if (input.provider) {
    return input.provider;
  }
  const model = input.model;
  return model?.includes("/") ? "opencode" : "codex";
}

function hasOwn<Key extends keyof AppSettings>(patch: Partial<AppSettings>, key: Key): boolean {
  return Object.prototype.hasOwnProperty.call(patch, key);
}

function touchesProviderDiscoverySettings(patch: Partial<AppSettings>): boolean {
  return (
    hasOwn(patch, "kiloBinaryPath") ||
    hasOwn(patch, "kiloServerPassword") ||
    hasOwn(patch, "kiloServerUrl") ||
    hasOwn(patch, "openCodeBinaryPath") ||
    hasOwn(patch, "openCodeExperimentalWebSockets") ||
    hasOwn(patch, "openCodeServerPassword") ||
    hasOwn(patch, "openCodeServerUrl") ||
    hasOwn(patch, "piAgentDir")
  );
}

function appSettingsPatchToServerSettingsPatch(patch: Partial<AppSettings>): ServerSettingsPatch {
  const providers: MutableServerSettingsProvidersPatch = {};
  const serverPatch: MutableServerSettingsPatch = {};

  if (hasOwn(patch, "enableAssistantStreaming")) {
    serverPatch.enableAssistantStreaming = Boolean(patch.enableAssistantStreaming);
  }
  if (hasOwn(patch, "enableProviderUpdateChecks")) {
    serverPatch.enableProviderUpdateChecks = Boolean(patch.enableProviderUpdateChecks);
  }
  if (hasOwn(patch, "importPastChats")) {
    serverPatch.importPastChats = Boolean(patch.importPastChats);
  }
  if (patch.defaultThreadEnvMode === "local" || patch.defaultThreadEnvMode === "worktree") {
    serverPatch.defaultThreadEnvMode = patch.defaultThreadEnvMode;
  }
  if (hasOwn(patch, "textGenerationModel") || hasOwn(patch, "textGenerationProvider")) {
    const model = patch.textGenerationModel ?? DEFAULT_GIT_TEXT_GENERATION_MODEL;
    serverPatch.textGenerationModelSelection = {
      provider: resolveTextGenerationProvider({
        ...(patch.textGenerationProvider !== undefined
          ? { provider: patch.textGenerationProvider }
          : {}),
        model,
      }),
      model,
    };
  }

  if (
    hasOwn(patch, "codexBinaryPath") ||
    hasOwn(patch, "codexHomePath") ||
    hasOwn(patch, "customCodexModels")
  ) {
    providers.codex = {
      ...(hasOwn(patch, "codexBinaryPath") ? { binaryPath: patch.codexBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "codexHomePath") ? { homePath: patch.codexHomePath ?? "" } : {}),
      ...(hasOwn(patch, "customCodexModels")
        ? { customModels: patch.customCodexModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "claudeBinaryPath") || hasOwn(patch, "customClaudeModels")) {
    providers.claudeAgent = {
      ...(hasOwn(patch, "claudeBinaryPath") ? { binaryPath: patch.claudeBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customClaudeModels")
        ? { customModels: patch.customClaudeModels ?? [] }
        : {}),
    };
  }
  if (
    hasOwn(patch, "cursorApiEndpoint") ||
    hasOwn(patch, "cursorBinaryPath") ||
    hasOwn(patch, "customCursorModels")
  ) {
    providers.cursor = {
      ...(hasOwn(patch, "cursorApiEndpoint") ? { apiEndpoint: patch.cursorApiEndpoint ?? "" } : {}),
      ...(hasOwn(patch, "cursorBinaryPath") ? { binaryPath: patch.cursorBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customCursorModels")
        ? { customModels: patch.customCursorModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "geminiBinaryPath") || hasOwn(patch, "customGeminiModels")) {
    providers.gemini = {
      ...(hasOwn(patch, "geminiBinaryPath") ? { binaryPath: patch.geminiBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customGeminiModels")
        ? { customModels: patch.customGeminiModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "grokBinaryPath") || hasOwn(patch, "customGrokModels")) {
    providers.grok = {
      ...(hasOwn(patch, "grokBinaryPath") ? { binaryPath: patch.grokBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customGrokModels") ? { customModels: patch.customGrokModels ?? [] } : {}),
    };
  }
  if (
    hasOwn(patch, "kimiBinaryPath") ||
    hasOwn(patch, "customKimiModels") ||
    hasOwn(patch, "kimiRegion")
  ) {
    providers.kimi = {
      ...(hasOwn(patch, "kimiRegion") ? { region: patch.kimiRegion ?? "existing" } : {}),
      ...(hasOwn(patch, "kimiBinaryPath") ? { binaryPath: patch.kimiBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customKimiModels") ? { customModels: patch.customKimiModels ?? [] } : {}),
    };
  }
  if (hasOwn(patch, "iflowBinaryPath") || hasOwn(patch, "customIflowModels")) {
    providers.iflow = {
      ...(hasOwn(patch, "iflowBinaryPath") ? { binaryPath: patch.iflowBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customIflowModels")
        ? { customModels: patch.customIflowModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "qwenBinaryPath") || hasOwn(patch, "customQwenModels")) {
    providers.qwen = {
      ...(hasOwn(patch, "qwenBinaryPath") ? { binaryPath: patch.qwenBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customQwenModels") ? { customModels: patch.customQwenModels ?? [] } : {}),
    };
  }
  if (hasOwn(patch, "copilotBinaryPath") || hasOwn(patch, "customCopilotModels")) {
    providers.copilot = {
      ...(hasOwn(patch, "copilotBinaryPath") ? { binaryPath: patch.copilotBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customCopilotModels")
        ? { customModels: patch.customCopilotModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "codebuddyBinaryPath") || hasOwn(patch, "customCodebuddyModels")) {
    providers.codebuddy = {
      ...(hasOwn(patch, "codebuddyBinaryPath")
        ? { binaryPath: patch.codebuddyBinaryPath ?? "" }
        : {}),
      ...(hasOwn(patch, "customCodebuddyModels")
        ? { customModels: patch.customCodebuddyModels ?? [] }
        : {}),
    };
  }
  if (
    hasOwn(patch, "doubaoBinaryPath") ||
    hasOwn(patch, "customDoubaoModels") ||
    hasOwn(patch, "doubaoRegion")
  ) {
    providers.doubao = {
      ...(hasOwn(patch, "doubaoRegion") ? { region: patch.doubaoRegion ?? "china" } : {}),
      ...(hasOwn(patch, "doubaoBinaryPath") ? { binaryPath: patch.doubaoBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customDoubaoModels")
        ? { customModels: patch.customDoubaoModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "deepseekBinaryPath") || hasOwn(patch, "customDeepseekModels")) {
    providers.deepseek = {
      ...(hasOwn(patch, "deepseekBinaryPath")
        ? { binaryPath: patch.deepseekBinaryPath ?? "" }
        : {}),
      ...(hasOwn(patch, "customDeepseekModels")
        ? { customModels: patch.customDeepseekModels ?? [] }
        : {}),
    };
  }
  if (hasOwn(patch, "droidBinaryPath") || hasOwn(patch, "customDroidModels")) {
    providers.droid = {
      ...(hasOwn(patch, "droidBinaryPath") ? { binaryPath: patch.droidBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customDroidModels")
        ? { customModels: patch.customDroidModels ?? [] }
        : {}),
    };
  }
  if (
    hasOwn(patch, "kiloBinaryPath") ||
    hasOwn(patch, "kiloServerUrl") ||
    hasOwn(patch, "kiloServerPassword") ||
    hasOwn(patch, "customKiloModels")
  ) {
    providers.kilo = {
      ...(hasOwn(patch, "kiloBinaryPath") ? { binaryPath: patch.kiloBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "kiloServerUrl") ? { serverUrl: patch.kiloServerUrl ?? "" } : {}),
      ...(hasOwn(patch, "kiloServerPassword")
        ? { serverPassword: patch.kiloServerPassword ?? "" }
        : {}),
      ...(hasOwn(patch, "customKiloModels") ? { customModels: patch.customKiloModels ?? [] } : {}),
    };
  }
  if (
    hasOwn(patch, "openCodeBinaryPath") ||
    hasOwn(patch, "openCodeExperimentalWebSockets") ||
    hasOwn(patch, "openCodeServerUrl") ||
    hasOwn(patch, "openCodeServerPassword") ||
    hasOwn(patch, "customOpenCodeModels")
  ) {
    providers.opencode = {
      ...(hasOwn(patch, "openCodeBinaryPath")
        ? { binaryPath: patch.openCodeBinaryPath ?? "" }
        : {}),
      ...(hasOwn(patch, "openCodeExperimentalWebSockets")
        ? { experimentalWebSockets: Boolean(patch.openCodeExperimentalWebSockets) }
        : {}),
      ...(hasOwn(patch, "openCodeServerUrl") ? { serverUrl: patch.openCodeServerUrl ?? "" } : {}),
      ...(hasOwn(patch, "openCodeServerPassword")
        ? { serverPassword: patch.openCodeServerPassword ?? "" }
        : {}),
      ...(hasOwn(patch, "customOpenCodeModels")
        ? { customModels: patch.customOpenCodeModels ?? [] }
        : {}),
    };
  }
  if (
    hasOwn(patch, "piAgentDir") ||
    hasOwn(patch, "piBinaryPath") ||
    hasOwn(patch, "customPiModels")
  ) {
    providers.pi = {
      ...(hasOwn(patch, "piAgentDir") ? { agentDir: patch.piAgentDir ?? "" } : {}),
      ...(hasOwn(patch, "piBinaryPath") ? { binaryPath: patch.piBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customPiModels") ? { customModels: patch.customPiModels ?? [] } : {}),
    };
  }
  if (hasOwn(patch, "museBinaryPath") || hasOwn(patch, "customMuseModels")) {
    providers.muse = {
      ...(hasOwn(patch, "museBinaryPath") ? { binaryPath: patch.museBinaryPath ?? "" } : {}),
      ...(hasOwn(patch, "customMuseModels") ? { customModels: patch.customMuseModels ?? [] } : {}),
    };
  }

  if (Object.keys(providers).length > 0) {
    serverPatch.providers = providers;
  }
  return serverPatch;
}

function isServerSettingsPatchEmpty(patch: ServerSettingsPatch): boolean {
  return Object.keys(patch).length === 0;
}

function buildInitialServerSettingsMigrationPatch(settings: AppSettings): ServerSettingsPatch {
  const patch: Partial<Mutable<AppSettings>> = {};
  const normalizedSettings = normalizeAppSettings(settings);
  const defaults = DEFAULT_APP_SETTINGS;

  for (const key of [
    "claudeBinaryPath",
    "codexBinaryPath",
    "codexHomePath",
    "cursorApiEndpoint",
    "cursorBinaryPath",
    "defaultThreadEnvMode",
    "enableAssistantStreaming",
    "enableProviderUpdateChecks",
    "geminiBinaryPath",
    "grokBinaryPath",
    "kimiBinaryPath",
    "kimiRegion",
    "iflowBinaryPath",
    "qwenBinaryPath",
    "copilotBinaryPath",
    "codebuddyBinaryPath",
    "doubaoBinaryPath",
    "doubaoRegion",
    "deepseekBinaryPath",
    "droidBinaryPath",
    "kiloBinaryPath",
    "kiloServerPassword",
    "kiloServerUrl",
    "openCodeBinaryPath",
    "openCodeExperimentalWebSockets",
    "openCodeServerPassword",
    "openCodeServerUrl",
    "piAgentDir",
    "piBinaryPath",
    "museBinaryPath",
    "textGenerationModel",
    "textGenerationProvider",
  ] as const) {
    if (normalizedSettings[key] !== defaults[key]) {
      patch[key] = normalizedSettings[key] as never;
    }
  }

  for (const key of [
    "customCodexModels",
    "customClaudeModels",
    "customCursorModels",
    "customGeminiModels",
    "customGrokModels",
    "customKimiModels",
    "customIflowModels",
    "customQwenModels",
    "customCopilotModels",
    "customCodebuddyModels",
    "customDoubaoModels",
    "customDeepseekModels",
    "customDroidModels",
    "customKiloModels",
    "customOpenCodeModels",
    "customPiModels",
    "customMuseModels",
  ] as const) {
    if (normalizedSettings[key].length > 0) {
      patch[key] = normalizedSettings[key] as never;
    }
  }

  return appSettingsPatchToServerSettingsPatch(patch);
}

export function normalizeStoredAppSettings(settings: AppSettings): AppSettings {
  return normalizeAppSettings(settings);
}

export function getCustomModelsForProvider(
  settings: Pick<AppSettings, CustomModelSettingsKey>,
  provider: ProviderKind,
): readonly string[] {
  if (provider === "group" || provider === "localChat") return [];
  return settings[PROVIDER_CUSTOM_MODEL_CONFIG[provider].settingsKey];
}

export function getDefaultCustomModelsForProvider(
  defaults: Pick<AppSettings, CustomModelSettingsKey>,
  provider: ProviderKind,
): readonly string[] {
  if (provider === "group" || provider === "localChat") return [];
  return defaults[PROVIDER_CUSTOM_MODEL_CONFIG[provider].defaultSettingsKey];
}

export function patchCustomModels(
  provider: ProviderKind,
  models: string[],
): Partial<Pick<AppSettings, CustomModelSettingsKey>> {
  if (provider === "group" || provider === "localChat") return {};
  return {
    [PROVIDER_CUSTOM_MODEL_CONFIG[provider].settingsKey]: models,
  };
}

export function getCustomModelsByProvider(
  settings: Pick<AppSettings, CustomModelSettingsKey>,
): Record<ProviderKind, readonly string[]> {
  return {
    codex: getCustomModelsForProvider(settings, "codex"),
    claudeAgent: getCustomModelsForProvider(settings, "claudeAgent"),
    cursor: getCustomModelsForProvider(settings, "cursor"),
    gemini: getCustomModelsForProvider(settings, "gemini"),
    grok: getCustomModelsForProvider(settings, "grok"),
    kimi: getCustomModelsForProvider(settings, "kimi"),
    iflow: getCustomModelsForProvider(settings, "iflow"),
    qwen: getCustomModelsForProvider(settings, "qwen"),
    copilot: getCustomModelsForProvider(settings, "copilot"),
    codebuddy: getCustomModelsForProvider(settings, "codebuddy"),
    doubao: getCustomModelsForProvider(settings, "doubao"),
    deepseek: getCustomModelsForProvider(settings, "deepseek"),
    droid: getCustomModelsForProvider(settings, "droid"),
    kilo: getCustomModelsForProvider(settings, "kilo"),
    opencode: getCustomModelsForProvider(settings, "opencode"),
    pi: getCustomModelsForProvider(settings, "pi"),
    muse: getCustomModelsForProvider(settings, "muse"),
    djlCloud: getCustomModelsForProvider(settings, "djlCloud"),
    localChat: [],
    group: [],
  };
}

export function getAppModelOptions(
  provider: ProviderKind,
  customModels: readonly string[],
  selectedModel?: string | null,
): AppModelOption[] {
  const normalizedSelectedModel = normalizeModelSlug(selectedModel, provider);
  const options: AppModelOption[] = getModelOptions(provider).map(({ slug, name }) => ({
    provider,
    slug,
    name,
    // The chat's own Claude model stays listed (and selected) when Claude Code's list replaces
    // the catalog, so a chat never moves to another model on its own.
    isCustom: provider === "claudeAgent" && slug === normalizedSelectedModel,
  }));
  const seen = new Set(options.map((option) => option.slug));
  const trimmedSelectedModel = selectedModel?.trim().toLowerCase();

  for (const slug of normalizeCustomModelSlugs(customModels, provider)) {
    if (seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    options.push({
      provider,
      slug,
      name: formatProviderModelOptionName({ provider, slug }),
      isCustom: true,
    });
  }

  const selectedModelMatchesExistingName =
    typeof trimmedSelectedModel === "string" &&
    options.some((option) => option.name.toLowerCase() === trimmedSelectedModel);
  if (
    normalizedSelectedModel &&
    !seen.has(normalizedSelectedModel) &&
    !selectedModelMatchesExistingName
  ) {
    options.push({
      provider,
      slug: normalizedSelectedModel,
      name: formatProviderModelOptionName({ provider, slug: normalizedSelectedModel }),
      isCustom: true,
    });
  }

  return options;
}

type GitTextGenerationDiscoveredProvider = "codex" | "kilo" | "opencode";

export function mapCatalogModelOptionsToAppModelOptions(
  provider: GitTextGenerationDiscoveredProvider,
  options: ReadonlyArray<ProviderModelOption & { isCustom?: boolean }>,
): AppModelOption[] {
  return options.map((option) => ({
    ...option,
    provider,
    isCustom: option.isCustom ?? false,
  }));
}

export function getGitTextGenerationModelOptions(
  settings: Pick<
    AppSettings,
    | "customCodexModels"
    | "customKiloModels"
    | "customOpenCodeModels"
    | "textGenerationModel"
    | "textGenerationProvider"
  >,
  discoveredOptionsByProvider?: Partial<
    Record<
      GitTextGenerationDiscoveredProvider,
      ReadonlyArray<ProviderModelOption & { isCustom?: boolean }>
    >
  >,
): AppModelOption[] {
  const options = [
    ...(discoveredOptionsByProvider?.codex
      ? mapCatalogModelOptionsToAppModelOptions("codex", discoveredOptionsByProvider.codex)
      : getAppModelOptions("codex", settings.customCodexModels)),
    ...(discoveredOptionsByProvider?.kilo
      ? mapCatalogModelOptionsToAppModelOptions("kilo", discoveredOptionsByProvider.kilo)
      : getAppModelOptions("kilo", settings.customKiloModels)),
    ...(discoveredOptionsByProvider?.opencode
      ? mapCatalogModelOptionsToAppModelOptions("opencode", discoveredOptionsByProvider.opencode)
      : getAppModelOptions("opencode", settings.customOpenCodeModels)),
  ];
  const deduped: AppModelOption[] = [];
  const seen = new Set<string>();

  for (const option of options) {
    const key = `${option.provider}:${option.slug}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(option);
  }

  const selectedModel = settings.textGenerationModel?.trim();
  const selectedProvider =
    settings.textGenerationProvider ??
    resolveTextGenerationProvider(selectedModel !== undefined ? { model: selectedModel } : {});
  if (selectedModel && !seen.has(`${selectedProvider}:${selectedModel}`)) {
    deduped.push({
      provider: selectedProvider,
      slug: selectedModel,
      name: formatProviderModelOptionName({ provider: selectedProvider, slug: selectedModel }),
      isCustom: true,
    });
  }

  return deduped;
}

export function resolveAppModelSelection(
  provider: ProviderKind,
  customModels: Record<ProviderKind, readonly string[]>,
  selectedModel: string | null | undefined,
): string {
  const customModelsForProvider = customModels[provider];
  const options = getAppModelOptions(provider, customModelsForProvider, selectedModel);
  return (
    resolveSelectableModel(provider, selectedModel, options) ?? getDefaultModel(provider) ?? ""
  );
}

export function getCustomModelOptionsByProvider(
  settings: Pick<AppSettings, CustomModelSettingsKey>,
): Record<ProviderKind, ReadonlyArray<ProviderModelOption>> {
  const customModelsByProvider = getCustomModelsByProvider(settings);
  return {
    codex: getAppModelOptions("codex", customModelsByProvider.codex),
    claudeAgent: getAppModelOptions("claudeAgent", customModelsByProvider.claudeAgent),
    cursor: getAppModelOptions("cursor", customModelsByProvider.cursor),
    gemini: getAppModelOptions("gemini", customModelsByProvider.gemini),
    grok: getAppModelOptions("grok", customModelsByProvider.grok),
    kimi: getAppModelOptions("kimi", customModelsByProvider.kimi),
    iflow: getAppModelOptions("iflow", customModelsByProvider.iflow),
    qwen: getAppModelOptions("qwen", customModelsByProvider.qwen),
    copilot: getAppModelOptions("copilot", customModelsByProvider.copilot),
    codebuddy: getAppModelOptions("codebuddy", customModelsByProvider.codebuddy),
    doubao: getAppModelOptions("doubao", customModelsByProvider.doubao),
    deepseek: getAppModelOptions("deepseek", customModelsByProvider.deepseek),
    droid: getAppModelOptions("droid", customModelsByProvider.droid),
    kilo: getAppModelOptions("kilo", customModelsByProvider.kilo),
    opencode: getAppModelOptions("opencode", customModelsByProvider.opencode),
    pi: getAppModelOptions("pi", customModelsByProvider.pi),
    muse: getAppModelOptions("muse", customModelsByProvider.muse),
    djlCloud: getAppModelOptions("djlCloud", customModelsByProvider.djlCloud),
    localChat: [],
    group: [],
  };
}

export function getProviderStartOptions(
  settings: Pick<
    AppSettings,
    | "claudeBinaryPath"
    | "codexBinaryPath"
    | "codexHomePath"
    | "cursorApiEndpoint"
    | "cursorBinaryPath"
    | "geminiBinaryPath"
    | "grokBinaryPath"
    | "kimiBinaryPath"
    | "iflowBinaryPath"
    | "qwenBinaryPath"
    | "copilotBinaryPath"
    | "codebuddyBinaryPath"
    | "doubaoBinaryPath"
    | "deepseekBinaryPath"
    | "droidBinaryPath"
    | "kiloBinaryPath"
    | "kiloServerPassword"
    | "kiloServerUrl"
    | "openCodeBinaryPath"
    | "openCodeExperimentalWebSockets"
    | "openCodeServerPassword"
    | "openCodeServerUrl"
    | "piAgentDir"
    | "piBinaryPath"
    | "museBinaryPath"
  >,
): ProviderStartOptions | undefined {
  const codexBinaryPath = normalizeProviderBinaryPathOverride("codex", settings.codexBinaryPath);
  const claudeBinaryPath = normalizeProviderBinaryPathOverride(
    "claudeAgent",
    settings.claudeBinaryPath,
  );
  const cursorBinaryPath = normalizeProviderBinaryPathOverride("cursor", settings.cursorBinaryPath);
  const grokBinaryPath = normalizeProviderBinaryPathOverride("grok", settings.grokBinaryPath);
  const kimiBinaryPath = normalizeProviderBinaryPathOverride("kimi", settings.kimiBinaryPath);
  const iflowBinaryPath = normalizeProviderBinaryPathOverride("iflow", settings.iflowBinaryPath);
  const qwenBinaryPath = normalizeProviderBinaryPathOverride("qwen", settings.qwenBinaryPath);
  const copilotBinaryPath = normalizeProviderBinaryPathOverride(
    "copilot",
    settings.copilotBinaryPath,
  );
  const codebuddyBinaryPath = normalizeProviderBinaryPathOverride(
    "codebuddy",
    settings.codebuddyBinaryPath,
  );
  const doubaoBinaryPath = normalizeProviderBinaryPathOverride("doubao", settings.doubaoBinaryPath);
  const deepseekBinaryPath = normalizeProviderBinaryPathOverride(
    "deepseek",
    settings.deepseekBinaryPath,
  );
  const museBinaryPath = normalizeProviderBinaryPathOverride("muse", settings.museBinaryPath);
  const homePath = settings.codexHomePath.trim();
  const apiEndpoint = settings.cursorApiEndpoint.trim();
  const options: ProviderStartOptions = {
    ...(grokBinaryPath ? { grok: { binaryPath: grokBinaryPath } } : {}),
    ...(kimiBinaryPath ? { kimi: { binaryPath: kimiBinaryPath } } : {}),
    ...(iflowBinaryPath ? { iflow: { binaryPath: iflowBinaryPath } } : {}),
    ...(qwenBinaryPath ? { qwen: { binaryPath: qwenBinaryPath } } : {}),
    ...(copilotBinaryPath ? { copilot: { binaryPath: copilotBinaryPath } } : {}),
    ...(codebuddyBinaryPath ? { codebuddy: { binaryPath: codebuddyBinaryPath } } : {}),
    ...(doubaoBinaryPath ? { doubao: { binaryPath: doubaoBinaryPath } } : {}),
    ...(deepseekBinaryPath ? { deepseek: { binaryPath: deepseekBinaryPath } } : {}),
    ...(museBinaryPath ? { muse: { binaryPath: museBinaryPath } } : {}),
    ...(codexBinaryPath || homePath
      ? {
          codex: {
            ...(codexBinaryPath ? { binaryPath: codexBinaryPath } : {}),
            ...(homePath ? { homePath } : {}),
          },
        }
      : {}),
    ...(claudeBinaryPath ? { claudeAgent: { binaryPath: claudeBinaryPath } } : {}),
    ...(cursorBinaryPath || apiEndpoint
      ? {
          cursor: {
            ...(cursorBinaryPath ? { binaryPath: cursorBinaryPath } : {}),
            ...(apiEndpoint ? { apiEndpoint } : {}),
          },
        }
      : {}),
    ...(settings.openCodeExperimentalWebSockets
      ? { opencode: { experimentalWebSockets: true } }
      : {}),
  };
  return Object.keys(options).length ? options : undefined;
}

/**
 * Single source of truth for mapping the streaming preference onto the orchestration
 * delivery mode used when dispatching turns (composer, chat, and kanban share this).
 */
export function resolveAssistantDeliveryMode(
  settings: Pick<AppSettings, "enableAssistantStreaming">,
): AssistantDeliveryMode {
  return settings.enableAssistantStreaming ? "streaming" : "buffered";
}

export function getCustomBinaryPathForProvider(
  settings: Pick<
    AppSettings,
    | "claudeBinaryPath"
    | "codexBinaryPath"
    | "cursorBinaryPath"
    | "geminiBinaryPath"
    | "grokBinaryPath"
    | "kimiBinaryPath"
    | "iflowBinaryPath"
    | "qwenBinaryPath"
    | "copilotBinaryPath"
    | "codebuddyBinaryPath"
    | "doubaoBinaryPath"
    | "deepseekBinaryPath"
    | "droidBinaryPath"
    | "kiloBinaryPath"
    | "openCodeBinaryPath"
    | "piBinaryPath"
    | "museBinaryPath"
  >,
  provider: ProviderKind,
): string {
  switch (provider) {
    case "codex":
      return normalizeProviderBinaryPathOverride(provider, settings.codexBinaryPath);
    case "claudeAgent":
      return normalizeProviderBinaryPathOverride(provider, settings.claudeBinaryPath);
    case "cursor":
      return normalizeProviderBinaryPathOverride(provider, settings.cursorBinaryPath);
    case "gemini":
      return normalizeProviderBinaryPathOverride(provider, settings.geminiBinaryPath);
    case "grok":
      return normalizeProviderBinaryPathOverride(provider, settings.grokBinaryPath);
    case "kimi":
      return normalizeProviderBinaryPathOverride(provider, settings.kimiBinaryPath);
    case "iflow":
      return normalizeProviderBinaryPathOverride(provider, settings.iflowBinaryPath);
    case "qwen":
      return normalizeProviderBinaryPathOverride(provider, settings.qwenBinaryPath);
    case "copilot":
      return normalizeProviderBinaryPathOverride(provider, settings.copilotBinaryPath);
    case "codebuddy":
      return normalizeProviderBinaryPathOverride(provider, settings.codebuddyBinaryPath);
    case "doubao":
      return normalizeProviderBinaryPathOverride(provider, settings.doubaoBinaryPath);
    case "deepseek":
      return normalizeProviderBinaryPathOverride(provider, settings.deepseekBinaryPath);
    case "droid":
      return normalizeProviderBinaryPathOverride(provider, settings.droidBinaryPath);
    case "kilo":
      return normalizeProviderBinaryPathOverride(provider, settings.kiloBinaryPath);
    case "opencode":
      return normalizeProviderBinaryPathOverride(provider, settings.openCodeBinaryPath);
    case "pi":
      return normalizeProviderBinaryPathOverride(provider, settings.piBinaryPath);
    case "muse":
      return normalizeProviderBinaryPathOverride(provider, settings.museBinaryPath);
    case "djlCloud":
    case "localChat":
    case "group":
      return "";
  }
}

export function useAppSettings() {
  const queryClient = useQueryClient();
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const [localSettings, setSettings] = useLocalStorage(
    APP_SETTINGS_STORAGE_KEY,
    DEFAULT_APP_SETTINGS,
    AppSettingsSchema,
  );
  const normalizedStoredSettingsRef = useRef(false);

  const defaults = useMemo(
    () =>
      normalizeAppSettings({
        ...DEFAULT_APP_SETTINGS,
        ...serverSettingsToAppSettings(DEFAULT_SERVER_SETTINGS),
      }),
    [],
  );

  const settings = useMemo(
    () =>
      normalizeAppSettings({
        ...localSettings,
        ...(serverSettingsQuery.data ? serverSettingsToAppSettings(serverSettingsQuery.data) : {}),
      }),
    [localSettings, serverSettingsQuery.data],
  );

  useEffect(() => {
    if (normalizedStoredSettingsRef.current) {
      return;
    }
    normalizedStoredSettingsRef.current = true;

    setSettings((previous) => normalizeStoredAppSettings(previous));
  }, [setSettings]);

  useEffect(() => {
    if (!serverSettingsQuery.data || serverSettingsMigrationInFlight) {
      return;
    }
    if (globalThis.localStorage?.getItem(SERVER_SETTINGS_MIGRATION_STORAGE_KEY) === "1") {
      return;
    }

    const migrationPatch = buildInitialServerSettingsMigrationPatch(localSettings);
    if (isServerSettingsPatchEmpty(migrationPatch)) {
      globalThis.localStorage?.setItem(SERVER_SETTINGS_MIGRATION_STORAGE_KEY, "1");
      return;
    }

    serverSettingsMigrationInFlight = true;
    void ensureNativeApi()
      .server.updateSettings(migrationPatch)
      .then((nextSettings) => {
        queryClient.setQueryData(serverQueryKeys.settings(), nextSettings);
        globalThis.localStorage?.setItem(SERVER_SETTINGS_MIGRATION_STORAGE_KEY, "1");
      })
      .catch(() => {
        void queryClient.invalidateQueries({ queryKey: serverQueryKeys.settings() });
      })
      .finally(() => {
        serverSettingsMigrationInFlight = false;
      });
  }, [localSettings, queryClient, serverSettingsQuery.data]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => applyLocalAppSettingsPatch(prev, patch));
      if (touchesProviderDiscoverySettings(patch)) {
        void queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all });
      }

      const serverPatch = appSettingsPatchToServerSettingsPatch(patch);
      if (isServerSettingsPatchEmpty(serverPatch)) {
        return;
      }

      void ensureNativeApi()
        .server.updateSettings(serverPatch)
        .then((nextSettings) => {
          queryClient.setQueryData(serverQueryKeys.settings(), nextSettings);
        })
        .catch(() => {
          void queryClient.invalidateQueries({ queryKey: serverQueryKeys.settings() });
        });
    },
    [queryClient, setSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_APP_SETTINGS);
    void queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all });
    const serverPatch = appSettingsPatchToServerSettingsPatch(defaults);
    void ensureNativeApi()
      .server.updateSettings(serverPatch)
      .then((nextSettings) => {
        queryClient.setQueryData(serverQueryKeys.settings(), nextSettings);
      })
      .catch(() => {
        void queryClient.invalidateQueries({ queryKey: serverQueryKeys.settings() });
      });
  }, [defaults, queryClient, setSettings]);

  return {
    settings,
    updateSettings,
    resetSettings,
    defaults,
  } as const;
}
