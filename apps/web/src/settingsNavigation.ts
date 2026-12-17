// FILE: settingsNavigation.ts
// Purpose: Share the settings topic taxonomy between the main sidebar and the settings screen.
// Layer: Route/UI support
// Exports: section ids, nav items, and search normalization helper

export const SETTINGS_SECTION_IDS = [
  "general",
  "profile",
  "appearance",
  "notifications",
  "computer",
  "remote",
  "machines",
  "behavior",
  "shortcuts",
  "worktrees",
  "archived",
  "accounts",
  "ai-accounts",
  "local-models",
  "dictation",
  "voice",
  "servers",
  "plugins",
  "skills",
  "usage",
  "advanced",
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];
export type SettingsNavGroupId = "app" | "djl";
type SettingsNavCatalogItemId =
  | Exclude<SettingsSectionId, "local-models" | "ai-accounts">
  | "localModels"
  | "aiAccounts";
type SettingsNavItemTranslationKey =
  `navigation.items.${SettingsNavCatalogItemId}.${"label" | "description" | "eyebrow"}`;

/**
 * Deep-link scroll targets inside a settings panel. Each id is shared by the element that owns
 * it (its `id` + scroll ref), the panel effect that scrolls it into view, and any caller that
 * navigates to it via `?target=…`. Centralizing them keeps the anchor and its links from
 * silently drifting apart.
 */
export const SETTINGS_TARGETS = {
  modelProviders: "model-providers",
  providerUpdates: "provider-updates",
  providerInstalls: "provider-installs",
  environmentPanel: "environment-panel",
  /** Opens the Add machine dialog on the Machines page. */
  addMachine: "add-machine",
} as const;

export type SettingsTargetId = (typeof SETTINGS_TARGETS)[keyof typeof SETTINGS_TARGETS];

export type SettingsNavItem = {
  id: SettingsSectionId;
  group: SettingsNavGroupId;
  labelKey: SettingsNavItemTranslationKey;
  descriptionKey: SettingsNavItemTranslationKey;
  /** Basename of a SVG under `/central-icons-reversed`. */
  icon: string;
  eyebrowKey: SettingsNavItemTranslationKey;
  desktopOnly?: boolean;
  /**
   * Shown as a section of this page instead of a page of its own, so the settings list stays
   * short. Old links and search results for it land on that page, scrolled to the section.
   */
  mergedInto?: SettingsSectionId;
};

export const SETTINGS_NAV_GROUPS: ReadonlyArray<{
  id: SettingsNavGroupId;
  labelKey: "navigation.groups.app" | "navigation.groups.djl";
}> = [
  { id: "app", labelKey: "navigation.groups.app" },
  { id: "djl", labelKey: "navigation.groups.djl" },
] as const;

