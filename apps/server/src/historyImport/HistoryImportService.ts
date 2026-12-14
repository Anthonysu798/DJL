// FILE: HistoryImportService.ts
// Purpose: Brings chats made in other apps into DJL, under the project they ran in, so the person
//          can pick any of them up here. Scans Codex (desktop and CLI), Claude Code and the
//          Cursor CLI on start and every few minutes; a chat becomes a DJL thread with its
//          messages and the app's own session id, so the next message resumes that session (or,
//          where it can't, hands the new session the transcript). A chat that gains turns in its
//          own app later gets them too, until it is continued here.
// Layer: Server history import

import {
  type ChatAttachment,
  CommandId,
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  DEFAULT_RUNTIME_MODE,
  MessageId,
  type PastChatsSyncResult,
  ProjectId,
  PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
  ThreadId,
} from "@djl/contracts";
import { Cause, Duration, Effect, Layer, Schedule, Semaphore, ServiceMap } from "effect";
import { deriveAssociatedWorktreeMetadata } from "@djl/shared/threadWorkspace";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { randomUUID } from "node:crypto";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

import { createAttachmentId, resolveAttachmentPath } from "../attachmentStore";
import { ServerConfig } from "../config";
import { OrchestrationEngineService } from "../orchestration/Services/OrchestrationEngine";
import { ProviderSessionDirectory } from "../provider/Services/ProviderSessionDirectory";
import { ServerSettingsService } from "../serverSettings";
import { listClaudeChats } from "./claudeHistory";
import { listCodexChats } from "./codexHistory";
import { type ChatWorktree, findChatWorktree, findDeletedWorktree } from "./chatWorktree";
import { cursorUserDir, listCursorEditorChats } from "./cursorEditorHistory";
import { listCursorChats } from "./cursorHistory";
import { listDeepseekChats } from "./deepseekHistory";
import { listGeminiChats } from "./geminiHistory";
import { listCodebuddyChats, listKimiChats } from "./kimiCodebuddyHistory";
import { listOpencodeChats } from "./opencodeHistory";
import {
  type ExternalChat,
  type ExternalImage,
  type ExternalMessage,
  historyScanCache,
  mapLimit,
} from "./historyFiles";
import { type WatchedFolder, watchHistoryFolders } from "./historyWatcher";
import {
  type ImportProject,
  type ImportRecord,
  planChatImports,
  projectForFolder,
  proposeProjectFolders,
  recordKey,
} from "./planChatImports";

/** How often a scan runs, after the first one shortly after start. */
const SCAN_INTERVAL = Duration.minutes(10);
// Lets the app finish starting first; a scan of unchanged history takes milliseconds.
const FIRST_SCAN_DELAY = Duration.seconds(5);
const WORKTREE_LOOKUP_TTL_MS = 60_000;
/** New chats one project takes per scan; a long history fills in over a few scans. */
const PER_PROJECT_LIMIT = 40;
/** How far back each app is read, newest first. */
const CODEX_LIMIT = 300;
const CLAUDE_LIMIT = 200;
const CURSOR_LIMIT = 80;
const OTHER_LIMIT = 150;
/** Folders with chats newer than this can become projects. */
const NEW_PROJECT_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;
const NEW_PROJECTS_PER_SCAN = 10;

export interface HistoryImportServiceShape {
  /** Scans now. `force` runs it even when importing is off in settings (the person asked). */
  readonly sync: (options?: { readonly force?: boolean }) => Effect.Effect<PastChatsSyncResult>;
  /** Starts the background scans. */
  readonly start: () => Effect.Effect<void, never, import("effect").Scope.Scope>;
}

export class HistoryImportService extends ServiceMap.Service<
  HistoryImportService,
  HistoryImportServiceShape
>()("djl/historyImport/HistoryImportService") {}

interface ImportRow {
  readonly provider: string;
  readonly externalId: string;
  readonly threadId: string;
  readonly sourceUpdatedAt: string;
  readonly importedMessageCount: number;
}

// A chat keeps at most this many of its pasted images per message.
const MAX_IMAGES_PER_MESSAGE = 8;

