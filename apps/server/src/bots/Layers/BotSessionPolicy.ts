// FILE: BotSessionPolicy.ts
// Purpose: Finds the DJL Bot a chat belongs to and returns its app allowlist. The thread's
//          project decides first (a bot's chat cannot escape by running in another folder);
//          the working folder is the fallback when the thread is unknown.
// Layer: Server bots

import type { BotId, ThreadId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
import { realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

import { ServerConfig } from "../../config";
import { BotRepository } from "../../persistence/Services/BotRepository.ts";
import { ProjectionProjectRepository } from "../../persistence/Services/ProjectionProjects.ts";
import { ProjectionThreadRepository } from "../../persistence/Services/ProjectionThreads.ts";
import { BotSessionPolicy, type BotSessionIdentity } from "../Services/BotSessionPolicy";

type AppIds = ReadonlyArray<string> | null;

/** The real path, so symlinks and `..` cannot hide or fake a bot home. */
const canonical = (path: string) => Effect.promise(() => realpath(path).catch(() => resolve(path)));

/** Fail closed: an identified bot whose row cannot be read still starts, but with no apps. */
const noAppsOnError = (detail: Record<string, unknown>) =>
  Effect.catchCause((cause) =>
    Effect.logWarning("bot app allowlist unavailable; starting with no apps", {
      ...detail,
      cause,
    }).pipe(Effect.as<AppIds>([])),
  );

export const BotSessionPolicyLive = Layer.effect(
  BotSessionPolicy,
  Effect.gen(function* () {
    const { stateDir } = yield* ServerConfig;
    const bots = yield* BotRepository;
    const threads = yield* ProjectionThreadRepository;
    const projects = yield* ProjectionProjectRepository;

    /**
     * The bot's list for a thread in a bot's project; "not-bot" when the thread is not a bot's;
     * "failed" when its project could not be read, so the folder decides instead.
     */
    const forThread = (threadId: ThreadId) =>
      Effect.gen(function* () {
        const thread = yield* threads.getById({ threadId });
        if (Option.isNone(thread)) return "not-bot" as const;
        const project = yield* projects.getById({ projectId: thread.value.projectId });
        if (Option.isNone(project) || project.value.kind !== "bot") return "not-bot" as const;
        const projectId = project.value.projectId;
        return yield* bots.getByProjectId(projectId).pipe(
          // A bot project without its bot is broken; it gets nothing rather than everything.
          Effect.map(Option.match({ onNone: (): AppIds => [], onSome: (bot) => bot.appIds })),
          noAppsOnError({ projectId }),
        );
      }).pipe(
        // Not knowing the project must not strip apps from an ordinary chat.
        Effect.catchCause((cause) =>
          Effect.logWarning("bot lookup by thread failed; deciding by the chat's folder", {
            threadId,
            cause,
          }).pipe(Effect.as("failed" as const)),
        ),
      );

    /** `noBot` is the answer for a bots-dir folder whose bot is not found. */
    const forCwd = (cwd: string, noBot: AppIds) =>
      Effect.gen(function* () {
        const root = yield* canonical(join(stateDir, "bots"));
        const target = yield* canonical(cwd);
        const inside = relative(root, target);
        if (!inside || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside))
          return null;
        // The first folder below the bots dir is the bot id, so `abc` never matches `abcd`.
        const botId = inside.split(sep)[0] as BotId;
        return yield* bots
          .get(botId)
          .pipe(
            Effect.map(Option.match({ onNone: () => noBot, onSome: (bot) => bot.appIds })),
            noAppsOnError({ botId }),
          );
      });

    const appIdsForSession = ({ threadId, cwd, botId }: BotSessionIdentity) =>
      Effect.gen(function* () {
        // A named bot that is gone gets nothing rather than everything.
        if (botId)
          return yield* bots
            .get(botId)
            .pipe(
              Effect.map(Option.match({ onNone: (): AppIds => [], onSome: (bot) => bot.appIds })),
              noAppsOnError({ botId }),
            );
        const fromThread = threadId ? yield* forThread(threadId) : ("not-bot" as const);
        if (fromThread !== "not-bot" && fromThread !== "failed") return fromThread;
        if (!cwd) return null;
        // A deleted bot's leftover folder is not a bot home, unless the thread could not be
        // read: then anything in the bots dir gets no apps.
        return yield* forCwd(cwd, fromThread === "failed" ? [] : null);
      });

    return { appIdsForSession };
  }),
);
