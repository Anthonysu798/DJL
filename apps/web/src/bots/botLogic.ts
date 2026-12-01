// FILE: botLogic.ts
// Purpose: Pure helpers for DJL Bots: which chat to open, list order, skills by name, the AI
//          an imported bot starts on, the provider option a thinking level sets, and validation.
// Layer: Web bots logic

import {
  BOT_LIMITS,
  BOT_NAME_MAX,
  BOT_SOUL_MAX_CHARS,
  type Bot,
  type BotCreateInput,
  type BotPermission,
  type ProjectId,
  type ProviderKind,
  type ProviderSkillDescriptor,
  type ProviderSkillReference,
  type RuntimeMode,
  type ThreadId,
} from "@djl/contracts";
import { STARTER_SKILL_IDS, STARTER_SKILL_PATH_PREFIX } from "@djl/starter-skills";

import type { SidebarThreadSummary } from "../types";

export type BotModelSelection = BotCreateInput["modelSelection"];

export type BotThreadLike = Pick<
  SidebarThreadSummary,
  | "id"
  | "projectId"
  | "createdAt"
  | "updatedAt"
  | "latestUserMessageAt"
  | "archivedAt"
  | "worktreePath"
>;

const activityOf = (thread: BotThreadLike): string =>
  thread.latestUserMessageAt ?? thread.updatedAt ?? thread.createdAt;

/** The bot's most recent unarchived chat itself (that `accept` allows), found in one pass. */
export function pickLatestBotThreadOf<T extends BotThreadLike>(
  threads: readonly T[],
  projectId: ProjectId,
  accept: (thread: T) => boolean = () => true,
): T | null {
  let latest: T | null = null;
  for (const thread of threads) {
    if (thread.projectId !== projectId || thread.archivedAt || !accept(thread)) continue;
    if (!latest || activityOf(thread) > activityOf(latest)) latest = thread;
  }
  return latest;
}

export function pickLatestBotThread(
  threads: readonly BotThreadLike[],
  projectId: ProjectId,
): ThreadId | null {
  return pickLatestBotThreadOf(threads, projectId)?.id ?? null;
}

/** The bot's most recent chat that works in its home, not in a worktree. */
export function pickLatestLocalBotThread(
  threads: readonly BotThreadLike[],
  projectId: ProjectId,
): ThreadId | null {
  return (
    pickLatestBotThreadOf(threads, projectId, (thread) => thread.worktreePath === null)?.id ?? null
  );
}

export function orderBotsByActivity(
  bots: readonly Bot[],
  threads: readonly BotThreadLike[],
): Bot[] {
  const lastActivity = new Map<ProjectId, string>();
  for (const thread of threads) {
    if (thread.archivedAt) continue;
    const activity = activityOf(thread);
    const previous = lastActivity.get(thread.projectId);
    if (!previous || activity > previous) lastActivity.set(thread.projectId, activity);
  }
  return [...bots].toSorted((left, right) => {
    const leftActivity = lastActivity.get(left.projectId);
    const rightActivity = lastActivity.get(right.projectId);
    if (leftActivity && rightActivity) return rightActivity.localeCompare(leftActivity);
    if (leftActivity) return -1;
    if (rightActivity) return 1;
    return right.createdAt.localeCompare(left.createdAt);
  });
}

export interface BotRoster {
  readonly pinned: Bot[];
  readonly others: Bot[];
  readonly hidden: Bot[];
}

/** The bots-mode roster: pinned bots, then the rest, then hidden ones; each by recent use. */
export function orderRoster(bots: readonly Bot[], threads: readonly BotThreadLike[]): BotRoster {
  const roster: BotRoster = { pinned: [], others: [], hidden: [] };
  for (const bot of orderBotsByActivity(bots, threads)) {
    if (bot.hidden) roster.hidden.push(bot);
    else if (bot.pinned) roster.pinned.push(bot);
    else roster.others.push(bot);
  }
  return roster;
}

export function starterSkillRef(id: string): ProviderSkillReference {
  return { name: id, path: `${STARTER_SKILL_PATH_PREFIX}${id}` };
}

export interface BotSkillChoice {
  readonly name: string;
  readonly path: string;
  readonly description?: string;
}

