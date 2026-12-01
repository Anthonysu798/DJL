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

/** Fail closed: a chat whose bot cannot be read still starts, but with no apps. */
const noAppsOnError = <A>(detail: Record<string, unknown>, onError: A) =>
  Effect.catch((cause: unknown) =>
    Effect.logWarning("bot app allowlist unavailable; starting with no apps", {
      ...detail,
      cause,
    }).pipe(Effect.as(onError)),
  );

export const BotSessionPolicyLive = Layer.effect(
  BotSessionPolicy,
  Effect.gen(function* () {
    const { stateDir } = yield* ServerConfig;
    const bots = yield* BotRepository;
    const threads = yield* ProjectionThreadRepository;
    const projects = yield* ProjectionProjectRepository;

    /** Some(list) for a thread in a bot's project; None when the thread is not a bot's. */
    const forThread = (threadId: ThreadId) =>
      Effect.gen(function* () {
        const thread = yield* threads.getById({ threadId });
        if (Option.isNone(thread)) return Option.none<AppIds>();
        const project = yield* projects.getById({ projectId: thread.value.projectId });
        if (Option.isNone(project) || project.value.kind !== "bot") return Option.none<AppIds>();
        const bot = yield* bots.getByProjectId(project.value.projectId);
        // A bot project without its bot is broken; it gets nothing rather than everything.
        return Option.some<AppIds>(Option.isSome(bot) ? bot.value.appIds : []);
      }).pipe(noAppsOnError({ threadId }, Option.some<AppIds>([])));

    const forCwd = (cwd: string) =>
      Effect.gen(function* () {
        const root = yield* canonical(join(stateDir, "bots"));
        const target = yield* canonical(cwd);
        const inside = relative(root, target);
        if (!inside || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside))
          return null;
        // The first folder below the bots dir is the bot id, so `abc` never matches `abcd`.
        const botId = inside.split(sep)[0] as BotId;
        return yield* bots.get(botId).pipe(
          // A bots-dir folder with no bot (a deleted one) is not a bot home.
          Effect.map(Option.match({ onNone: (): AppIds => null, onSome: (bot) => bot.appIds })),
          noAppsOnError({ botId }, [] as AppIds),
        );
      });

    const appIdsForSession = ({ threadId, cwd }: BotSessionIdentity) =>
      Effect.gen(function* () {
        if (threadId) {
          const fromThread = yield* forThread(threadId);
          if (Option.isSome(fromThread)) return fromThread.value;
        }
        return cwd ? yield* forCwd(cwd) : null;
      });

    return { appIdsForSession };
  }),
);
