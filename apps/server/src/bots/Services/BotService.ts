// FILE: BotService.ts
// Purpose: DJL Bots: saved agents with a home folder (soul, memory, generated instructions) and
//          a hidden "bot" project whose threads are the bot's chats.
// Layer: Server bots service tag

import type {
  Bot,
  BotApproval,
  BotApprovalResolveInput,
  BotApprovalsListResult,
  BotCatalog,
  BotCreateInput,
  BotDeleteResult,
  BotExportResult,
  BotHome,
  BotImportPreviewResult,
  BotImportSource,
  BotListResult,
  BotMemoryHistoryResult,
  BotOutputsResult,
  BotRef,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BotWriteMemoryInput,
  BusinessProfile,
  ThreadId,
} from "@djl/contracts";
import { Data, ServiceMap } from "effect";
import type { Effect } from "effect";

import type { BotApprovalRequest } from "../botApprovalRequester";

export class BotServiceError extends Data.TaggedError("BotServiceError")<{
  readonly reason: "not-found" | "io" | "dispatch" | "limit" | "unreachable" | "invalid";
  readonly message: string;
  readonly cause?: unknown;
}> {}

type Op<A> = Effect.Effect<A, BotServiceError>;

export interface BotServiceShape {
  readonly list: () => Op<BotListResult>;
  readonly create: (input: BotCreateInput) => Op<Bot>;
  readonly update: (input: BotUpdateInput) => Op<Bot>;
  readonly delete: (input: BotRef) => Op<BotDeleteResult>;
  readonly readHome: (input: BotRef) => Op<BotHome>;
  readonly writeMemory: (input: BotWriteMemoryInput) => Op<BotHome>;
  readonly memoryHistory: (input: BotRef) => Op<BotMemoryHistoryResult>;
  readonly restoreMemory: (input: BotRestoreMemoryInput) => Op<BotHome>;
  readonly listOutputs: (input: BotRef) => Op<BotOutputsResult>;
  readonly exportBot: (input: BotRef) => Op<BotExportResult>;
  readonly previewImport: (input: BotImportSource) => Op<BotImportPreviewResult>;
  /** The online gallery; fails with "unreachable" when it is offline, missing or malformed. */
  readonly fetchCatalog: () => Op<BotCatalog>;
  /** A bot's chat asks its owner to approve a draft (`djl_request_approval`). */
  readonly requestApproval: (threadId: ThreadId, request: BotApprovalRequest) => Op<BotApproval>;
  readonly listApprovals: () => Op<BotApprovalsListResult>;
  /**
   * The person approves or skips a pending draft; the answer is posted into the bot's chat.
   * Only the app's own calls reach this: no Work tool resolves an approval.
   */
  readonly resolveApproval: (input: BotApprovalResolveInput) => Op<BotApproval>;
  /** The owner's business profile, shared by every bot. */
  readonly getProfile: () => Op<BusinessProfile>;
  /**
   * Saves the profile without its empty fields and rewrites every bot's instructions with it, so
   * each bot sees it from its next turn. Only the app's own calls reach this.
   */
  readonly setProfile: (profile: BusinessProfile) => Op<BusinessProfile>;
}

export class BotService extends ServiceMap.Service<BotService, BotServiceShape>()(
  "djl/bots/Services/BotService",
) {}