/**
 * Saves a message's pasted images in DJL's attachments folder, as attachments of `threadId`.
 * An image too large to attach, or one that cannot be written, is left out.
 */
async function saveImageAttachments(
  attachmentsDir: string,
  threadId: string,
  images: readonly ExternalImage[],
): Promise<ChatAttachment[]> {
  const saved: ChatAttachment[] = [];
  for (const image of images.slice(0, MAX_IMAGES_PER_MESSAGE)) {
    if (image.data.byteLength > PROVIDER_SEND_TURN_MAX_IMAGE_BYTES) continue;
    const id = createAttachmentId(threadId);
    if (!id) continue;
    const attachment: ChatAttachment = {
      type: "image",
      id,
      name: image.name.slice(0, 255),
      mimeType: image.mimeType,
      sizeBytes: image.data.byteLength,
    };
    const filePath = resolveAttachmentPath({ attachmentsDir, attachment });
    if (!filePath) continue;
    try {
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, image.data);
      saved.push(attachment);
    } catch {
      // The message still comes over, without this image.
    }
  }
  return saved;
}

async function importedMessages(
  attachmentsDir: string,
  threadId: string,
  messages: readonly ExternalMessage[],
  offset: number,
) {
  const imported = [];
  for (const [index, message] of messages.entries()) {
    const attachments = message.images?.length
      ? await saveImageAttachments(attachmentsDir, threadId, message.images)
      : [];
    imported.push({
      messageId: MessageId.makeUnsafe(`history:${threadId}:${offset + index}`),
      role: message.role,
      text: message.text,
      ...(attachments.length > 0 ? { attachments } : {}),
      createdAt: message.createdAt,
      updatedAt: message.createdAt,
    });
  }
  return imported;
}

