// FILE: serveCommand.ts
// Purpose: The `djl serve`, `djl pair` and `djl account` subcommands. The plain `djl` command
//          is unchanged. Root flags (--port, --host, --home-dir, …) may also follow a subcommand.
// Layer: Server CLI

import os from "node:os";

import { acquireSharedStateLock } from "@djl/shared/sharedStateLock";
import { Effect, Option } from "effect";
import { Argument, Command, Flag } from "effect/unstable/cli";

import type { CliInput } from "../main";
import { resolveBaseDir } from "../os-jank";
import { serveBindRefusal } from "./addressKind";
import {
  type AccountAgent,
  runAccountAdd,
  runAccountList,
  runPairDevices,
  runPairLink,
  runPairMobile,
  runPairRevoke,
} from "./cliCommands";
import { resolveRelayUrl } from "./gateway";
import { ensureOwnerToken } from "./serveFiles";
import { appendKnownCliDirs } from "../os-jank";
import { installService, serviceStatus, uninstallService } from "./service";

type RootInput = Omit<CliInput, "serve">;

const print = (line: string) => console.log(line);

/** Runs a CLI action, printing a failure as one line and exiting non-zero instead of a trace. */
const runAction = (action: () => Promise<number | void> | number | void) =>
  Effect.promise(async () => {
    try {
      const code = await action();
      if (typeof code === "number" && code !== 0) process.exitCode = code;
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  });

const truthyEnv = (value: string | undefined) =>
  value !== undefined && ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());

