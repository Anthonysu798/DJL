// FILE: BotSessionPolicy.ts
// Purpose: Which plugin apps a chat may use when it belongs to a DJL Bot. A bot can allow every
//          app (null) or only the plugin ids it lists. PluginsService applies it to every
//          session it registers, so each harness gets the same answer.
// Layer: Server bots service tag

import type { BotId, ThreadId } from "@djl/contracts";
import { ServiceMap } from "effect";
import type { Effect } from "effect";

/** What a harness knows about the chat it is starting. */
export interface BotSessionIdentity {
  readonly threadId?: ThreadId | undefined;
  readonly cwd?: string | undefined;
  /**
   * The bot this session runs as, when the caller knows it: a group member that is a bot shares
   * the group's thread and folder, so neither names the bot. It decides over thread and folder.
   */
  readonly botId?: BotId | undefined;
}

export interface BotSessionPolicyShape {
  /**
   * The plugin ids allowed for a chat. A named bot uses its own list. Otherwise a thread in a
   * bot's project uses that bot's list, whatever its folder; otherwise a folder inside a bot's
   * home does. Null means no filter: the
   * chat is not a bot's, or the bot allows all apps. Never fails: when the bot cannot be read the
   * chat gets no apps.
   */
  readonly appIdsForSession: (
    session: BotSessionIdentity,
  ) => Effect.Effect<ReadonlyArray<string> | null>;
}

export class BotSessionPolicy extends ServiceMap.Service<BotSessionPolicy, BotSessionPolicyShape>()(
  "djl/bots/Services/BotSessionPolicy",
) {}