export const HistoryImportServiceLive = Layer.effect(
  HistoryImportService,
  Effect.gen(function* () {
    const engine = yield* OrchestrationEngineService;
    const directory = yield* ProviderSessionDirectory;
    const settingsService = yield* ServerSettingsService;
    const sql = yield* SqlClient.SqlClient;
    const { attachmentsDir, stateDir } = yield* ServerConfig;
    let latestOwnSessionIds = new Set<string>();
    const worktreeLookups = new Map<
      string,
      {
        readonly at: number;
        readonly rootsKey: string;
        readonly worktree: ChatWorktree | null;
        readonly deleted: { worktreePath: string; repoRoot: string } | null;
      }
    >();
    // One scan at a time: a scan started while another runs waits for it.
    const lock = yield* Semaphore.make(1);

    const loadRecords = sql<ImportRow>`
      SELECT
        provider,
        external_id AS "externalId",
        thread_id AS "threadId",
        source_updated_at AS "sourceUpdatedAt",
        imported_message_count AS "importedMessageCount"
      FROM external_chat_imports
    `.pipe(
      Effect.map(
        (rows) => new Map(rows.map((row) => [recordKey(row.provider, row.externalId), row])),
      ),
    );

    /** Where each app keeps its chats on this computer. */
    const historyRoots = (codexHome: string) => {
      const home = homedir();
      return {
        codexHome,
        claudeDir: process.env.CLAUDE_CONFIG_DIR?.trim() || path.join(home, ".claude"),
        cursorDir: path.join(home, ".cursor"),
        opencodeDataHome: process.env.XDG_DATA_HOME?.trim() || path.join(home, ".local", "share"),
        dshHome: process.env.DSH_HOME?.trim() || path.join(home, ".dsh"),
        geminiDir: path.join(home, ".gemini"),
        kimiHome: process.env.KIMI_CODE_HOME?.trim() || path.join(home, ".kimi-code"),
        codebuddyDir: path.join(home, ".codebuddy"),
      };
    };

    const findChats = (folders: readonly string[], codexHome: string) =>
      Effect.promise(async () => {
        const roots = historyRoots(codexHome);
        // One app's folder failing to read never stops the others.
        const settled = await Promise.allSettled([
          listCodexChats({ home: roots.codexHome, limit: CODEX_LIMIT }),
          // Every Claude Code folder, so a folder with chats can become a project.
          listClaudeChats({ configDir: roots.claudeDir, folders: null, limit: CLAUDE_LIMIT }),
          listCursorChats({ cursorDir: roots.cursorDir, folders, limit: CURSOR_LIMIT }),
          listCursorEditorChats({ userDir: cursorUserDir(), limit: CURSOR_LIMIT }),
          listOpencodeChats({ dataHome: roots.opencodeDataHome, limit: OTHER_LIMIT }),
          listDeepseekChats({ dshHome: roots.dshHome, limit: OTHER_LIMIT }),
          listGeminiChats({ geminiDir: roots.geminiDir, folders, limit: OTHER_LIMIT }),
          listKimiChats({ home: roots.kimiHome, limit: OTHER_LIMIT }),
          listCodebuddyChats({ codebuddyDir: roots.codebuddyDir, limit: OTHER_LIMIT }),
        ]);
        // A scan that saw every app lets the cache drop files that are gone.
        if (settled.every((result) => result.status === "fulfilled")) {
          historyScanCache.finishScan();
        }
        await historyScanCache.save().catch(() => undefined);
        return settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
      });

    /** Adds a project for a folder with recent chats; null when the folder is gone. */
    const createProject = (folder: string) =>
      Effect.gen(function* () {
        const info = yield* Effect.promise(() => stat(folder).catch(() => null));
        if (!info?.isDirectory()) return null;
        const projectId = ProjectId.makeUnsafe(randomUUID());
        yield* engine.dispatch({
          type: "project.create",
          commandId: CommandId.makeUnsafe(`history:project:${projectId}`),
          projectId,
          kind: "project",
          title: path.basename(folder) || folder,
          workspaceRoot: folder,
          createWorkspaceRootIfMissing: false,
          defaultModelSelection: null,
          isPinned: false,
          createdAt: new Date().toISOString(),
        });
        return { id: String(projectId), workspaceRoot: folder };
      });

    const createThread = (
      chat: ExternalChat,
      projectId: string,
      fallbackModel: string | undefined,
      worktree: ChatWorktree | null,
    ) =>
      Effect.gen(function* () {
        const messages = yield* Effect.promise(() => chat.readMessages());
        if (!messages.some((message) => message.role === "user")) return null;
        const threadId = ThreadId.makeUnsafe(`history-${randomUUID()}`);
        const createdAt = chat.createdAt;
        yield* engine.dispatch({
          type: "thread.create",
          commandId: CommandId.makeUnsafe(`history:${threadId}:create`),
          threadId,
          projectId: ProjectId.makeUnsafe(projectId),
          title: chat.title,
          // The model the chat ran on; else the one the person last used with this app here.
          modelSelection: {
            provider: chat.provider,
            model: chat.model ?? fallbackModel ?? DEFAULT_MODEL_BY_PROVIDER[chat.provider],
          },
          runtimeMode: DEFAULT_RUNTIME_MODE,
          interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
          // A chat that ran in a git worktree stays a worktree thread and keeps running there.
          ...(worktree
            ? {
                envMode: "worktree" as const,
                branch: worktree.branch,
                worktreePath: worktree.worktreePath,
                ...deriveAssociatedWorktreeMetadata({
                  branch: worktree.branch,
                  worktreePath: worktree.worktreePath,
                }),
              }
            : { envMode: "local" as const, branch: null, worktreePath: null }),
          createdAt,
        });
        yield* engine.dispatch({
          type: "thread.messages.import",
          commandId: CommandId.makeUnsafe(`history:${threadId}:messages`),
          threadId,
          messages: yield* Effect.promise(() =>
            importedMessages(attachmentsDir, threadId, messages, 0),
          ),
          createdAt: new Date().toISOString(),
        });
        // The next message resumes the app's own session; where that fails, DJL starts a new
        // one and hands it this transcript.
        yield* directory.upsert({
          threadId,
          provider: chat.provider,
          status: "stopped",
          // OpenCode's driver resumes by its own session id; the native drivers by theirs.
          resumeCursor:
            chat.provider === "opencode"
              ? { openCodeSessionId: chat.externalId }
              : { nativeSessionId: chat.externalId },
          runtimeMode: DEFAULT_RUNTIME_MODE,
        });
        const now = new Date().toISOString();
        yield* sql`
          INSERT INTO external_chat_imports (
            provider, external_id, thread_id, project_id, source,
            source_updated_at, imported_message_count, imported_at
          ) VALUES (
            ${chat.provider}, ${chat.externalId}, ${threadId}, ${projectId}, ${chat.source},
            ${chat.updatedAt}, ${messages.length}, ${now}
          )
          ON CONFLICT (provider, external_id) DO NOTHING
        `;
        return threadId;
      });

    /** Turns the chat gained in its own app, added while nobody has written in it here. */
    const refreshThread = (chat: ExternalChat, record: ImportRecord) =>
      Effect.gen(function* () {
        const readModel = yield* engine.getReadModel();
        const thread = readModel.threads.find((entry) => entry.id === record.threadId);
        const markSeen = sql`
          UPDATE external_chat_imports SET source_updated_at = ${chat.updatedAt}
          WHERE provider = ${chat.provider} AND external_id = ${chat.externalId}
        `;
        // Deleted here, or continued here (DJL's turns now lead): leave it as it is.
        if (
          !thread ||
          thread.deletedAt !== null ||
          thread.messages.length !== record.importedMessageCount
        ) {
          yield* markSeen;
          return false;
        }
        const messages = yield* Effect.promise(() => chat.readMessages());
        const fresh = messages.slice(record.importedMessageCount);
        if (fresh.length === 0) {
          yield* markSeen;
          return false;
        }
        yield* engine.dispatch({
          type: "thread.messages.import",
          commandId: CommandId.makeUnsafe(`history:${record.threadId}:messages:${randomUUID()}`),
          threadId: ThreadId.makeUnsafe(record.threadId),
          messages: yield* Effect.promise(() =>
            importedMessages(attachmentsDir, record.threadId, fresh, record.importedMessageCount),
          ),
          createdAt: new Date().toISOString(),
        });
        yield* sql`
          UPDATE external_chat_imports
          SET source_updated_at = ${chat.updatedAt},
              imported_message_count = ${record.importedMessageCount + fresh.length}
          WHERE provider = ${chat.provider} AND external_id = ${chat.externalId}
        `;
        return true;
      });

    const runSync = (force: boolean) =>
      Effect.gen(function* () {
        const settings = yield* settingsService.getSettings;
        const syncedAt = () => new Date().toISOString();
        if (!settings.importPastChats && !force) {
          return {
            projectsCreated: 0,
            imported: 0,
            updated: 0,
            sources: [],
            syncedAt: syncedAt(),
            skipped: true,
          };
        }
        const readModel = yield* engine.getReadModel();
        const projects: ImportProject[] = readModel.projects
          .filter((project) => project.kind === "project" && project.deletedAt === null)
          .map((project) => ({ id: project.id, workspaceRoot: project.workspaceRoot }));
        // Folders the person removed as projects never come back on their own.
        const removedFolders = readModel.projects
          .filter((project) => project.deletedAt !== null)
          .map((project) => project.workspaceRoot);
        const codexHome =
          settings.providers.codex.homePath?.trim() ||
          process.env.CODEX_HOME?.trim() ||
          path.join(homedir(), ".codex");
        const [chats, records, bindings] = yield* Effect.all([
          findChats(
            projects.map((project) => project.workspaceRoot),
            codexHome,
          ),
          loadRecords,
          directory.listBindings(),
        ]);
        const ownSessionIds = new Set(
          bindings.flatMap((binding) => {
            const cursor = binding.resumeCursor as
              | { nativeSessionId?: unknown; openCodeSessionId?: unknown }
              | null
              | undefined;
            return [cursor?.nativeSessionId, cursor?.openCodeSessionId].filter(
              (id): id is string => typeof id === "string",
            );
          }),
        );
        // DJL's own chats write to the same folders: the watcher ignores their writes.
        latestOwnSessionIds = new Set([...ownSessionIds].map((id) => id.toLowerCase()));
        // Chats that ran in a git worktree belong to the worktree's repository, also when the
        // worktree sits outside it (Codex and Orca keep theirs elsewhere).
        const worktreeByCwd = new Map<string, ChatWorktree | null>();
        // A worktree deleted since: where it was and its repository, so DJL can make it again.
        const deletedByCwd = new Map<string, { worktreePath: string; repoRoot: string } | null>();
        const projectRoots = projects.map((project) => project.workspaceRoot);
        const now = Date.now();
        const rootsKey = projectRoots.join("\n");
        yield* Effect.promise(() =>
          mapLimit([...new Set(chats.map((chat) => chat.cwd))], 16, async (cwd) => {
            // A folder's worktree status rarely changes: it is looked up again after a minute.
            const known = worktreeLookups.get(cwd);
            if (known && now - known.at < WORKTREE_LOOKUP_TTL_MS && known.rootsKey === rootsKey) {
              worktreeByCwd.set(cwd, known.worktree);
              deletedByCwd.set(cwd, known.deleted);
              return;
            }
            const worktree = await findChatWorktree(cwd);
            const deleted = worktree ? null : await findDeletedWorktree(cwd, projectRoots);
            worktreeLookups.set(cwd, { at: now, rootsKey, worktree, deleted });
            worktreeByCwd.set(cwd, worktree);
            deletedByCwd.set(cwd, deleted);
          }),
        );
        const worktreeOf = (chat: ExternalChat): ChatWorktree | null => {
          const found = worktreeByCwd.get(chat.cwd);
          if (found) return found;
          const deleted = deletedByCwd.get(chat.cwd);
          // Made again at the same path on its branch when the chat is continued.
          return deleted ? { ...deleted, branch: chat.gitBranch ?? null } : null;
        };
        /** Chats as planning sees them: one outside every project counts as its repository's. */
        const placedChats = () =>
          chats.map((chat) => {
            const worktree = worktreeOf(chat);
            return worktree && !projectForFolder(chat.cwd, projects)
              ? { ...chat, cwd: worktree.repoRoot }
              : chat;
          });
        // Folders with recent chats that no project covers become projects.
        const newFolders = proposeProjectFolders({
          chats: placedChats(),
          projects,
          removedFolders,
          records,
          ownSessionIds,
          home: homedir(),
          tempDirs: [tmpdir(), "/tmp", "/private/tmp", "/private/var/folders", "/var/folders"],
          since: new Date(Date.now() - NEW_PROJECT_MAX_AGE_MS).toISOString(),
          // Every candidate: a folder that is gone must not hold a place in this scan's share.
          limit: Number.MAX_SAFE_INTEGER,
        });
        let projectsCreated = 0;
        for (const folder of newFolders) {
          if (projectsCreated >= NEW_PROJECTS_PER_SCAN) break;
          const project = yield* createProject(folder).pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("past chat project failed", { cause: Cause.pretty(cause) }).pipe(
                Effect.as(null),
              ),
            ),
          );
          if (project) {
            projects.push(project);
            projectsCreated += 1;
          }
        }
        const plan = planChatImports({
          chats: placedChats(),
          projects,
          records,
          ownSessionIds,
          perProjectLimit: PER_PROJECT_LIMIT,
        });

        // Each app's model as the person last used it in DJL, for chats whose history doesn't say.
        const lastModelByProvider = new Map<string, string>();
        for (const thread of readModel.threads.toSorted((left, right) =>
          right.updatedAt.localeCompare(left.updatedAt),
        )) {
          if (thread.deletedAt !== null || thread.id.startsWith("history-")) continue;
          const { provider, model } = thread.modelSelection;
          if (!lastModelByProvider.has(provider)) lastModelByProvider.set(provider, model);
        }

        const counts = new Map<string, { imported: number; updated: number }>();
        const count = (source: string, field: "imported" | "updated") => {
          const entry = counts.get(source) ?? { imported: 0, updated: 0 };
          entry[field] += 1;
          counts.set(source, entry);
        };
        const originalChats = new Map(
          chats.map((chat) => [recordKey(chat.provider, chat.externalId), chat]),
        );
        for (const { chat: placed, project } of plan.create) {
          const chat = originalChats.get(recordKey(placed.provider, placed.externalId)) ?? placed;
          const threadId = yield* createThread(
            chat,
            project.id,
            lastModelByProvider.get(chat.provider),
            worktreeOf(chat),
          ).pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("past chat import failed", {
                provider: chat.provider,
                cause: Cause.pretty(cause),
              }).pipe(Effect.as(null)),
            ),
          );
          if (threadId) count(chat.source, "imported");
        }
        for (const { chat, record } of plan.refresh) {
          const updated = yield* refreshThread(chat, record).pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("past chat refresh failed", {
                provider: chat.provider,
                cause: Cause.pretty(cause),
              }).pipe(Effect.as(false)),
            ),
          );
          if (updated) count(chat.source, "updated");
        }
        const sources = [...counts].map(([source, entry]) => ({ source, ...entry }));
        return {
          projectsCreated,
          imported: sources.reduce((sum, entry) => sum + entry.imported, 0),
          updated: sources.reduce((sum, entry) => sum + entry.updated, 0),
          sources,
          syncedAt: syncedAt(),
          skipped: false,
        };
      });

    const sync: HistoryImportServiceShape["sync"] = (options) =>
      runSync(options?.force ?? false).pipe(
        lock.withPermits(1),
        Effect.catchCause((cause) =>
          Effect.logWarning("past chat sync failed", { cause: Cause.pretty(cause) }).pipe(
            Effect.as({
              projectsCreated: 0,
              imported: 0,
              updated: 0,
              sources: [],
              syncedAt: new Date().toISOString(),
              skipped: false,
            }),
          ),
        ),
      );

    /** Folders whose writes mean a chat was added or grew. */
    const watchedFolders = (codexHome: string): WatchedFolder[] => {
      const roots = historyRoots(codexHome);
      return [
        { path: path.join(roots.codexHome, "sessions"), recursive: true },
        { path: path.join(roots.claudeDir, "projects"), recursive: true },
        { path: path.join(roots.cursorDir, "projects"), recursive: true },
        // OpenCode keeps every chat in one database: its folder sees the database's writes.
        { path: path.join(roots.opencodeDataHome, "opencode"), recursive: false },
        { path: path.join(roots.dshHome, "sessions"), recursive: true },
        { path: path.join(roots.geminiDir, "tmp"), recursive: true },
        { path: path.join(roots.kimiHome, "sessions"), recursive: true },
        { path: path.join(roots.codebuddyDir, "projects"), recursive: true },
      ];
    };

    const start: HistoryImportServiceShape["start"] = () =>
      Effect.gen(function* () {
        // What the last run read: unchanged files are not read again after a restart.
        yield* Effect.promise(() =>
          historyScanCache.load(path.join(stateDir, "history-scan-cache.json")),
        );
        yield* Effect.sleep(FIRST_SCAN_DELAY);
        yield* sync();
        const settings = yield* settingsService.getSettings;
        const codexHome =
          settings.providers.codex.homePath?.trim() ||
          process.env.CODEX_HOME?.trim() ||
          path.join(homedir(), ".codex");
        // A chat written by a CLI shows up within a second or so; the periodic check stays as
        // the backstop for anything a watch misses.
        const watcher = yield* Effect.promise(() =>
          watchHistoryFolders({
            folders: watchedFolders(codexHome),
            isOwnSession: (sessionId) => latestOwnSessionIds.has(sessionId),
            onChange: () => Effect.runPromise(sync()).then(() => undefined),
          }),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => watcher.close()));
        yield* sync().pipe(
          Effect.repeat(Schedule.spaced(SCAN_INTERVAL)),
          Effect.delay(SCAN_INTERVAL),
        );
      }).pipe(Effect.forkScoped, Effect.asVoid);

    return { sync, start } satisfies HistoryImportServiceShape;
  }),
);
