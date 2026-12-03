// FILE: routineLink.ts
// Purpose: The full address of a routine's link (spec D14), on the server this app talks to.
// Layer: Web utility

import { resolveWsHttpUrl } from "~/lib/wsHttpUrl";

/**
 * `path` is the server path `automation.webhook.enable` returns. Only the server's origin is
 * kept: `resolveWsHttpUrl` adds the desktop's startup token, which must never be in a link that
 * is meant to be shared.
 */
export function routineLinkUrl(path: string): string {
  const origin = new URL(resolveWsHttpUrl("/")).origin;
  return new URL(path, origin).toString();
}

/** The query that knows whether a routine has a link; shared by its row and its link dialog. */
export const routineLinkStatusKey = (id: string) => ["automation", "webhook-status", id] as const;
