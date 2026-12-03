// FILE: botAutoRead.ts
// Purpose: Which reply a bot chat auto-reads (spec D17): the final answer of a turn that finishes
//          while the chat is open. Never history, never partial text, never twice.
// Layer: Web bots logic

export interface AutoReadTracker {
  /** Turns seen still running while the chat was open. Only these can be read. */
  readonly liveTurnIds: Set<string>;
  /** Turns already read (or passed over while auto-read was off). */
  readonly doneTurnIds: Set<string>;
}

export interface AutoReadInput {
  readonly latestTurn: {
    readonly turnId: string;
    readonly state: "running" | "interrupted" | "completed" | "error";
    readonly completedAt: string | null;
    readonly assistantMessageId: string | null;
  } | null;
  /** The chat's own "this turn is over" (provider settled and no live tail). */
  readonly settled: boolean;
  readonly messages: ReadonlyArray<{
    readonly id: string;
    readonly role: "user" | "assistant" | "system";
    readonly text: string;
    readonly turnId?: string | null | undefined;
    readonly streaming: boolean;
  }>;
}

export function createAutoReadTracker(): AutoReadTracker {
  return { liveTurnIds: new Set(), doneTurnIds: new Set() };
}

/** The reply to read now, if any. Updates the tracker; call it on every change. */
export function nextAutoRead(
  tracker: AutoReadTracker,
  { latestTurn, settled, messages }: AutoReadInput,
): { messageId: string; text: string } | null {
  if (!latestTurn) return null;
  const { turnId } = latestTurn;
  if (latestTurn.completedAt === null) {
    tracker.liveTurnIds.add(turnId);
    return null;
  }
  if (!settled || !tracker.liveTurnIds.has(turnId) || tracker.doneTurnIds.has(turnId)) return null;
  if (latestTurn.state === "interrupted" || latestTurn.state === "error") {
    tracker.doneTurnIds.add(turnId);
    return null;
  }
  // "running" with a completedAt: the answer landed after the turn ended and is still
  // streaming in. Wait for it.
  if (latestTurn.state !== "completed") return null;
  const finished = messages.filter(
    (message) =>
      message.role === "assistant" &&
      message.turnId === turnId &&
      !message.streaming &&
      message.text.trim() !== "",
  );
  const final =
    finished.find((message) => message.id === latestTurn.assistantMessageId) ?? finished.at(-1);
  // The final message can land just after the turn settles; try again on the next change.
  if (!final) return null;
  tracker.doneTurnIds.add(turnId);
  return { messageId: final.id, text: final.text };
}
