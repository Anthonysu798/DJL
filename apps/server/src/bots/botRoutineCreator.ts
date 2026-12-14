// FILE: botRoutineCreator.ts
// Purpose: Lets a bot turn a job it has learned into a routine (`djl_create_routine` in the Work
//          tools): on a schedule, when a file lands in a folder, or when something happens on
//          GitHub. The routine starts switched off; the owner turns it on from the card it adds
//          to the chat, so a bot can never set itself running unattended.
// Layer: Server bots helper
// Exports: parseBotRoutineRequest, registerBotRoutineCreator, createBotRoutine.
//
// Registered by the bot service when it starts, as approvals are (botApprovalRequester.ts): the
// Work MCP server is built inside the provider runtime and cannot ask for the service.

import {
  AUTOMATION_GITHUB_EVENTS,
  type AutomationGithubEvent,
  BOT_ROUTINE_INSTRUCTION_MAX,
  type BotRoutineWhen,
  type ThreadId,
} from "@djl/contracts";

export interface BotRoutineRequest {
  readonly instruction: string;
  readonly when: BotRoutineWhen;
  readonly name: string | null;
}

export interface BotRoutineReceipt {
  readonly automationId: string;
  readonly name: string;
}

export type BotRoutineCreator = (
  threadId: ThreadId,
  request: BotRoutineRequest,
) => Promise<BotRoutineReceipt>;

let creator: BotRoutineCreator | null = null;

export function registerBotRoutineCreator(next: BotRoutineCreator): () => void {
  creator = next;
  return () => {
    if (creator === next) creator = null;
  };
}

const NAME_MAX = 60;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const REPO = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function timeOf(input: Record<string, unknown>): string {
  const time = str(input.time);
  if (!TIME.test(time)) throw new Error('"time" must be 24-hour "HH:MM", for example "09:00".');
  return time;
}

/** Reads `when` from the tool's flat arguments into the routine's "when". */
function parseWhen(raw: unknown, now: Date): BotRoutineWhen {
  const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  switch (input.kind) {
    case "daily":
      return { kind: "daily", time: timeOf(input) };
    case "weekdays":
      return { kind: "weekdays", time: timeOf(input) };
    case "weekly": {
      const day = input.day;
      if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) {
        throw new Error('"day" must be 0 (Sunday) to 6 (Saturday).');
      }
      return { kind: "weekly", day, time: timeOf(input) };
    }
    case "every": {
      const hours = input.hours;
      if (typeof hours !== "number" || !Number.isInteger(hours) || hours < 1 || hours > 168) {
        throw new Error('"hours" must be a whole number from 1 to 168.');
      }
      return { kind: "every", hours };
    }
    case "once": {
      const at = Date.parse(str(input.at));
      if (!Number.isFinite(at) || at <= now.getTime()) {
        throw new Error('"at" must be a future date and time, for example "2026-12-20T09:00:00Z".');
      }
      return { kind: "once", at: new Date(at).toISOString() };
    }
    case "new-file": {
      const folder = str(input.folder);
      if (!folder.startsWith("/") && !folder.startsWith("~")) {
        throw new Error('"folder" must be a full folder path, for example "~/Downloads".');
      }
      return { kind: "event", event: { source: "folder", path: folder } };
    }
    case "github": {
      const repo = str(input.repo);
      if (!REPO.test(repo))
        throw new Error('"repo" must be "owner/name", for example "acme/site".');
      const on = input.on;
      if (!(AUTOMATION_GITHUB_EVENTS as readonly unknown[]).includes(on)) {
        throw new Error(`"on" must be one of ${AUTOMATION_GITHUB_EVENTS.join(", ")}.`);
      }
      return { kind: "event", event: { source: "github", repo, on: on as AutomationGithubEvent } };
    }
    default:
      throw new Error(
        '"when.kind" must be daily, weekdays, weekly, every, once, new-file or github.',
      );
  }
}

/**
 * Reads the tool's arguments. An instruction over the limit is an error, since cutting it would
 * change the job; a long name is cut to fit.
 */
export function parseBotRoutineRequest(raw: unknown, now = new Date()): BotRoutineRequest {
  const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const instruction = str(input.instruction);
  if (!instruction) {
    throw new Error('"instruction" is required: the whole job, written so it can run on its own.');
  }
  if (instruction.length > BOT_ROUTINE_INSTRUCTION_MAX) {
    throw new Error(`"instruction" is over ${BOT_ROUTINE_INSTRUCTION_MAX} characters; shorten it.`);
  }
  const name = str(input.name).replace(/\s+/g, " ").slice(0, NAME_MAX);
  return { instruction, when: parseWhen(input.when, now), name: name || null };
}

/** Checks the tool's arguments, then saves the routine, switched off, for the chat's bot. */
export async function createBotRoutine(threadId: ThreadId, raw: unknown) {
  const request = parseBotRoutineRequest(raw);
  if (!creator) throw new Error("Making routines is unavailable in this runtime.");
  const receipt = await creator(threadId, request);
  return {
    created: true,
    switchedOn: false,
    id: receipt.automationId,
    name: receipt.name,
    next: "The routine is saved but switched off. Your owner turns it on from the card in this chat. Tell them in one short line what it will do and when.",
  };
}