export function serveSubcommands<E, R>(
  root: Command.Command<"djl", RootInput, any, any>,
  runServer: (input: CliInput) => Effect.Effect<unknown, E, R>,
) {
  const baseDirOf = (input: RootInput) =>
    resolveBaseDir(Option.getOrUndefined(input.djlHome) ?? process.env.DJL_HOME);

  const serveFlags = {
    bind: Flag.string("bind").pipe(
      Flag.withDescription(
        "Address to listen on (default 127.0.0.1). LAN and Tailscale addresses are allowed; anything else needs --allow-public. Same as --host.",
      ),
      Flag.optional,
    ),
    name: Flag.string("name").pipe(
      Flag.withDescription("Machine name shown on phones and other desktops (default: hostname)."),
      Flag.optional,
    ),
    allowPublic: Flag.boolean("allow-public").pipe(
      Flag.withDescription("Allow listening on a public address or 0.0.0.0."),
    ),
    noPairing: Flag.boolean("no-pairing").pipe(
      Flag.withDescription("Do not start the phone gateway."),
    ),
    relay: Flag.string("relay").pipe(
      Flag.withDescription(
        "Phone relay URL (default wss://api.slcor.com/relay; DJL_RELAY or DJL_REMOTE_RELAY_URL win).",
      ),
      Flag.optional,
    ),
  };

  const serve = Command.make("serve", serveFlags).pipe(
    Command.withDescription(
      "Run DJL headless on this machine, for other desktops and phones to connect to.",
    ),
    Command.withHandler((flags) =>
      Effect.scoped(
        Effect.gen(function* () {
          const rootInput = yield* root;
          const host =
            Option.getOrUndefined(flags.bind) ??
            Option.getOrUndefined(rootInput.host) ??
            process.env.DJL_HOST?.trim() ??
            "127.0.0.1";
          const refusal = serveBindRefusal(host, flags.allowPublic);
          if (refusal) {
            console.error(refusal);
            process.exitCode = 1;
            return;
          }
          const baseDir = yield* baseDirOf(rootInput);
          // One `djl serve` (or desktop) per data folder. DJL_SHARED_STATE takes the same lock later.
          if (
            !truthyEnv(process.env.DJL_SHARED_STATE) &&
            !truthyEnv(process.env.DJL_SKIP_STATE_LOCK)
          ) {
            const lock = yield* Effect.acquireRelease(
              Effect.promise(() =>
                acquireSharedStateLock(baseDir).then(
                  (value) => ({ ok: true as const, value }),
                  (error: unknown) => ({ ok: false as const, error }),
                ),
              ),
              (result) => (result.ok ? Effect.promise(() => result.value.release()) : Effect.void),
            );
            if (!lock.ok) {
              console.error(lock.error instanceof Error ? lock.error.message : String(lock.error));
              process.exitCode = 1;
              return;
            }
          }
          const ownerToken = yield* Effect.sync(() => ensureOwnerToken(baseDir));
          const machineName = Option.getOrUndefined(flags.name)?.trim() || os.hostname();
          yield* runServer({
            ...rootInput,
            mode: Option.some("web"),
            host: Option.some(host),
            djlHome: Option.some(baseDir),
            noBrowser: Option.some(true),
            authToken: Option.some(ownerToken),
            serve: {
              machineName,
              ownerToken,
              pairing: !flags.noPairing,
              relayUrl: resolveRelayUrl(Option.getOrUndefined(flags.relay), process.env),
            },
          });
        }),
      ),
    ),
  );

  // `djl serve service install` keeps the serve flags it was given in the unit.
  const serviceServeArgs = Effect.gen(function* () {
    const rootInput = yield* root;
    const flags = yield* serve;
    const args: string[] = ["--home-dir", yield* baseDirOf(rootInput)];
    const bind = Option.getOrUndefined(flags.bind) ?? Option.getOrUndefined(rootInput.host);
    if (bind) args.push("--bind", bind);
    const port = Option.getOrUndefined(rootInput.port);
    if (port) args.push("--port", String(port));
    const name = Option.getOrUndefined(flags.name);
    if (name) args.push("--name", name);
    const relay = Option.getOrUndefined(flags.relay);
    if (relay) args.push("--relay", relay);
    if (flags.allowPublic) args.push("--allow-public");
    if (flags.noPairing) args.push("--no-pairing");
    return args;
  });

  const service = Command.make("service").pipe(
    Command.withDescription("Keep `djl serve` running (systemd on Linux, launchd on macOS)."),
    Command.withSubcommands([
      Command.make("install", {}, () =>
        Effect.gen(function* () {
          const serveArgs = yield* serviceServeArgs;
          const baseDir = yield* baseDirOf(yield* root);
          yield* runAction(() => installService({ baseDir, serveArgs, print }));
        }),
      ).pipe(Command.withDescription("Install and start the service.")),
      Command.make("status", {}, () => runAction(() => serviceStatus({ print }))).pipe(
        Command.withDescription("Show whether the service runs."),
      ),
      Command.make("uninstall", {}, () => runAction(() => uninstallService({ print }))).pipe(
        Command.withDescription("Stop and remove the service."),
      ),
    ]),
  );

  const pair = Command.make("pair", {
    address: Flag.string("address").pipe(
      Flag.withDescription(
        "Address the other computer reaches this one at (default: Tailscale, then LAN).",
      ),
      Flag.optional,
    ),
    label: Flag.string("label").pipe(Flag.withDescription("A name for the link."), Flag.optional),
    mobile: Flag.boolean("mobile").pipe(
      Flag.withDescription("Show the phone pairing code instead."),
    ),
  }).pipe(
    Command.withDescription(
      "Create a one-time access link for another desktop (needs `djl serve`).",
    ),
    Command.withHandler((flags) =>
      Effect.gen(function* () {
        const baseDir = yield* baseDirOf(yield* root);
        yield* runAction(() =>
          flags.mobile
            ? runPairMobile({ baseDir, print })
            : runPairLink({
                baseDir,
                address: Option.getOrUndefined(flags.address),
                label: Option.getOrUndefined(flags.label),
                print,
              }),
        );
      }),
    ),
    Command.withSubcommands([
      Command.make("devices", {}, () =>
        Effect.gen(function* () {
          const baseDir = yield* baseDirOf(yield* root);
          yield* runAction(() => runPairDevices({ baseDir, print }));
        }),
      ).pipe(Command.withDescription("List paired devices and unused links.")),
      Command.make("revoke", { id: Argument.string("id") }, ({ id }) =>
        Effect.gen(function* () {
          const baseDir = yield* baseDirOf(yield* root);
          yield* runAction(() => runPairRevoke({ baseDir, id, print }));
        }),
      ).pipe(Command.withDescription("Revoke a device or an unused link.")),
    ]),
  );

  const account = Command.make("account").pipe(
    Command.withDescription("Sign in AI providers on this machine."),
    Command.withSubcommands([
      Command.make(
        "add",
        {
          agent: Flag.choice("agent", ["claude", "codex"]).pipe(
            Flag.withDescription("The provider to sign in."),
          ),
        },
        ({ agent }) =>
          Effect.gen(function* () {
            // Same CLI lookup as the server: installers put claude/codex in ~/.local/bin.
            appendKnownCliDirs();
            const baseDir = yield* baseDirOf(yield* root);
            yield* runAction(() => runAccountAdd({ baseDir, agent: agent as AccountAgent, print }));
          }),
      ).pipe(
        Command.withDescription("Run the provider's own login here (Codex uses a device code)."),
      ),
      Command.make("list", {}, () =>
        Effect.gen(function* () {
          // Same CLI lookup as the server: installers put claude/codex in ~/.local/bin.
          appendKnownCliDirs();
          const baseDir = yield* baseDirOf(yield* root);
          yield* runAction(() => runAccountList({ baseDir, print }));
        }),
      ).pipe(Command.withDescription("Show which providers are signed in.")),
    ]),
  );

  return [serve.pipe(Command.withSubcommands([service])), pair, account] as const;
}
