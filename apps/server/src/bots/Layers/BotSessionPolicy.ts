// FILE: BotSessionPolicy.ts
// Purpose: Finds the DJL Bot whose home holds a chat's working folder and returns its app
//          allowlist. Only folders inside `<stateDir>/bots` reach the database, so ordinary
//          project chats never depend on it.
// Layer: Server bots

import type { BotId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
import { realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

import { ServerConfig } from "../../config";
import { BotRepository } from "../../persistence/Services/BotRepository.ts";
import { BotSessionPolicy } from "../Services/BotSessionPolicy";

/** The real path, so symlinks and `..` cannot hide or fake a bot home. */
const canonical = (path: string) => Effect.promise(() => realpath(path).catch(() => resolve(path)));

export const BotSessionPolicyLive = Layer.effect(
  BotSessionPolicy,
  Effect.gen(function* () {
    const { stateDir } = yield* ServerConfig;
    const bots = yield* BotRepository;

    const appIdsForCwd = (cwd: string | undefined) =>
      Effect.gen(function* () {
        if (!cwd) return null;
        const root = yield* canonical(join(stateDir, "bots"));
        const target = yield* canonical(cwd);
        const inside = relative(root, target);
        if (!inside || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside))
          return null;
        // The first folder below the bots dir is the bot id, so `abc` never matches `abcd`.
        const botId = inside.split(sep)[0] as BotId;
        return yield* bots.get(botId).pipe(
          // A bots-dir folder with no bot (a deleted one) is not a bot home.
          Effect.map(Option.match({ onNone: () => null, onSome: (bot) => bot.appIds })),
          // Fail closed: a chat whose bot cannot be read still starts, but with no apps.
          Effect.catch((cause) =>
            Effect.logWarning("bot app allowlist unavailable; starting with no apps", {
              botId,
              cause,
            }).pipe(Effect.as<ReadonlyArray<string>>([])),
          ),
        );
      });

    return { appIdsForCwd };
  }),
);