/**
 * Every skill a bot can know: the person's skills catalog plus DJL's bundled skills, which the
 * settings catalog leaves out. A catalog skill wins over a bundled one of the same name.
 */
export function botSkillChoices(
  catalog: readonly Pick<ProviderSkillDescriptor, "name" | "path" | "description">[],
): BotSkillChoice[] {
  const choices: BotSkillChoice[] = catalog.map((skill) => ({
    name: skill.name,
    path: skill.path,
    ...(skill.description ? { description: skill.description } : {}),
  }));
  const names = new Set(choices.map((choice) => choice.name.toLowerCase()));
  for (const id of STARTER_SKILL_IDS) {
    if (!names.has(id)) choices.push(starterSkillRef(id));
  }
  return choices;
}

export function resolveBotSkillNames(
  names: readonly string[],
  catalog: readonly Pick<ProviderSkillDescriptor, "name" | "path">[],
): { skills: ProviderSkillReference[]; missing: string[] } {
  const skills: ProviderSkillReference[] = [];
  const missing: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    const match = catalog.find((skill) => skill.name.toLowerCase() === key);
    if (match) {
      if (!skills.some((skill) => skill.path === match.path)) {
        skills.push({ name: match.name, path: match.path });
      }
    } else {
      missing.push(name);
    }
  }
  return { skills, missing };
}

/** An imported bot keeps its suggested AI only when that provider works on this computer. */
export function chooseImportedModel(
  suggested: BotModelSelection | null,
  readyProviders: ReadonlySet<ProviderKind>,
  fallback: BotModelSelection,
): BotModelSelection {
  return suggested && readyProviders.has(suggested.provider) ? suggested : fallback;
}

const EFFORT_KEY_BY_PROVIDER: Partial<Record<ProviderKind, string>> = {
  claudeAgent: "effort",
  codex: "reasoningEffort",
  cursor: "reasoningEffort",
  grok: "reasoningEffort",
  gemini: "thinkingLevel",
  pi: "thinkingLevel",
};

/** The model-options patch that sets a thinking level for this provider. */
export function botEffortPatch(provider: ProviderKind, levelId: string): Record<string, unknown> {
  const key = EFFORT_KEY_BY_PROVIDER[provider];
  return key ? { [key]: levelId } : {};
}

export function validateBotDraft(draft: { readonly name: string; readonly soul: string }): {
  name?: "required" | "tooLong";
  soul?: "tooLong";
} {
  const name = draft.name.trim();
  return {
    ...(name.length === 0 ? { name: "required" as const } : {}),
    ...(name.length > BOT_NAME_MAX ? { name: "tooLong" as const } : {}),
    ...(draft.soul.length > BOT_SOUL_MAX_CHARS ? { soul: "tooLong" as const } : {}),
  };
}

/** What is sent on save: single-line fields trimmed, empty questions dropped. */
export function normalizeBotDraft(draft: BotCreateInput): BotCreateInput {
  return {
    ...draft,
    name: draft.name.trim(),
    description: draft.description.trim(),
    starters: draft.starters
      .map((starter) => starter.trim())
      .filter((starter) => starter.length > 0),
  };
}

export function duplicateDraft(bot: Bot, soul: string, copyName: string): BotCreateInput {
  return {
    name: copyName,
    description: bot.description,
    avatar: bot.avatar,
    soul,
    modelSelection: bot.modelSelection,
    computerUse: bot.computerUse,
    skills: bot.skills,
    starters: bot.starters,
    presetId: bot.presetId,
    importedFrom: null,
    // The copy keeps how its owner set the bot up; left out, these would decode to the defaults
    // (and the copy could use all my apps).
    permission: bot.permission,
    voice: bot.voice,
    appIds: bot.appIds,
    serverId: bot.serverId,
  };
}

/** The server's refusal of a bot past the limit; RPC errors carry only its message. */
export function isBotLimitError(cause: unknown): boolean {
  const message = (cause as { readonly message?: unknown } | null)?.message;
  return typeof message === "string" && message.includes(`up to ${BOT_LIMITS.bots} bots`);
}

/** The mode a bot's new chats start in: "ask" asks before acting, "auto" acts on its own. */
export function botPermissionToRuntimeMode(permission: BotPermission): RuntimeMode {
  return permission === "ask" ? "approval-required" : "full-access";
}
