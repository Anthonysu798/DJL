// FILE: BotService.ts
// Purpose: Creates, updates, deletes, exports and previews imports of DJL Bots. Each bot owns a
//          hidden "bot" project whose folder is the bot's home, so its chats are ordinary threads.
// Layer: Server bots service implementation

import {
  type Bot,
  type BotApproval,
  BotApprovalId,
  type BotAvatar,
  BOT_CATALOG_MAX_ENTRIES,
  BOT_CATALOG_URL,
  BOT_HANDOFF_ACTIVITY_KIND,
  BOT_HANDOFF_MAX_HOPS,
  BOT_ROUTINE_CREATED_ACTIVITY_KIND,
  BOT_HANDOFFS_PER_HOUR,
  BOT_LIMITS,
  BOT_PACKAGE_MAX_BYTES,
  BOT_PERMISSION_DEFAULT,
  BOT_VOICE_DEFAULT,
  BUSINESS_PROFILE_FIELDS,
  type BusinessProfile,
  type BotCatalog,
  BotCatalogEntry,
  BotId,
  type BotImportPreviewResult,
  botHandoffMessageId,
  botHandoffText,
  CommandId,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  EventId,
  MessageId,
  type OrchestrationCommand,
  type OrchestrationThread,
  parseBotHandoffMessageId,
  ProjectId,
  ServerId,
  ThreadId,
} from "@djl/contracts";
import { BOT_PRESETS, presetBotInput, presetRoutines } from "@djl/shared/botPresets";
import {
  botPermissionToRuntimeMode,
  buildBotRoutineInput,
  isAtRoutineLimit,
  localTimezone,
} from "@djl/shared/botRoutines";
import { GENERIC_CHAT_THREAD_TITLE } from "@djl/shared/chatThreads";
import { Effect, Layer, Option, Schema, Semaphore } from "effect";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { stat } from "node:fs/promises";
import { isIP } from "node:net";

import { AutomationService } from "../../automation/Services/AutomationService";
import { ServerConfig } from "../../config";
import { OrchestrationEngineService } from "../../orchestration/Services/OrchestrationEngine";
import { BotRepository } from "../../persistence/Services/BotRepository.ts";
import { ServerRepository } from "../../persistence/Services/ServerRepository.ts";
import {
  botHomePath,
  botMemoryRepoPath,
  listBotMemoryHistory,
  listBotOutputs,
  readBotHome,
  restoreBotMemory,
  writeBotHome,
  writeBotMemory,
} from "../botHome";
import {
  botPackageFileName,
  findSecretLikeStrings,
  parseBotPackage,
  serializeBotPackage,
  toRawGitHubUrl,
} from "../botPackage";
import { guardedFetch, isNonPublicAddress } from "../botNetwork";
import { registerBotApprovalRequester } from "../botApprovalRequester";
import { botAttentionCommand } from "../botAttention";
import { registerBotHandoff } from "../botHandoff";
import { type BotRoutineRequest, registerBotRoutineCreator } from "../botRoutineCreator";
import { resolveWatchedFolder } from "../../automation/automationEventWatcher";
import { BotService, BotServiceError, type BotServiceShape } from "../Services/BotService";

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
type LookupLike = (host: string) => Promise<readonly string[]>;

const defaultLookup: LookupLike = async (host) =>
  (await dnsLookup(host, { all: true })).map((entry) => entry.address);

async function readBodyCapped(response: Response, maxBytes: number): Promise<string | null> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

const decodeCatalogEntry = Schema.decodeUnknownOption(BotCatalogEntry);

/**
 * Reads the gallery catalog. One bad entry is dropped on its own so it cannot hide the rest;
 * a file that is not a version 1 catalog gives null.
 */
function parseBotCatalog(text: string): BotCatalog | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof json !== "object" || json === null) return null;
  const { version, bots } = json as { version?: unknown; bots?: unknown };
  if (version !== 1 || !Array.isArray(bots)) return null;
  const seen = new Set<string>();
  const entries: BotCatalogEntry[] = [];
  for (const raw of bots) {
    if (entries.length >= BOT_CATALOG_MAX_ENTRIES) break;
    const entry = decodeCatalogEntry(raw);
    if (Option.isNone(entry) || seen.has(entry.value.id)) continue;
    seen.add(entry.value.id);
    entries.push(entry.value);
  }
  return { version: 1, bots: entries };
}

const newId = () => randomUUID().replaceAll("-", "");

// One picture shows: a photo, else a mascot, else the emoji. Picking a mascot drops the photo; a
// new photo or a new emoji drops the mascot. An avatar sent without `mascot` (an older app)
// keeps the current one.
function nextAvatar(input: BotAvatar, current?: BotAvatar): BotAvatar {
  const currentMascot = current?.mascot ?? null;
  const requested = input.mascot === undefined ? currentMascot : input.mascot;
  const mascotPicked = requested !== null && requested !== currentMascot;
  const photoAdded = input.image !== null && input.image !== (current?.image ?? null);
  const emojiChanged = current !== undefined && input.emoji !== current.emoji;
  const mascot = !mascotPicked && (photoAdded || emojiChanged) ? null : requested;
  return {
    emoji: input.emoji,
    color: input.color,
    image: mascot === null ? input.image : null,
    mascot,
  };
}

