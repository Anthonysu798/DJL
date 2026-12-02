import { resolveCodexTerminalBinary } from "./codexTerminalBinary";
import { prepareProfileShell } from "./profileShell";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import {
  DEFAULT_CLI_ACCOUNT_ID,
  type ServerSettings,
  type TerminalAgentProfile,
  type TerminalOpenInput,
} from "@djl/contracts";
import { Effect } from "effect";
import { buildHarnessInvocation } from "./accounts";
import { withNormalCliLogin } from "./cliAccountSelection";
import { TerminalError, type TerminalManagerShape } from "../terminal/Services/Manager";

// Profiles contain CLI-owned credentials. Only their opaque ids cross the RPC boundary.
export function buildProfileTerminalLaunch(
  profile: TerminalAgentProfile,
  settings: ServerSettings,
  root: string,
  baseEnv: NodeJS.ProcessEnv = process.env,
  sessionKey = "default",
) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(profile.profileId))
    throw new Error("Invalid account profile id.");
  // An AI account (Settings → Accounts) keeps the folder it was created in. Chats and usage read
  // that saved folder, so sign-in and the signed-in check must too: an app started with another
  // home folder would otherwise look at an empty copy and call a signed-in account signed out.
  const savedDir = settings.cliAccounts?.accounts
    .find((account) => account.id === profile.profileId && account.provider === profile.provider)
    ?.dir.trim();
  const directory = savedDir || join(root, profile.provider, profile.profileId);
  const cleanEnv = { ...baseEnv };
  const removeEnv = [
    ...new Set([
      ...Object.keys(cleanEnv).filter(
        (name) =>
          /(?:_API_KEY|_AUTH_TOKEN|_OAUTH_TOKEN|_ACCESS_TOKEN|_BEARER_TOKEN|_SESSION_TOKEN|_ACCESS_KEY_ID|_SECRET_ACCESS_KEY)$/.test(
            name,
          ) ||
          /^(?:CODEX_HOME|CODEX_SQLITE_HOME|CODEX_THREAD_ID|CODEX_INTERNAL_ORIGINATOR_OVERRIDE|CLAUDE_CONFIG_DIR|CLAUDE_SECURESTORAGE_CONFIG_DIR|CLAUDECODE|CLAUDE_CODE_ENTRYPOINT|CLAUDE_CODE_USE_.*|CURSOR_CONFIG_DIR|OPENCODE_CONFIG.*|OPENCODE_AUTH.*|GOOGLE_APPLICATION_CREDENTIALS|AWS_PROFILE|AWS_DEFAULT_PROFILE|ANTHROPIC_BASE_URL|OPENAI_BASE_URL)$/.test(
            name,
          ),
      ),
      "OPENAI_API_KEY",
      "CODEX_API_KEY",
      "ANTHROPIC_API_KEY",
      "ANTHROPIC_AUTH_TOKEN",
      "CLAUDE_CODE_OAUTH_TOKEN",
      "CURSOR_API_KEY",
      "OPENCODE_AUTH_JSON",
      "CLAUDE_CODE_USE_BEDROCK",
      "CLAUDE_CODE_USE_VERTEX",
      "CLAUDE_CODE_USE_FOUNDRY",
      "npm_config_user_agent",
      "npm_execpath",
      "npm_lifecycle_event",
      "npm_command",
      "CODEX_MANAGED_BY_BUN",
      "CODEX_MANAGED_BY_NPM",
      "CODEX_MANAGED_BY_PNPM",
      "CODEX_MANAGED_PACKAGE_ROOT",
    ]),
  ];
  for (const name of removeEnv) delete cleanEnv[name];
  const invocation = buildHarnessInvocation(profile.provider, settings, cleanEnv);
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(invocation.env)) {
    if (value !== undefined && value !== baseEnv[name]) env[name] = value;
  }
  const prefix = [...invocation.prefixArgs];
  if (profile.provider === "codex") {
    env.CODEX_HOME = directory;
    // Concurrent first launches otherwise race Codex's SQLite migrations.
    env.CODEX_SQLITE_HOME = join(
      directory,
      "terminals",
      createHash("sha256").update(sessionKey).digest("hex"),
    );
    prefix.push("-c", 'cli_auth_credentials_store="file"');
  } else if (profile.provider === "claudeAgent") {
    env.CLAUDE_CONFIG_DIR = directory;
    // Claude names the login's Keychain item after this folder.
    env.CLAUDE_SECURESTORAGE_CONFIG_DIR = directory;
  } else if (profile.provider === "cursor") env.CURSOR_CONFIG_DIR = directory;
  else if (profile.provider === "opencode") {
    // Explicit workspace account profiles remain isolated; the default Accounts
    // login shares the installed CLI's home instead.
    env.XDG_DATA_HOME = join(directory, "data");
    env.XDG_CONFIG_HOME = join(directory, "config");
    env.XDG_CACHE_HOME = join(directory, "cache");
    env.XDG_STATE_HOME = join(directory, "state");
  }
  const args =
    profile.action === "login"
      ? invocation.loginArgs
      : profile.action === "status"
        ? invocation.statusArgs
        : [];
  return {
    directory,
    env,
    prefixArgs: prefix,
    initialArgs: args,
    command: {
      executable: invocation.binary,
      args: [...prefix, ...args],
      // The manager applies removals after overrides; never remove a pinned profile directory.
      removeEnv: removeEnv.filter((name) => !(name in env)),
    },
  };
}

