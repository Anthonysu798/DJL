// FILE: botHandoff.ts
// Purpose: Reads a task another bot handed to this bot's chat (`djl_hand_off`): the sending bot
//          and the task. Only the server can post one (dispatch origin "agent"), so a message the
//          person typed never reads as a handoff, whatever its text.
// Layer: Web bots logic

import {
  type BotId,
  type MessageDispatchOrigin,
  parseBotHandoffMessageId,
  splitBotHandoffText,
} from "@djl/contracts";

export interface BotHandoffMessage {
  readonly fromBotId: BotId;
  /** The sender's name when it handed the task over; the bot may be renamed since. */
  readonly fromBotName: string;
  readonly task: string;
}

export function readBotHandoffMessage(message: {
  readonly id: string;
  readonly text: string;
  readonly dispatchOrigin?: MessageDispatchOrigin | undefined;
}): BotHandoffMessage | null {
  if (message.dispatchOrigin !== "agent") return null;
  const id = parseBotHandoffMessageId(message.id);
  const text = id ? splitBotHandoffText(message.text) : null;
  if (!id || !text) return null;
  return { fromBotId: id.fromBotId as BotId, fromBotName: text.fromBotName, task: text.task };
}
