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
  BotCreateFromPresetInput,
  BotCreateFromPresetResult,
  BotCreateInput,
  BotDeleteResult,
  BotExportResult,
  BotHome,
  BotImportPreviewResult,
  BotImportSource,
  BotListResult,
  BotMemoryHistoryResult,
  BotOutputsResult,
  BotPresetsListResult,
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
import type { BotHandoffReceipt, BotHandoffRequest } from "../botHandoff";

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
  /**
   * A bot's chat passes a task to another bot (`djl_hand_off`): posted into that bot's latest
   * home chat (a new one when it has none) as from this bot, and that bot's turn starts.
   */
  readonly handOff: (threadId: ThreadId, request: BotHandoffRequest) => Op<BotHandoffReceipt>;
  /** The owner's business profile, shared by every bot. */
  readonly getProfile: () => Op<BusinessProfile>;
  /**
   * Saves the profile without its empty fields and rewrites every bot's instructions with it, so
   * each bot sees it from its next turn. Only the app's own calls reach this.
   */
  readonly setProfile: (profile: BusinessProfile) => Op<BusinessProfile>;
  /** The bundled templates, for apps that can't read the shared code (the phone's gateway). */
  readonly listPresets: () => Op<BotPresetsListResult>;
  /**
   * Makes a bot from a template, then sets up the routines the person kept in its new chat, as
   * the desktop's New bot dialog does. Only the app's own calls reach this.
   */
  readonly createFromPreset: (input: BotCreateFromPresetInput) => Op<BotCreateFromPresetResult>;
}

export class BotService extends ServiceMap.Service<BotService, BotServiceShape>()(
  "djl/bots/Services/BotService",
) {}
