// FILE: botHandoff.ts
// Purpose: Lets a bot's chat pass a task to another of its owner's bots (`djl_hand_off` in the
//          Work tools). The other bot gets it in its own chat and works on it there.
// Layer: Server bots helper
// Exports: parseBotHandoffRequest, registerBotHandoff, handOffToBot.
//
// Registered by the bot service when it starts, as approvals are (botApprovalRequester.ts): the
// Work MCP server is built inside the provider runtime and cannot ask for the service.

import { BOT_HANDOFF_TASK_MAX, type ThreadId } from "@djl/contracts";

export interface BotHandoffRequest {
  /** The other bot's id or name. */
  readonly bot: string;
  readonly task: string;
}

export interface BotHandoffReceipt {
  readonly botId: string;
  readonly botName: string;
  /** The receiving bot's chat the task was posted into. */
  readonly threadId: string;
}

export type BotHandoffHandler = (
  threadId: ThreadId,
  request: BotHandoffRequest,
) => Promise<BotHandoffReceipt>;

let handler: BotHandoffHandler | null = null;

export function registerBotHandoff(next: BotHandoffHandler): () => void {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

/** Reads the tool's arguments. A task over the limit is an error: cutting it would lose work. */
export function parseBotHandoffRequest(raw: unknown): BotHandoffRequest {
  const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const bot = typeof input.bot === "string" ? input.bot.replace(/\s+/g, " ").trim() : "";
  if (!bot) throw new Error('"bot" is required: the other bot\'s name.');
  const task = typeof input.task === "string" ? input.task.trim() : "";
  if (!task) throw new Error('"task" is required: what the other bot should do, in full.');
  if (task.length > BOT_HANDOFF_TASK_MAX) {
    throw new Error(`"task" is over ${BOT_HANDOFF_TASK_MAX} characters; shorten it.`);
  }
  return { bot, task };
}

/** Checks the tool's arguments, then posts the task into the other bot's chat. */
export async function handOffToBot(threadId: ThreadId, raw: unknown) {
  const request = parseBotHandoffRequest(raw);
  if (!handler) throw new Error("Handing off to another bot is unavailable in this runtime.");
  const receipt = await handler(threadId, request);
  return {
    handedOff: true,
    bot: { id: receipt.botId, name: receipt.botName },
    threadId: receipt.threadId,
    next: `${receipt.botName} works on it in its own chat and asks your owner before anything goes out. Tell your owner in one short line that you handed it over; don't do the task yourself too.`,
  };
}