export function openProfileTerminal(
  requested: TerminalOpenInput,
  requestedSettings: ServerSettings,
  root: string,
  manager: Pick<TerminalManagerShape, "open" | "isRunning">,
) {
  // Workspaces offer the CLI's normal sign-in as the `default` account: run the installed CLI
  // with its usual login (not the account chosen for chats), no separate profile folder.
  const useNormalLogin = requested.agentProfile?.profileId === DEFAULT_CLI_ACCOUNT_ID;
  const normalLogin = useNormalLogin && requested.agentProfile?.action === "login";
  const input: TerminalOpenInput = useNormalLogin
    ? (({ agentProfile, ...rest }) => ({ ...rest, harness: agentProfile!.provider }))(requested)
    : requested;
  const settings = useNormalLogin ? withNormalCliLogin(requestedSettings) : requestedSettings;
  if (!input.agentProfile && !input.harness) return manager.open(input);
  return Effect.gen(function* () {
    // Reattaching a viewport must not rediscover CLIs or rewrite startup scripts.
    if (
      yield* manager.isRunning({
        threadId: input.threadId,
        terminalId: input.terminalId ?? "default",
      })
    )
      return yield* manager.open(input);
    if (input.harness && !input.agentProfile) {
      const harness = input.harness;
      const launch = yield* Effect.tryPromise({
        try: async () => {
          // Keep installed CLI credentials; remove only parent-agent session markers.
          const removeEnv = [
            "CLAUDECODE",
            "CLAUDE_CODE_ENTRYPOINT",
            "CODEX_THREAD_ID",
            "CODEX_INTERNAL_ORIGINATOR_OVERRIDE",
          ];
          const baseEnv = { ...process.env, ...input.env };
          for (const name of removeEnv) delete baseEnv[name];
          const invocation = buildHarnessInvocation(harness, settings, baseEnv);
          for (const name of Object.keys(baseEnv)) {
            if (invocation.env[name] === undefined) removeEnv.push(name);
          }
          const executable =
            harness === "codex"
              ? await resolveCodexTerminalBinary(invocation.binary, invocation.env)
              : invocation.binary;
          const env: Record<string, string> = {
            DJL_TERMINAL_CLI_KIND: harness === "claudeAgent" ? "claude" : harness,
          };
          for (const [name, value] of Object.entries(invocation.env)) {
            if (value !== undefined && value !== process.env[name]) env[name] = value;
          }
          return prepareProfileShell({
            directory: join(
              root,
              "shared-terminal-launches",
              createHash("sha256").update(`${input.threadId}::${input.terminalId}`).digest("hex"),
            ),
            cwd: input.cwd,
            provider: harness,
            executable,
            prefixArgs: invocation.prefixArgs,
            // The main account's sign-in dialog runs the CLI's own login command.
            initialArgs: normalLogin ? [...invocation.loginArgs] : [],
            env,
            removeEnv,
          });
        },
        catch: (cause) =>
          new TerminalError({ message: "Could not launch terminal harness.", cause }),
      });
      return yield* manager.open({ ...input, env: launch.env }, launch.command);
    }
    return yield* Effect.tryPromise({
      try: async () => {
        const launch = buildProfileTerminalLaunch(
          input.agentProfile!,
          settings,
          root,
          process.env,
          `${input.threadId}::${input.terminalId}`,
        );
        await mkdir(launch.directory, { recursive: true, mode: 0o700 });
        if (launch.env.CODEX_SQLITE_HOME)
          await mkdir(launch.env.CODEX_SQLITE_HOME, { recursive: true, mode: 0o700 });
        const probeEnv = { ...process.env, ...launch.env };
        for (const key of launch.command.removeEnv) delete probeEnv[key];
        const executable =
          input.agentProfile!.provider === "codex"
            ? await resolveCodexTerminalBinary(launch.command.executable, probeEnv)
            : launch.command.executable;
        return prepareProfileShell({
          cwd: input.cwd,
          directory:
            launch.env.CODEX_SQLITE_HOME ??
            join(
              launch.directory,
              "terminals",
              createHash("sha256").update(`${input.threadId}::${input.terminalId}`).digest("hex"),
            ),
          provider: input.agentProfile!.provider,
          executable,
          prefixArgs: launch.prefixArgs,
          initialArgs: launch.initialArgs,
          env: launch.env,
          removeEnv: launch.command.removeEnv,
        });
      },
      catch: (cause) => new TerminalError({ message: "Could not prepare account profile.", cause }),
    }).pipe(
      Effect.flatMap((launch) => manager.open({ ...input, env: launch.env }, launch.command)),
    );
  });
}
