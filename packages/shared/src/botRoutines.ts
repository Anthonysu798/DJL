// FILE: botRoutines.ts
// Purpose: Pure helpers for bot routines (spec D13, D15): the "when" a person picks, the
//          automation schedule it becomes, the heartbeat automation a routine is, the nightly
//          memory tidy-up, and the 20-routine limit. Shared so the server sets up a template's
//          routines exactly as the desktop does.
// Layer: Shared bots logic

import {
  type AutomationCreateInput,
  type AutomationDefinition,
  type AutomationSchedule,
  type Bot,
  BOT_LIMITS,
  type BotPermission,
  type BotRoutineWhen,
  type RuntimeMode,
  type ThreadId,
} from "@djl/contracts";

/** The mode a bot's new chats start in: "ask" asks before acting, "auto" acts on its own. */
export function botPermissionToRuntimeMode(permission: BotPermission): RuntimeMode {
  return permission === "ask" ? "approval-required" : "full-access";
}

/** What the "When" picker holds. `time` is "HH:MM"; `day` is 0 (Sunday) to 6; `at` is ISO. */
export type RoutineWhen = BotRoutineWhen;

const ROUTINE_NAME_MAX = 60;

/** The tidy-up's stored name (spec D15). The pane shows it in the person's language. */
export const TIDY_MEMORY_NAME = "Tidy memory";

/** The first line of the tidy-up's prompt: how the switch finds its routine again. */
export const TIDY_MEMORY_MARKER = "[djl:tidy-memory]";

/** The fixed tidy-up prompt (spec D15), led by the marker so later edits keep it findable. */
export const TIDY_MEMORY_PROMPT = [
  TIDY_MEMORY_MARKER,
  "Tidy your memory file, MEMORY.md.",
  "Merge lines that say the same thing into one, and drop duplicates.",
  "Drop lines that are stale: out of date, replaced by a newer line, or no longer true.",
  "Keep every dated fact, with its date.",
  "Never add new facts, and change no other file.",
  "When you are done, reply with one short line saying what you changed.",
].join("\n");

// The prompt as the first build shipped it (no marker), still recognized.
const LEGACY_TIDY_MEMORY_PROMPT = TIDY_MEMORY_PROMPT.slice(TIDY_MEMORY_MARKER.length + 1);

/**
 * `fullAccessConfirmed`: the person saw the full-access warning and went ahead. Only then does
 * a routine of a bot that acts on its own carry the acknowledgement the server requires.
 */
export interface BotRoutineConsent {
  readonly fullAccessConfirmed: boolean;
}

export function routineSchedule(when: RoutineWhen, timezone: string): AutomationSchedule {
  switch (when.kind) {
    case "daily":
      return { type: "daily", timeOfDay: when.time, timezone };
    case "weekdays":
      return { type: "weekdays", timeOfDay: when.time, timezone };
    case "weekly":
      return { type: "weekly", dayOfWeek: when.day, timeOfDay: when.time, timezone };
    case "every":
      return { type: "interval", everySeconds: when.hours * 3600 };
    case "once":
      return { type: "once", runAt: when.at };
    case "event":
      return { type: "event", event: when.event };
  }
}

/**
 * The routine's name: its instruction on one line, up to 60 characters. A longer one is cut at
 * the last word that fits, or at 59 characters when there's no space to cut at, and ends in "…".
 */
export function routineName(instruction: string): string {
  const line = instruction.replace(/\s+/g, " ").trim();
  if (line.length <= ROUTINE_NAME_MAX) return line;
  const cut = line.slice(0, ROUTINE_NAME_MAX - 1);
  const space = cut.lastIndexOf(" ");
  // A space too early would leave a stub of a name; cut mid-word instead.
  const head = space >= ROUTINE_NAME_MAX / 2 ? cut.slice(0, space) : cut;
  return `${head.replace(/[\s,.;:]+$/, "")}…`;
}

function botAutomationInput(
  bot: Bot,
  threadId: ThreadId,
  name: string,
  prompt: string,
  schedule: AutomationSchedule,
  consent: BotRoutineConsent,
): AutomationCreateInput {
  const runtimeMode = botPermissionToRuntimeMode(bot.permission);
  return {
    projectId: bot.projectId,
    sourceThreadId: null,
    name,
    prompt,
    schedule,
    enabled: true,
    modelSelection: bot.modelSelection,
    runtimeMode,
    interactionMode: "default",
    // A heartbeat continues its target chat where that chat already works (the bot's home);
    // the worktree mode is not used for it, and "auto" needs no local-checkout acknowledgement.
    worktreeMode: "auto",
    mode: "heartbeat",
    targetThreadId: threadId,
    maxIterations: null,
    // A routine that fails once keeps its schedule; the failure shows in the chat.
    stopOnError: false,
    completionPolicy: { type: "none" },
    acknowledgedRisks:
      runtimeMode === "full-access" && consent.fullAccessConfirmed ? ["full-access"] : [],
  };
}

/** A routine is a heartbeat automation in the bot's project that posts into its chat (D13). */
export function buildBotRoutineInput(
  bot: Bot,
  threadId: ThreadId,
  instruction: string,
  when: RoutineWhen,
  timezone: string,
  consent: BotRoutineConsent = { fullAccessConfirmed: false },
  /** A name of its own (a template routine's); otherwise the instruction's start. */
  name?: string,
): AutomationCreateInput {
  return botAutomationInput(
    bot,
    threadId,
    routineName(name ?? instruction),
    instruction.trim(),
    routineSchedule(when, timezone),
    consent,
  );
}

/** The nightly memory tidy-up (D15): daily at 03:00 with the fixed prompt. */
export function tidyRoutineInput(
  bot: Bot,
  threadId: ThreadId,
  timezone: string,
  consent: BotRoutineConsent = { fullAccessConfirmed: false },
): AutomationCreateInput {
  return botAutomationInput(
    bot,
    threadId,
    TIDY_MEMORY_NAME,
    TIDY_MEMORY_PROMPT,
    routineSchedule({ kind: "daily", time: "03:00" }, timezone),
    consent,
  );
}

/** The bot's routines: every automation in its project. */
export function botRoutinesOf(
  definitions: readonly AutomationDefinition[],
  bot: Pick<Bot, "projectId">,
): AutomationDefinition[] {
  return definitions.filter((definition) => definition.projectId === bot.projectId);
}

export function isTidyRoutine(definition: Pick<AutomationDefinition, "prompt">): boolean {
  return (
    definition.prompt.startsWith(TIDY_MEMORY_MARKER) ||
    definition.prompt === LEGACY_TIDY_MEMORY_PROMPT
  );
}

export function findTidyRoutine(
  definitions: readonly AutomationDefinition[],
  bot: Pick<Bot, "projectId">,
): AutomationDefinition | null {
  return botRoutinesOf(definitions, bot).find(isTidyRoutine) ?? null;
}

/** True when the bot already has as many routines as it may (20). */
export function isAtRoutineLimit(count: number): boolean {
  return count >= BOT_LIMITS.routines;
}

/** The IANA time zone routines run in: this computer's. */
export function localTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}
