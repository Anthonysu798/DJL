// FILE: BotSessionPolicy.ts
// Purpose: Which plugin apps a native chat may use when it runs in a DJL Bot's home. A bot can
//          allow every app (null) or only the plugin ids it lists.
// Layer: Server bots service tag

import { ServiceMap } from "effect";
import type { Effect } from "effect";

import type { PluginGatewaySession } from "../../plugins/PluginGateway";

export interface BotSessionPolicyShape {
  /**
   * The plugin ids allowed for a chat whose working folder is `cwd`. Null means no filter: the
   * folder is not a bot home, or the bot allows all apps. Never fails: a bot whose settings cannot
   * be read gets no apps.
   */
  readonly appIdsForCwd: (cwd: string | undefined) => Effect.Effect<ReadonlyArray<string> | null>;
}

export class BotSessionPolicy extends ServiceMap.Service<BotSessionPolicy, BotSessionPolicyShape>()(
  "djl/bots/Services/BotSessionPolicy",
) {}

/** Keeps the servers whose plugin is allowed; ids that match no server are ignored. */
export const filterPluginSession = (
  session: PluginGatewaySession,
  allowed: ReadonlyArray<string> | null,
): PluginGatewaySession => {
  if (allowed === null) return session;
  const ids = new Set(allowed);
  return {
    ...session,
    servers: session.servers.filter(
      (server) => server.pluginId !== undefined && ids.has(server.pluginId),
    ),
  };
};
