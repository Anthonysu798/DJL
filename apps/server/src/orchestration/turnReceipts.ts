// When the server received each message sent from a client. A message carries its sender's clock,
// which in remote web mode can run behind; a reply's timing must not start before this.
const receivedAt = new Map<string, number>();
const KEPT = 200;
// The network and a little clock difference; a gap beyond this is the sender's clock.
const ALLOWANCE_MS = 2_000;

export function noteTurnReceived(messageId: string, at = Date.now()): void {
  receivedAt.set(messageId, at);
  if (receivedAt.size > KEPT) receivedAt.delete(receivedAt.keys().next().value!);
}

/** When a message was sent: its own time, but no earlier than just before the server got it. */
export function turnSentAt(messageId: string, createdAt: string): string {
  const received = receivedAt.get(messageId);
  if (received === undefined || Date.parse(createdAt) >= received - ALLOWANCE_MS) return createdAt;
  return new Date(received - ALLOWANCE_MS).toISOString();
}
