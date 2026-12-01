// FILE: BotService.ts
// Purpose: DJL Bots: saved agents with a home folder (soul, memory, generated instructions) and
//          a hidden "bot" project whose threads are the bot's chats.
// Layer: Server bots service tag

import type {
  Bot,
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
} from "@djl/contracts";
import { Data, ServiceMap } from "effect";
import type { Effect } from "effect";

export class BotServiceError extends Data.TaggedError("BotServiceError")<{
  readonly reason: "not-found" | "io" | "dispatch" | "limit" | "unreachable";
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
}

export class BotService extends ServiceMap.Service<BotService, BotServiceShape>()(
  "djl/bots/Services/BotService",
) {}