/** Its own git repository gives the bot's chats checkpoints, as group folders have; a missing git is not fatal. */
const gitInit = (folder: string) =>
  Effect.promise(
    () =>
      new Promise<void>((resolve) => {
        execFile("git", ["init", "-q"], { cwd: folder, timeout: 10_000 }, () => resolve());
      }),
  );
const io = (message: string) => (cause: unknown) =>
  new BotServiceError({ reason: "io", message, cause });

const fetchFailed = (detail: string): BotImportPreviewResult => ({
  ok: false,
  reason: "fetch-failed",
  detail,
});

const HOUR_MS = 60 * 60 * 1000;

/** The bot's chat to post into: its latest chat in its home (no worktree, archive or subagent). */
/** The chat where another bot's tasks from this sender run: its title, asking before each step. */
function handoffChat(
  threads: ReadonlyArray<OrchestrationThread>,
  projectId: ProjectId,
  title: string,
): OrchestrationThread | null {
  const candidates = threads.filter(
    (thread) =>
      thread.projectId === projectId &&
      thread.title === title &&
      thread.runtimeMode === "approval-required" &&
      thread.deletedAt === null &&
      !thread.archivedAt &&
      thread.worktreePath === null &&
      !thread.parentThreadId,
  );
  return latestHomeChat(candidates, projectId);
}

/** A bot's name on one line, short enough for a chat title. */
function oneLineName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, 60);
}

function latestHomeChat(
  threads: ReadonlyArray<OrchestrationThread>,
  projectId: ProjectId,
): OrchestrationThread | null {
  // As the desktop and the phone pick a bot's chat: by the latest message the person sent.
  const activity = (thread: OrchestrationThread) =>
    thread.messages.findLast((message) => message.role === "user")?.createdAt ?? thread.updatedAt;
  let latest: OrchestrationThread | null = null;
  for (const thread of threads) {
    if (
      thread.projectId !== projectId ||
      thread.deletedAt !== null ||
      thread.archivedAt ||
      thread.worktreePath !== null ||
      thread.parentThreadId
    ) {
      continue;
    }
    if (!latest || activity(thread) > activity(latest)) latest = thread;
  }
  return latest;
}