export const SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = [
  {
    id: "computer",
    group: "app",
    labelKey: "navigation.items.computer.label",
    descriptionKey: "navigation.items.computer.description",
    eyebrowKey: "navigation.items.computer.eyebrow",
    icon: "djl-agent-cursor",
    desktopOnly: true,
  },
  {
    id: "accounts",
    group: "djl",
    labelKey: "navigation.items.accounts.label",
    descriptionKey: "navigation.items.accounts.description",
    icon: "user",
    eyebrowKey: "navigation.items.accounts.eyebrow",
  },
  {
    id: "general",
    group: "app",
    labelKey: "navigation.items.general.label",
    descriptionKey: "navigation.items.general.description",
    icon: "settings-gear-1",
    eyebrowKey: "navigation.items.general.eyebrow",
  },
  {
    id: "profile",
    group: "app",
    labelKey: "navigation.items.profile.label",
    descriptionKey: "navigation.items.profile.description",
    icon: "user",
    eyebrowKey: "navigation.items.profile.eyebrow",
  },
  {
    id: "appearance",
    group: "app",
    labelKey: "navigation.items.appearance.label",
    descriptionKey: "navigation.items.appearance.description",
    icon: "color-palette",
    eyebrowKey: "navigation.items.appearance.eyebrow",
  },
  {
    id: "notifications",
    mergedInto: "general",
    group: "app",
    labelKey: "navigation.items.notifications.label",
    descriptionKey: "navigation.items.notifications.description",
    icon: "bell",
    eyebrowKey: "navigation.items.notifications.eyebrow",
  },
  {
    id: "remote",
    group: "app",
    labelKey: "navigation.items.remote.label",
    descriptionKey: "navigation.items.remote.description",
    icon: "phone-haptic",
    eyebrowKey: "navigation.items.remote.eyebrow",
    desktopOnly: true,
  },
  {
    id: "machines",
    group: "app",
    labelKey: "navigation.items.machines.label",
    descriptionKey: "navigation.items.machines.description",
    icon: "server",
    eyebrowKey: "navigation.items.machines.eyebrow",
    desktopOnly: true,
  },
  {
    id: "behavior",
    mergedInto: "general",
    group: "app",
    labelKey: "navigation.items.behavior.label",
    descriptionKey: "navigation.items.behavior.description",
    icon: "settings-slider-hor",
    eyebrowKey: "navigation.items.behavior.eyebrow",
  },
  {
    id: "shortcuts",
    mergedInto: "advanced",
    group: "app",
    labelKey: "navigation.items.shortcuts.label",
    descriptionKey: "navigation.items.shortcuts.description",
    icon: "shortcut",
    eyebrowKey: "navigation.items.shortcuts.eyebrow",
  },
  {
    id: "worktrees",
    mergedInto: "advanced",
    group: "app",
    labelKey: "navigation.items.worktrees.label",
    descriptionKey: "navigation.items.worktrees.description",
    icon: "branch-simple",
    eyebrowKey: "navigation.items.worktrees.eyebrow",
  },
  {
    id: "archived",
    group: "app",
    labelKey: "navigation.items.archived.label",
    descriptionKey: "navigation.items.archived.description",
    icon: "archive",
    eyebrowKey: "navigation.items.archived.eyebrow",
  },
  {
    id: "ai-accounts",
    mergedInto: "accounts",
    group: "djl",
    labelKey: "navigation.items.aiAccounts.label",
    descriptionKey: "navigation.items.aiAccounts.description",
    icon: "people-2",
    eyebrowKey: "navigation.items.aiAccounts.eyebrow",
  },
  {
    id: "local-models",
    group: "djl",
    labelKey: "navigation.items.localModels.label",
    descriptionKey: "navigation.items.localModels.description",
    icon: "chip",
    eyebrowKey: "navigation.items.localModels.eyebrow",
    desktopOnly: true,
  },
  {
    id: "dictation",
    group: "djl",
    labelKey: "navigation.items.dictation.label",
    descriptionKey: "navigation.items.dictation.description",
    icon: "microphone",
    eyebrowKey: "navigation.items.dictation.eyebrow",
  },
  {
    id: "voice",
    group: "djl",
    labelKey: "navigation.items.voice.label",
    descriptionKey: "navigation.items.voice.description",
    icon: "voice-3",
    eyebrowKey: "navigation.items.voice.eyebrow",
    desktopOnly: true,
  },
  {
    id: "servers",
    mergedInto: "advanced",
    group: "djl",
    labelKey: "navigation.items.servers.label",
    descriptionKey: "navigation.items.servers.description",
    icon: "server",
    eyebrowKey: "navigation.items.servers.eyebrow",
    desktopOnly: true,
  },
  {
    id: "plugins",
    group: "djl",
    labelKey: "navigation.items.plugins.label",
    descriptionKey: "navigation.items.plugins.description",
    icon: "puzzle",
    eyebrowKey: "navigation.items.plugins.eyebrow",
  },
  {
    id: "skills",
    mergedInto: "plugins",
    group: "djl",
    labelKey: "navigation.items.skills.label",
    descriptionKey: "navigation.items.skills.description",
    icon: "building-blocks",
    eyebrowKey: "navigation.items.skills.eyebrow",
  },
  {
    id: "usage",
    group: "djl",
    labelKey: "navigation.items.usage.label",
    descriptionKey: "navigation.items.usage.description",
    icon: "gauge",
    eyebrowKey: "navigation.items.usage.eyebrow",
  },
  {
    id: "advanced",
    group: "djl",
    labelKey: "navigation.items.advanced.label",
    descriptionKey: "navigation.items.advanced.description",
    icon: "toolbox",
    eyebrowKey: "navigation.items.advanced.eyebrow",
  },
] as const;

/** The pages listed in the settings sidebar; merged sections live inside one of them. */
export const SETTINGS_PAGE_ITEMS: readonly SettingsNavItem[] = SETTINGS_NAV_ITEMS.filter(
  (item) => item.mergedInto === undefined,
);

/** DOM id of a merged section inside its page, used to scroll old links to it. */
export function settingsMergedSectionAnchorId(section: SettingsSectionId): string {
  return `settings-page-${section}`;
}

/**
 * Stable DOM id for a settings row. Callers pass a semantic id that never depends on
 * translated display copy. Existing English-slug ids are intentionally retained so saved
 * deep links continue to work.
 */
export function settingRowAnchorId(settingId: string): string {
  const slug = settingId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `setting-${slug}`;
}

export function normalizeSettingsSection(value: unknown): SettingsSectionId {
  if (typeof value !== "string") {
    return "general";
  }
  // The retired "Models & API keys" page (and its older "providers" alias) now lives in Accounts.
  if (value === "models" || value === "providers") return "accounts";
  const section = SETTINGS_SECTION_IDS.find((candidate) => candidate === value);
  if (!section) return "general";
  return SETTINGS_NAV_ITEMS.find((item) => item.id === section)?.mergedInto ?? section;
}
