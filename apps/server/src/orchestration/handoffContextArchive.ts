import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { OrchestrationThread } from "@djl/contracts";
import { resolveAttachmentPathById } from "../attachmentStore";

type PriorHandoffArchive = {
  format: "djl-agent-context-v1";
  notes?: string;
  notesHistory?: string[];
  handoffHistory?: unknown[];
  memoryContext?: unknown[];
  attachmentFiles?: unknown[];
  activities?: unknown[];
  proposedPlans?: unknown[];
  checkpoints?: unknown[];
};
const PRIOR_ARCHIVE_ARRAY_FIELDS = [
  "notesHistory",
  "handoffHistory",
  "memoryContext",
  "attachmentFiles",
  "activities",
  "proposedPlans",
  "checkpoints",
] as const satisfies ReadonlyArray<keyof PriorHandoffArchive>;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// One file per legacy handoff destination; one per in-place switch (`<thread>.<switch>.json`).
function archivePath(stateDir: string, threadId: string, switchKey?: string): string {
  const name =
    switchKey === undefined
      ? sha256(threadId)
      : `${sha256(threadId)}.${sha256(switchKey).slice(0, 16)}`;
  return join(stateDir, "handoff-context", `${name}.json`);
}

/** Messages before the switch's first message; every earlier provider's turns included. */
function messagesBeforeSwitch(
  thread: OrchestrationThread,
  currentMessageId: string | undefined,
): OrchestrationThread["messages"] {
  const currentIndex = thread.messages.findIndex((message) => message.id === currentMessageId);
  return thread.messages
    .slice(0, currentIndex < 0 ? thread.messages.length : currentIndex)
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") && message.streaming === false,
    );
}

function mergeUnique(items: readonly unknown[]): unknown[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = JSON.stringify(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function readPriorArchive(
  stateDir: string,
  threadId: string,
  switchKey?: string,
): Promise<PriorHandoffArchive> {
  const parsed: unknown = JSON.parse(
    await readFile(archivePath(stateDir, threadId, switchKey), "utf8"),
  );
  const record =
    typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
  if (
    record === null ||
    record.format !== "djl-agent-context-v1" ||
    (record.notes !== undefined && typeof record.notes !== "string") ||
    PRIOR_ARCHIVE_ARRAY_FIELDS.some(
      (field) => record[field] !== undefined && !Array.isArray(record[field]),
    )
  ) {
    throw new Error(`Invalid prior handoff context archive for thread '${threadId}'.`);
  }
  return record as PriorHandoffArchive;
}

const isMissingFileError = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === "ENOENT";

/** The archive an earlier handoff of `thread` left behind, if any. */
async function readEarlierArchive(
  stateDir: string,
  thread: OrchestrationThread,
): Promise<Partial<PriorHandoffArchive>> {
  const handoff = thread.handoff;
  if (!handoff) return {};
  if (handoff.mode === "in-place") {
    // An in-place switch writes its archive on its first turn; a chat handed off before that
    // turn ran has nothing to merge yet.
    return readPriorArchive(stateDir, thread.id, handoff.switchId ?? handoff.importedAt).catch(
      (error: unknown) => (isMissingFileError(error) ? {} : Promise.reject(error)),
    );
  }
  return readPriorArchive(stateDir, thread.id);
}

/** A lossless, local reference for context that cannot fit in a provider prompt. */
export async function writeHandoffContextArchive(input: {
  stateDir: string;
  attachmentsDir?: string;
  thread: OrchestrationThread;
  sourceThread: OrchestrationThread | undefined;
  /** "in-place": the thread itself switched provider; archive its own earlier messages. */
  mode?: "new-thread" | "in-place";
  switchKey?: string;
  currentMessageId?: string;
}): Promise<string> {
  const inPlace = input.mode === "in-place";
  const directory = join(input.stateDir, "handoff-context");
  const path = archivePath(input.stateDir, input.thread.id, inPlace ? input.switchKey : undefined);
  // Retries keep the original snapshot even if the source was changed or deleted.
  if (existsSync(path)) return path;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const source = inPlace ? input.thread : (input.sourceThread ?? input.thread);
  const prior: Partial<PriorHandoffArchive> = inPlace
    ? // A chat that was itself a handoff destination keeps that archive's history.
      await readPriorArchive(input.stateDir, input.thread.id).catch((error: unknown) =>
        isMissingFileError(error) ? {} : Promise.reject(error),
      )
    : await readEarlierArchive(input.stateDir, source);
  const messages = inPlace
    ? messagesBeforeSwitch(input.thread, input.currentMessageId)
    : input.thread.messages.filter((message) => message.source === "handoff-import");
  const attachmentIds = [
    ...new Set(
      messages.flatMap((message) =>
        (message.attachments ?? [])
          .filter((attachment) => attachment.type !== "assistant-selection")
          .map((attachment) => attachment.id),
      ),
    ),
  ];
  const sourceMemoryContext = (source.messages ?? []).flatMap((message) =>
    message.memoryContext ? [message.memoryContext] : [],
  );
  const attachmentFiles = attachmentIds.map((id) => ({
    id,
    path:
      input.attachmentsDir && existsSync(input.attachmentsDir)
        ? resolveAttachmentPathById({ attachmentsDir: input.attachmentsDir, attachmentId: id })
        : null,
  }));
  const notesHistory = mergeUnique(
    [...(prior.notesHistory ?? []), prior.notes, source.notes].filter(
      (note): note is string => typeof note === "string" && note.length > 0,
    ),
  );
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(
      temporaryPath,
      JSON.stringify(
        {
          format: "djl-agent-context-v1",
          title: source.title,
          sourceThreadId: source.id,
          previousHandoff: source.handoff,
          handoffHistory: mergeUnique([
            ...(prior.handoffHistory ?? []),
            ...(source.handoff ? [source.handoff] : []),
          ]),
          projectId: source.projectId,
          branch: source.branch,
          worktreePath: source.worktreePath,
          notes: source.notes ?? prior.notes ?? "",
          notesHistory,
          messages,
          memoryContext: mergeUnique([...(prior.memoryContext ?? []), ...sourceMemoryContext]),
          attachmentFiles: mergeUnique([...(prior.attachmentFiles ?? []), ...attachmentFiles]),
          activities: mergeUnique([...(prior.activities ?? []), ...(source.activities ?? [])]),
          proposedPlans: mergeUnique([
            ...(prior.proposedPlans ?? []),
            ...(source.proposedPlans ?? []),
          ]),
          latestTurn: source.latestTurn,
          workTask: source.workTask ?? null,
          checkpoints: mergeUnique([...(prior.checkpoints ?? []), ...(source.checkpoints ?? [])]),
        },
        null,
        2,
      ),
      { mode: 0o600, flag: "wx" },
    );
    await rename(temporaryPath, path);
  } finally {
    await rm(temporaryPath, { force: true });
  }
  return path;
}

/** Removes the thread's legacy handoff archive and every in-place switch archive. */
export async function removeHandoffContextArchive(input: {
  stateDir: string;
  threadId: string;
}): Promise<void> {
  const directory = join(input.stateDir, "handoff-context");
  const prefix = sha256(input.threadId);
  const names = await readdir(directory).catch((error: unknown) =>
    isMissingFileError(error) ? [] : Promise.reject(error),
  );
  await Promise.all(
    names
      .filter((name) => name === `${prefix}.json` || name.startsWith(`${prefix}.`))
      .map((name) => rm(join(directory, name), { force: true })),
  );
}