export const makeBotServiceLive = (
  options: {
    readonly fetch?: FetchLike;
    readonly lookup?: LookupLike;
    /** The clock the hourly handoff limit reads; tests move it. */
    readonly now?: () => number;
  } = {},
) =>
  Layer.effect(
    BotService,
    Effect.gen(function* () {
      const repository = yield* BotRepository;
      const servers = yield* ServerRepository;
      const engine = yield* OrchestrationEngineService;
      const automations = yield* AutomationService;
      const config = yield* ServerConfig;
      // create, update and delete read a bot, do file and git work, then save the whole row:
      // one at a time, so a racing change is never reverted.
      const writeLock = yield* Semaphore.make(1);
      const fetchText = options.fetch ?? guardedFetch;
      const lookupHost = options.lookup ?? defaultLookup;

      const dispatch = (command: OrchestrationCommand, message: string) =>
        engine.dispatch(command).pipe(
          Effect.mapError((cause) => new BotServiceError({ reason: "dispatch", message, cause })),
          Effect.asVoid,
        );

      const load = (botId: BotId) =>
        repository.get(botId).pipe(
          Effect.mapError(io("Failed to read the bot")),
          Effect.flatMap(
            Option.match({
              onNone: () =>
                Effect.fail(new BotServiceError({ reason: "not-found", message: "No such bot" })),
              onSome: Effect.succeed,
            }),
          ),
        );

      // The instructions name the server by its record name only; credentials never enter them.
      // A server removed since it was chosen means this computer.
      const serverFor = (bot: Bot) =>
        bot.serverId === null
          ? Effect.succeed(null)
          : servers
              .getById(bot.serverId)
              .pipe(
                Effect.mapError(io("Failed to read the bot's server")),
                Effect.map(Option.match({ onNone: () => null, onSome: ({ name }) => ({ name }) })),
              );

      const getProfile: BotServiceShape["getProfile"] = () =>
        repository.getProfile().pipe(Effect.mapError(io("Failed to read the business profile")));

      const listBots = () => repository.list().pipe(Effect.mapError(io("Failed to list bots")));

      // Every bot's instructions carry the owner's business profile and the other bots.
      const writeHome = (
        bot: Bot,
        soul: string,
        business?: BusinessProfile,
        bots?: ReadonlyArray<Bot>,
      ) =>
        Effect.gen(function* () {
          const server = yield* serverFor(bot);
          const profile = business ?? (yield* getProfile());
          const team = (bots ?? (yield* listBots()))
            // An imported bot's name and description were written by someone else, so they
            // stay out of every other bot's instructions.
            .filter((other) => other.id !== bot.id && other.importedFrom === null)
            .map(({ name, description }) => ({ name, description }));
          yield* Effect.tryPromise({
            try: () =>
              writeBotHome(bot.homePath, {
                name: bot.name,
                description: bot.description,
                soul,
                skills: bot.skills,
                server,
                business: profile,
                team,
              }),
            catch: io("Failed to write the bot's folder"),
          });
        });

      // A bot made, renamed or deleted changes every other bot's team. The change itself is
      // already saved, so a folder that can't be written is only logged.
      const rewriteTeamHomes = (changed: BotId) =>
        Effect.gen(function* () {
          const bots = yield* listBots();
          for (const bot of bots) {
            if (bot.id === changed) continue;
            yield* Effect.gen(function* () {
              const { soul } = yield* Effect.tryPromise({
                try: () => readBotHome(bot.homePath),
                catch: io("Failed to read the bot's folder"),
              });
              yield* writeHome(bot, soul, undefined, bots);
            }).pipe(
              Effect.catch((cause) =>
                Effect.logWarning("bot team update failed", { botId: bot.id, cause }),
              ),
            );
          }
        }).pipe(Effect.catch((cause) => Effect.logWarning("bot team update failed", { cause })));

      // Memory history is a server-owned repository outside the bot home (the bot cannot touch it).
      const historyRepo = (bot: Bot) => botMemoryRepoPath(config.stateDir, bot.id);

      const readHomeFiles = (bot: Bot) =>
        Effect.tryPromise({
          try: () => readBotHome(bot.homePath, historyRepo(bot)),
          catch: io("Failed to read the bot's folder"),
        });

      const routinesOf = (bot: Bot) =>
        automations.list({ projectId: bot.projectId }).pipe(
          Effect.mapError(io("Failed to read the bot's routines")),
          Effect.map((result) => result.definitions),
        );

      const save = (bot: Bot) =>
        repository.upsert(bot).pipe(Effect.mapError(io("Failed to save the bot")));

      const list: BotServiceShape["list"] = () =>
        repository.list().pipe(
          Effect.mapError(io("Failed to list bots")),
          Effect.map((bots) => ({ bots: [...bots] })),
        );

      const create: BotServiceShape["create"] = (input) =>
        Effect.gen(function* () {
          const existing = yield* repository
            .list()
            .pipe(Effect.mapError(io("Failed to list bots")));
          if (existing.length >= BOT_LIMITS.bots) {
            return yield* Effect.fail(
              new BotServiceError({
                reason: "limit",
                message: `You can have up to ${BOT_LIMITS.bots} bots. Delete one to make another.`,
              }),
            );
          }
          const id = BotId.makeUnsafe(newId());
          const now = new Date().toISOString();
          const bot: Bot = {
            id,
            projectId: ProjectId.makeUnsafe(newId()),
            homePath: botHomePath(config.stateDir, id),
            name: input.name,
            description: input.description,
            avatar: nextAvatar(input.avatar),
            modelSelection: input.modelSelection,
            computerUse: input.computerUse,
            skills: input.skills,
            starters: input.starters,
            presetId: input.presetId ?? null,
            importedFrom: input.importedFrom ?? null,
            pinned: false,
            hidden: false,
            // Someone else wrote an imported bot: it asks before acting until its owner says
            // otherwise in Details. The file's permission is only a suggestion.
            permission: input.importedFrom ? "ask" : (input.permission ?? BOT_PERMISSION_DEFAULT),
            // A copy keeps its original's access; an import never takes access from its file.
            appIds: input.importedFrom ? null : (input.appIds ?? null),
            voice: input.voice ?? BOT_VOICE_DEFAULT,
            serverId:
              input.importedFrom || !input.serverId ? null : ServerId.makeUnsafe(input.serverId),
            createdAt: now,
            updatedAt: now,
          };
          yield* writeHome(bot, input.soul, undefined, existing);
          yield* gitInit(bot.homePath);
          yield* dispatch(
            {
              type: "project.create",
              commandId: CommandId.makeUnsafe(`bot:${id}:project`),
              projectId: bot.projectId,
              kind: "bot",
              title: bot.name,
              workspaceRoot: bot.homePath,
              createWorkspaceRootIfMissing: false,
              defaultModelSelection: bot.modelSelection,
              isPinned: false,
              createdAt: now,
            },
            "Failed to create the bot's project",
          );
          yield* save(bot);
          yield* rewriteTeamHomes(bot.id);
          return bot;
        }).pipe(writeLock.withPermits(1));

      const update: BotServiceShape["update"] = (input) =>
        Effect.gen(function* () {
          const current = yield* load(input.botId);
          const next: Bot = {
            ...current,
            name: input.name ?? current.name,
            description: input.description ?? current.description,
            avatar: input.avatar ? nextAvatar(input.avatar, current.avatar) : current.avatar,
            modelSelection: input.modelSelection ?? current.modelSelection,
            computerUse: input.computerUse ?? current.computerUse,
            skills: input.skills ?? current.skills,
            starters: input.starters ?? current.starters,
            pinned: input.pinned ?? current.pinned,
            hidden: input.hidden ?? current.hidden,
            permission: input.permission ?? current.permission,
            appIds: input.appIds === undefined ? current.appIds : input.appIds,
            voice: input.voice ?? current.voice,
            serverId: input.serverId === undefined ? current.serverId : input.serverId,
            updatedAt: new Date().toISOString(),
          };
          const soul = input.soul ?? (yield* readHomeFiles(current)).soul;
          yield* writeHome(next, soul);
          const nameChanged = next.name !== current.name;
          const modelChanged =
            JSON.stringify(next.modelSelection) !== JSON.stringify(current.modelSelection);
          if (nameChanged || modelChanged) {
            yield* dispatch(
              {
                type: "project.meta.update",
                commandId: CommandId.makeUnsafe(`bot:${next.id}:meta:${newId()}`),
                projectId: next.projectId,
                ...(nameChanged ? { title: next.name } : {}),
                ...(modelChanged ? { defaultModelSelection: next.modelSelection } : {}),
                createWorkspaceRootIfMissing: false,
              },
              "Failed to update the bot's project",
            );
          }
          // "Ask before acting" reaches the bot's routines too. Switching back to auto leaves
          // them asking; raising a routine to full access takes its own acknowledgement.
          if (input.permission === "ask") {
            for (const routine of yield* routinesOf(next)) {
              if (routine.runtimeMode === "approval-required") continue;
              yield* automations
                .restrictRuntimeMode({ id: routine.id })
                .pipe(Effect.mapError(io("Failed to make the bot's routines ask before acting")));
            }
          }
          yield* save(next);
          if (nameChanged || next.description !== current.description) {
            yield* rewriteTeamHomes(next.id);
          }
          return next;
        }).pipe(writeLock.withPermits(1));

      const remove: BotServiceShape["delete"] = ({ botId }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          // Its routines go with it; deleting one also retires its link.
          for (const routine of yield* routinesOf(bot)) {
            yield* automations
              .delete({ id: routine.id })
              .pipe(Effect.mapError(io("Failed to delete the bot's routines")));
          }
          const readModel = yield* engine.getReadModel();
          const threads = readModel.threads.filter(
            (thread) => thread.projectId === bot.projectId && thread.deletedAt === null,
          );
          for (const thread of threads) {
            yield* dispatch(
              {
                type: "thread.delete",
                commandId: CommandId.makeUnsafe(
                  `bot:${botId}:thread-delete:${thread.id}:${newId()}`,
                ),
                threadId: thread.id,
              },
              "Failed to delete the bot's chat",
            );
          }
          yield* dispatch(
            {
              type: "project.delete",
              commandId: CommandId.makeUnsafe(`bot:${botId}:project-delete:${newId()}`),
              projectId: bot.projectId,
            },
            "Failed to delete the bot's project",
          );
          yield* repository.remove(botId).pipe(Effect.mapError(io("Failed to delete the bot")));
          yield* rewriteTeamHomes(botId);
          return { botId, homePath: bot.homePath };
        }).pipe(writeLock.withPermits(1));

      const readHome: BotServiceShape["readHome"] = ({ botId }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          const files = yield* readHomeFiles(bot);
          return { botId, homePath: bot.homePath, ...files };
        });

      const writeMemory: BotServiceShape["writeMemory"] = ({ botId, memory }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          yield* Effect.tryPromise({
            try: () => writeBotMemory(bot.homePath, memory, historyRepo(bot)),
            catch: io("Failed to save the bot's memory"),
          });
          return yield* readHome({ botId });
        });

      const memoryHistory: BotServiceShape["memoryHistory"] = ({ botId }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          // Never fails: a home without history lists nothing.
          const entries = yield* Effect.promise(() => listBotMemoryHistory(historyRepo(bot)));
          return { entries };
        });

      const restoreMemory: BotServiceShape["restoreMemory"] = ({ botId, ref }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          yield* Effect.tryPromise({
            try: () => restoreBotMemory(bot.homePath, historyRepo(bot), ref),
            catch: io(
              "That version of memory could not be restored. Pick another version or refresh the history.",
            ),
          });
          return yield* readHome({ botId });
        });

      const listOutputs: BotServiceShape["listOutputs"] = ({ botId }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          const files = yield* Effect.tryPromise({
            try: () => listBotOutputs(bot.homePath),
            catch: io("Failed to list the bot's files"),
          });
          return { files };
        });

      const exportBot: BotServiceShape["exportBot"] = ({ botId }) =>
        Effect.gen(function* () {
          const bot = yield* load(botId);
          const { soul } = yield* readHomeFiles(bot);
          const text = serializeBotPackage({
            name: bot.name,
            description: bot.description,
            avatar: {
              emoji: bot.avatar.emoji,
              color: bot.avatar.color,
              ...(bot.avatar.mascot ? { mascot: bot.avatar.mascot } : {}),
            },
            soul,
            modelSelection: bot.modelSelection,
            computerUse: bot.computerUse,
            skillNames: bot.skills.map((skill) => skill.name),
            starters: bot.starters,
            permission: bot.permission,
            voiceRate: bot.voice.rate,
          });
          // Soul findings keep soul line numbers; anything in the other fields is one "profile" hit.
          const profile = [
            bot.name,
            bot.description,
            ...bot.starters,
            ...bot.skills.map((skill) => skill.name),
          ].join("\n");
          const secretFindings = [
            ...findSecretLikeStrings(soul).map((finding) => ({
              ...finding,
              field: "soul" as const,
            })),
            ...findSecretLikeStrings(profile)
              .slice(0, 1)
              .map((finding) => ({ line: 1, kind: finding.kind, field: "profile" as const })),
          ];
          return { fileName: botPackageFileName(bot.name), text, secretFindings };
        });

      const download = (rawUrl: string) =>
        Effect.promise(async (): Promise<{ text: string } | BotImportPreviewResult> => {
          let url: URL;
          try {
            url = new URL(toRawGitHubUrl(rawUrl));
          } catch {
            return fetchFailed("Not a link");
          }
          if (url.protocol !== "https:") return fetchFailed("Only https links can be opened");
          const host = url.hostname.replace(/^\[|\]$/g, "");
          let addresses: readonly string[];
          try {
            addresses = isIP(host) ? [host] : await lookupHost(host);
          } catch {
            return fetchFailed("The link's address could not be found");
          }
          if (addresses.length === 0 || addresses.some(isNonPublicAddress)) {
            return fetchFailed("Links to this computer or the local network can't be opened");
          }
          try {
            const response = await fetchText(url.toString(), {
              redirect: "error",
              signal: AbortSignal.timeout(10_000),
            });
            if (!response.ok) return fetchFailed("The link didn't return a file");
            const declared = Number(response.headers.get("content-length"));
            if (Number.isFinite(declared) && declared > BOT_PACKAGE_MAX_BYTES) {
              await response.body?.cancel();
              return { ok: false, reason: "too-large", detail: "The file is over 256 KB" };
            }
            const text = await readBodyCapped(response, BOT_PACKAGE_MAX_BYTES);
            if (text === null) {
              return { ok: false, reason: "too-large", detail: "The file is over 256 KB" };
            }
            return { text };
          } catch {
            return fetchFailed("The link couldn't be opened");
          }
        });

      const previewImport: BotServiceShape["previewImport"] = (source) =>
        Effect.gen(function* () {
          let text: string;
          let label: string;
          if (source.kind === "text") {
            text = source.text;
            label = "pasted text";
          } else {
            const downloaded = yield* download(source.url);
            if (!("text" in downloaded)) return downloaded;
            text = downloaded.text;
            label = source.url;
          }
          const parsed = parseBotPackage(text);
          if (!parsed.ok) return parsed;
          return {
            ok: true as const,
            package: parsed.package,
            ignoredKeys: parsed.ignoredKeys,
            source: label,
          };
        });

      const fetchCatalog: BotServiceShape["fetchCatalog"] = () =>
        Effect.gen(function* () {
          const unreachable = (message: string) =>
            Effect.fail(new BotServiceError({ reason: "unreachable", message }));
          const downloaded = yield* download(BOT_CATALOG_URL);
          if (!("text" in downloaded)) {
            return yield* unreachable("The gallery isn't reachable right now");
          }
          const catalog = parseBotCatalog(downloaded.text);
          if (!catalog) return yield* unreachable("The gallery's catalog couldn't be read");
          return catalog;
        });

      // Approvals. One answer at a time, so a double tap can never post the approval twice.
      const approvalLock = yield* Semaphore.make(1);

      const notFound = (message: string) => new BotServiceError({ reason: "not-found", message });

      const liveThread = (threadId: ThreadId) =>
        engine
          .getReadModel()
          .pipe(
            Effect.map(
              (readModel) =>
                readModel.threads.find(
                  (thread) => thread.id === threadId && thread.deletedAt === null,
                ) ?? null,
            ),
          );

      const requestApproval: BotServiceShape["requestApproval"] = (threadId, request) =>
        Effect.gen(function* () {
          const thread = yield* liveThread(threadId);
          const bot = thread
            ? Option.getOrNull(
                yield* repository
                  .getByProjectId(thread.projectId)
                  .pipe(Effect.mapError(io("Failed to read the bot"))),
              )
            : null;
          if (!bot) {
            return yield* new BotServiceError({
              reason: "invalid",
              message:
                "Approvals are only for a bot's chat. Ask the person here in the chat instead.",
            });
          }
          const approval: BotApproval = {
            id: BotApprovalId.makeUnsafe(newId()),
            botId: bot.id,
            threadId,
            ...request,
            status: "pending",
            createdAt: new Date().toISOString(),
            resolvedAt: null,
            finalBody: null,
          };
          yield* repository
            .insertApproval(approval)
            .pipe(Effect.mapError(io("Failed to save the approval")));
          // Wakes the phone. The draft is saved either way, so a failure here is only logged.
          yield* engine
            .dispatch(
              botAttentionCommand(
                threadId,
                { reason: "approval", approvalId: approval.id },
                approval.createdAt,
              ),
            )
            .pipe(
              Effect.catch((cause) =>
                Effect.logWarning("bot approval attention mark failed", { cause }),
              ),
            );
          return approval;
        });

      const listApprovals: BotServiceShape["listApprovals"] = () =>
        repository.listApprovals().pipe(
          Effect.mapError(io("Failed to list approvals")),
          Effect.map((approvals) => ({ approvals: [...approvals] })),
        );

      // The message the bot reads. Approve repeats the final text, so the bot sends exactly that.
      const answerText = (approval: BotApproval, finalBody: string | null) =>
        finalBody === null
          ? `Skip ${approval.title} — don't send it.`
          : [
              `Approved: ${approval.title}. Go ahead and send it now, exactly as below.`,
              ...(approval.recipient ? [`To: ${approval.recipient}`] : []),
              "",
              finalBody,
            ].join("\n");

      const resolveApproval: BotServiceShape["resolveApproval"] = (input) =>
        Effect.gen(function* () {
          const approval = Option.getOrNull(
            yield* repository
              .getApproval(input.id)
              .pipe(Effect.mapError(io("Failed to read the approval"))),
          );
          if (!approval) return yield* notFound("This draft was not found. Refresh and try again.");
          if (approval.status !== "pending") {
            return yield* new BotServiceError({
              reason: "invalid",
              message: `This draft was already ${approval.status}.`,
            });
          }
          const finalBody = input.action === "approve" ? (input.body ?? approval.body) : null;
          const thread = yield* liveThread(approval.threadId);
          // Approving needs the chat to act in; a skip in a deleted chat has no one to tell.
          if (!thread && input.action === "approve") {
            return yield* new BotServiceError({
              reason: "invalid",
              message: "The bot's chat was deleted, so it can't send this. Skip it instead.",
            });
          }
          if (thread) {
            yield* dispatch(
              {
                type: "thread.turn.start",
                commandId: CommandId.makeUnsafe(`bot-approval:${approval.id}:${newId()}`),
                threadId: approval.threadId,
                message: {
                  messageId: MessageId.makeUnsafe(`bot-approval-${approval.id}`),
                  role: "user",
                  text: answerText(approval, finalBody),
                  attachments: [],
                },
                dispatchMode: "queue",
                // The chat's own access: a bot that asks before acting still asks.
                runtimeMode: thread.runtimeMode,
                interactionMode: thread.interactionMode ?? DEFAULT_PROVIDER_INTERACTION_MODE,
                createdAt: new Date().toISOString(),
              },
              "Failed to tell the bot",
            );
          }
          const status = input.action === "approve" ? ("approved" as const) : ("skipped" as const);
          const resolvedAt = new Date().toISOString();
          yield* repository
            .resolveApproval({ id: approval.id, status, finalBody, resolvedAt })
            .pipe(Effect.mapError(io("Failed to save the answer")));
          return { ...approval, status, finalBody, resolvedAt };
        }).pipe(approvalLock.withPermits(1));

      // Handoffs. One at a time, so two quick handoffs to a bot without a chat share one new chat
      // and the hourly count never races.
      const handoffLock = yield* Semaphore.make(1);
      const now = options.now ?? Date.now;
      const recentHandoffs = new Map<BotId, number[]>();

      const invalid = (message: string) => new BotServiceError({ reason: "invalid", message });

      const handOff: BotServiceShape["handOff"] = (threadId, request) =>
        Effect.gen(function* () {
          const readModel = yield* engine.getReadModel();
          const thread =
            readModel.threads.find((entry) => entry.id === threadId && entry.deletedAt === null) ??
            null;
          const bots = yield* listBots();
          const sender = thread ? bots.find((bot) => bot.projectId === thread.projectId) : null;
          if (!thread || !sender) {
            return yield* invalid(
              "Handing off is only for a bot's chat. Do the task here, or ask the person.",
            );
          }

          // By id, else by name ignoring case.
          const wanted = request.bot.trim();
          const named = bots.filter((bot) => bot.name.toLowerCase() === wanted.toLowerCase());
          const byId = bots.find((bot) => bot.id === wanted);
          const others = bots.filter((bot) => bot.id !== sender.id);
          const names = others.map((bot) => bot.name).join(", ") || "none";
          if (!byId && named.length > 1) {
            return yield* invalid(
              `More than one bot is called "${wanted}": ${named
                .map((bot) => `${bot.name} (id ${bot.id})`)
                .join(", ")}. Hand it over by id instead.`,
            );
          }
          const target = byId ?? named[0];
          if (!target) {
            return yield* invalid(`No bot is called "${wanted}". Your other bots: ${names}.`);
          }
          if (target.id === sender.id) {
            return yield* invalid(
              `That's you. Hand it to one of your other bots (${names}), or do it yourself.`,
            );
          }

          // The hop: one more than the handoff that started this chat's latest turn, else 1.
          const lastAsk = thread.messages.findLast((message) => message.role === "user");
          const previous =
            lastAsk?.dispatchOrigin === "agent" ? parseBotHandoffMessageId(lastAsk.id) : null;
          const hop = (previous?.hop ?? 0) + 1;
          if (hop > BOT_HANDOFF_MAX_HOPS) {
            return yield* invalid(
              `This task has already passed between your bots ${BOT_HANDOFF_MAX_HOPS} times. Finish it here, or tell your owner what's left.`,
            );
          }
          const sentAt = now();
          const recent = (recentHandoffs.get(sender.id) ?? []).filter(
            (time) => sentAt - time < HOUR_MS,
          );
          if (recent.length >= BOT_HANDOFFS_PER_HOUR) {
            return yield* invalid(
              `You handed off ${BOT_HANDOFFS_PER_HOUR} tasks in the last hour, the most allowed. Do this one here, or try again later.`,
            );
          }
          recentHandoffs.set(sender.id, [...recent, sentAt]);

          // A task from another bot runs in its own chat and always asks before each step: the
          // sending bot may have been talked into it by something it read, so it must never
          // borrow the other bot's full access, and the owner's own chat keeps its setting.
          const runtimeMode = "approval-required" as const;
          const title = `From ${oneLineName(sender.name)}`;
          const createdAt = new Date().toISOString();
          const nonce = newId();
          const chat = handoffChat(readModel.threads, target.projectId, title);
          const targetThreadId = chat?.id ?? ThreadId.makeUnsafe(`bot-chat-${nonce}`);
          if (!chat) {
            yield* dispatch(
              {
                type: "thread.create",
                commandId: CommandId.makeUnsafe(`bot-handoff:${nonce}:chat`),
                threadId: targetThreadId,
                projectId: target.projectId,
                title,
                modelSelection: target.modelSelection,
                runtimeMode,
                interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
                envMode: "local",
                branch: null,
                worktreePath: null,
                createdAt,
              },
              "Failed to make the other bot a chat",
            );
          }
          yield* dispatch(
            {
              type: "thread.turn.start",
              commandId: CommandId.makeUnsafe(`bot-handoff:${nonce}`),
              threadId: targetThreadId,
              message: {
                messageId: MessageId.makeUnsafe(botHandoffMessageId(sender.id, hop, nonce)),
                role: "user",
                text: botHandoffText(sender.name, request.task),
                attachments: [],
              },
              dispatchMode: "queue",
              // A bot's message, never the person's: it can't turn on computer use or move the
              // chat to another AI.
              dispatchOrigin: "agent",
              runtimeMode,
              interactionMode: chat?.interactionMode ?? DEFAULT_PROVIDER_INTERACTION_MODE,
              createdAt,
            },
            "Failed to hand the task over",
          );
          // "Handed to <bot>" in the sending chat. The task went either way, so this only logs.
          yield* engine
            .dispatch({
              type: "thread.activity.append",
              commandId: CommandId.makeUnsafe(`bot-handoff:${nonce}:mark`),
              threadId,
              activity: {
                id: EventId.makeUnsafe(`bot-handoff-${nonce}`),
                tone: "info",
                kind: BOT_HANDOFF_ACTIVITY_KIND,
                summary: `Handed to ${target.name}`,
                payload: { botId: target.id, botName: target.name, threadId: targetThreadId },
                turnId: null,
                createdAt,
              },
              createdAt,
            })
            .pipe(Effect.catch((cause) => Effect.logWarning("bot handoff mark failed", { cause })));
          return { botId: target.id, botName: target.name, threadId: targetThreadId };
        }).pipe(handoffLock.withPermits(1));

      // A routine the bot made itself (`djl_create_routine`). It is saved switched off and asks
      // before acting whatever the bot's setting, so only the owner's tap on the card in the
      // chat sets it running (and grants full access, when the bot acts on its own).
      const createRoutineFromChat = (threadId: ThreadId, request: BotRoutineRequest) =>
        Effect.gen(function* () {
          const thread = yield* liveThread(threadId);
          const bot = thread
            ? Option.getOrNull(
                yield* repository
                  .getByProjectId(thread.projectId)
                  .pipe(Effect.mapError(io("Failed to read the bot"))),
              )
            : null;
          if (!bot) return yield* invalid("Routines are only for a bot's chat.");
          const routines = yield* routinesOf(bot);
          if (isAtRoutineLimit(routines.filter((routine) => routine.archivedAt === null).length)) {
            return yield* invalid(
              `You already have ${BOT_LIMITS.routines} routines, the most allowed. Ask your owner to remove one first.`,
            );
          }
          if (request.when.kind === "event" && request.when.event.source === "folder") {
            const folder = resolveWatchedFolder(request.when.event.path);
            const isFolder = folder
              ? yield* Effect.promise(() =>
                  stat(folder).then(
                    (info) => info.isDirectory(),
                    () => false,
                  ),
                )
              : false;
            if (!isFolder) {
              return yield* invalid(`There's no folder at ${request.when.event.path}.`);
            }
          }
          const input = buildBotRoutineInput(
            bot,
            threadId,
            request.instruction,
            request.when,
            localTimezone(),
            { fullAccessConfirmed: false },
            request.name ?? undefined,
          );
          const definition = yield* automations
            .create({ ...input, enabled: false, runtimeMode: "approval-required" })
            .pipe(Effect.mapError((cause) => invalid(cause.message)));
          const createdAt = new Date().toISOString();
          // The card in the chat. The routine is saved either way, so a failure only logs.
          yield* engine
            .dispatch({
              type: "thread.activity.append",
              commandId: CommandId.makeUnsafe(`bot-routine:${definition.id}:card`),
              threadId,
              activity: {
                id: EventId.makeUnsafe(`bot-routine-${definition.id}`),
                tone: "info",
                kind: BOT_ROUTINE_CREATED_ACTIVITY_KIND,
                summary: `Routine created: ${definition.name}`,
                payload: { automationId: definition.id, name: definition.name },
                turnId: null,
                createdAt,
              },
              createdAt,
            })
            .pipe(Effect.catch((cause) => Effect.logWarning("bot routine card failed", { cause })));
          return { automationId: definition.id, name: definition.name };
        });

      const setProfile: BotServiceShape["setProfile"] = (input) =>
        Effect.gen(function* () {
          const profile: BusinessProfile = Object.fromEntries(
            BUSINESS_PROFILE_FIELDS.flatMap((field) => {
              const value = input[field]?.trim();
              return value ? [[field, value]] : [];
            }),
          );
          yield* repository
            .saveProfile(profile)
            .pipe(Effect.mapError(io("Failed to save the business profile")));
          // Every bot gets it at its next turn. One folder that can't be written doesn't stop
          // the others; the save still reports it.
          let failed = 0;
          const bots = yield* listBots();
          for (const bot of bots) {
            yield* Effect.gen(function* () {
              const { soul } = yield* Effect.tryPromise({
                try: () => readBotHome(bot.homePath),
                catch: io("Failed to read the bot's folder"),
              });
              yield* writeHome(bot, soul, profile, bots);
            }).pipe(Effect.catch(() => Effect.sync(() => void failed++)));
          }
          if (failed > 0) {
            return yield* new BotServiceError({
              reason: "io",
              message: `Saved, but ${failed} of your bots couldn't be updated. Save again to retry.`,
            });
          }
          return profile;
        }).pipe(writeLock.withPermits(1));

      const listPresets: BotServiceShape["listPresets"] = () =>
        Effect.succeed({
          presets: BOT_PRESETS.map((preset) => ({
            id: preset.id,
            emoji: preset.emoji,
            mascot: preset.mascot,
            color: preset.color,
            plugins: [...preset.plugins],
            routines: preset.routines.map(({ id, when }) => ({ id, when })),
          })),
        });

      const createFromPreset: BotServiceShape["createFromPreset"] = (input) =>
        Effect.gen(function* () {
          const preset = BOT_PRESETS.find((entry) => entry.id === input.presetId);
          if (!preset) return yield* invalid(`There's no template called "${input.presetId}".`);
          const suggested = presetRoutines(preset, input.language);
          const chosen: Array<{ routine: (typeof suggested)[number]; name: string | undefined }> =
            [];
          for (const choice of input.routines) {
            const routine = suggested.find((entry) => entry.id === choice.id);
            if (!routine) {
              return yield* invalid(`This template has no routine called "${choice.id}".`);
            }
            if (!chosen.some((entry) => entry.routine.id === routine.id)) {
              chosen.push({ routine, name: choice.name });
            }
          }
          // A new bot acts on its own: its routines run with full access, so the person sees the
          // warning before anything is made, as in the desktop's New bot dialog.
          const permission = BOT_PERMISSION_DEFAULT;
          const fullAccess = botPermissionToRuntimeMode(permission) === "full-access";
          if (chosen.length > 0 && fullAccess && !input.confirmFullAccess) {
            return yield* invalid(
              "These routines run with full access. Confirm that, then create the bot again.",
            );
          }
          const bot = yield* create({
            ...presetBotInput({
              preset,
              language: input.language,
              // The app sends the template's words in the person's language; this computer
              // only has English for a name left out.
              name: input.name ?? "My bot",
              description: input.description ?? "",
              starters: input.starters ?? [],
              modelSelection: input.modelSelection,
            }),
            permission,
          });
          if (chosen.length === 0) return { bot, routines: [] };

          // The routines post into one new chat in the bot's home, like ensureBotThread. The bot
          // is made either way; a routine that can't be set up is reported, not undone.
          const failedAll = () => ({
            bot,
            routines: chosen.map(({ routine }) => ({ id: routine.id, ok: false })),
          });
          const threadId = ThreadId.makeUnsafe(`bot-chat-${newId()}`);
          const chatMade = yield* dispatch(
            {
              type: "thread.create",
              commandId: CommandId.makeUnsafe(`bot:${bot.id}:first-chat`),
              threadId,
              projectId: bot.projectId,
              title: GENERIC_CHAT_THREAD_TITLE,
              modelSelection: bot.modelSelection,
              runtimeMode: botPermissionToRuntimeMode(bot.permission),
              interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
              envMode: "local",
              branch: null,
              worktreePath: null,
              createdAt: new Date().toISOString(),
            },
            "Failed to make the bot's chat",
          ).pipe(
            Effect.as(true),
            Effect.catch((cause) =>
              Effect.logWarning("bot template chat failed", { botId: bot.id, cause }).pipe(
                Effect.as(false),
              ),
            ),
          );
          if (!chatMade) return failedAll();
          const timezone = localTimezone();
          const routines: Array<{ id: string; ok: boolean }> = [];
          for (const { routine, name } of chosen) {
            const ok = yield* automations
              .create(
                buildBotRoutineInput(
                  bot,
                  threadId,
                  routine.instruction,
                  routine.when,
                  timezone,
                  { fullAccessConfirmed: input.confirmFullAccess },
                  name,
                ),
              )
              .pipe(
                Effect.as(true),
                Effect.catch((cause) =>
                  Effect.logWarning("bot template routine failed", {
                    botId: bot.id,
                    routineId: routine.id,
                    cause,
                  }).pipe(Effect.as(false)),
                ),
              );
            routines.push({ id: routine.id, ok });
          }
          return { bot, routines };
        });

      const unregisterRequester = registerBotApprovalRequester((threadId, request) =>
        Effect.runPromise(requestApproval(threadId, request)),
      );
      yield* Effect.addFinalizer(() => Effect.sync(unregisterRequester));
      const unregisterHandoff = registerBotHandoff((threadId, request) =>
        Effect.runPromise(handOff(threadId, request)),
      );
      yield* Effect.addFinalizer(() => Effect.sync(unregisterHandoff));
      const unregisterRoutineCreator = registerBotRoutineCreator((threadId, request) =>
        Effect.runPromise(createRoutineFromChat(threadId, request)),
      );
      yield* Effect.addFinalizer(() => Effect.sync(unregisterRoutineCreator));

      return {
        list,
        create,
        update,
        delete: remove,
        readHome,
        writeMemory,
        memoryHistory,
        restoreMemory,
        listOutputs,
        exportBot,
        previewImport,
        fetchCatalog,
        requestApproval,
        listApprovals,
        resolveApproval,
        handOff,
        getProfile,
        setProfile,
        listPresets,
        createFromPreset,
      } satisfies BotServiceShape;
    }),
  );

export const BotServiceLive = makeBotServiceLive();
