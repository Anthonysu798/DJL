import type { Bot, BotId, ProjectId } from "@djl/contracts";
import { ServiceMap } from "effect";
import type { Effect, Option } from "effect";

import type { BotRepositoryError } from "../Errors.ts";

export interface BotRepositoryShape {
  readonly list: () => Effect.Effect<ReadonlyArray<Bot>, BotRepositoryError>;
  readonly get: (botId: BotId) => Effect.Effect<Option.Option<Bot>, BotRepositoryError>;
  /** The bot whose hidden project this is; none for an ordinary project. */
  readonly getByProjectId: (
    projectId: ProjectId,
  ) => Effect.Effect<Option.Option<Bot>, BotRepositoryError>;
  readonly upsert: (bot: Bot) => Effect.Effect<void, BotRepositoryError>;
  /** Deletes the bot; group members that were this bot stay as plain provider members. */
  readonly remove: (botId: BotId) => Effect.Effect<void, BotRepositoryError>;
}

export class BotRepository extends ServiceMap.Service<BotRepository, BotRepositoryShape>()(
  "djl/persistence/Services/BotRepository",
) {}
