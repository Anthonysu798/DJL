import type {
  Bot,
  BotApproval,
  BotApprovalId,
  BotApprovalStatus,
  BotId,
  BusinessProfile,
  ProjectId,
} from "@djl/contracts";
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
  /**
   * Deletes the bot and its approvals; group members that were this bot stay as plain provider
   * members.
   */
  readonly remove: (botId: BotId) => Effect.Effect<void, BotRepositoryError>;
  readonly insertApproval: (approval: BotApproval) => Effect.Effect<void, BotRepositoryError>;
  /** Every pending approval, oldest first, then the 20 most recently resolved. */
  readonly listApprovals: () => Effect.Effect<ReadonlyArray<BotApproval>, BotRepositoryError>;
  readonly getApproval: (
    id: BotApprovalId,
  ) => Effect.Effect<Option.Option<BotApproval>, BotRepositoryError>;
  /** Resolves a pending approval; false when it was not pending, so nothing changed. */
  readonly resolveApproval: (input: {
    readonly id: BotApprovalId;
    readonly status: Exclude<BotApprovalStatus, "pending">;
    readonly finalBody: string | null;
    readonly resolvedAt: string;
  }) => Effect.Effect<boolean, BotRepositoryError>;
  /** The owner's business profile; empty until saved, or when the saved one no longer reads. */
  readonly getProfile: () => Effect.Effect<BusinessProfile, BotRepositoryError>;
  readonly saveProfile: (profile: BusinessProfile) => Effect.Effect<void, BotRepositoryError>;
}

export class BotRepository extends ServiceMap.Service<BotRepository, BotRepositoryShape>()(
  "djl/persistence/Services/BotRepository",
) {}
