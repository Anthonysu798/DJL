import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SERVER_SETTINGS } from "@djl/contracts";
import { Effect } from "effect";
import { buildProfileTerminalLaunch, openProfileTerminal } from "./terminalProfiles";

const baseEnv = {
  PATH: "/usr/bin",
  CODEX_HOME: "/personal/codex",
  ANTHROPIC_API_KEY: "host-secret",
  CLAUDE_CODE_OAUTH_TOKEN: "host-token",
  CURSOR_API_KEY: "host-cursor",
  OPENAI_API_KEY: "host-openai",
  CLAUDECODE: "1",
};
const launch = (
  provider: "codex" | "claudeAgent" | "cursor" | "opencode",
  id = "account-a",
  action: "run" | "login" | "status" = "run",
) =>
  buildProfileTerminalLaunch(
    { provider, profileId: id, action },
    DEFAULT_SERVER_SETTINGS,
    "/tmp/djl-profiles",
    baseEnv,
  );

describe("workspace subscription profiles", () => {
  it("reattaches a running profile without preparing files or discovering executables again", async () => {
    const input = {
      threadId: "w",
      terminalId: "t",
      cwd: "/tmp",
      agentProfile: { provider: "codex", profileId: "account-a", action: "run" },
    } as const;
    const snapshot = {
      ...input,
      status: "running",
      pid: 1,
      history: "",
      exitCode: null,
      exitSignal: null,
      updatedAt: "now",
    } as const;
    const manager = {
      isRunning: vi.fn(() => Effect.succeed(true)),
      open: vi.fn(() => Effect.succeed(snapshot)),
    };
    expect(
      await Effect.runPromise(
        openProfileTerminal(
          input,
          DEFAULT_SERVER_SETTINGS,
          "/nonexistent/read-only/profile",
          manager,
        ),
      ),
    ).toEqual(snapshot);
    expect(manager.open).toHaveBeenCalledExactlyOnceWith(input);
  });
  it("shares Codex credentials while separating concurrent terminal databases", () => {
    const profile = { provider: "codex", profileId: "account-a", action: "run" } as const;
    const first = buildProfileTerminalLaunch(
      profile,
      DEFAULT_SERVER_SETTINGS,
      "/tmp/djl-profiles",
      baseEnv,
      "workspace::one",
    );
    const second = buildProfileTerminalLaunch(
      profile,
      DEFAULT_SERVER_SETTINGS,
      "/tmp/djl-profiles",
      baseEnv,
      "workspace::two",
    );
    expect(first.env.CODEX_HOME).toBe(second.env.CODEX_HOME);
    expect(first.env.CODEX_SQLITE_HOME).not.toBe(second.env.CODEX_SQLITE_HOME);
    expect(first.env.CODEX_SQLITE_HOME).toContain("/terminals/");
  });
  it.each(["codex", "claudeAgent", "cursor", "opencode"] as const)(
    "isolates two %s accounts and reuses the same account for ten terminals",
    (provider) => {
      const first = launch(provider);
      const second = launch(provider, "account-b");
      expect(first.directory).not.toBe(second.directory);
      expect(first.env).not.toEqual(second.env);
      for (let index = 0; index < 10; index++) expect(launch(provider)).toEqual(first);
      for (const name of [
        "ANTHROPIC_API_KEY",
        "CLAUDE_CODE_OAUTH_TOKEN",
        "CURSOR_API_KEY",
        "OPENAI_API_KEY",
        "CLAUDECODE",
      ])
        expect(first.command.removeEnv).toContain(name);
      expect(first.env).not.toHaveProperty("ANTHROPIC_API_KEY");
    },
  );
  it("pins Codex login, status and agent to the same credential store", () => {
    expect(launch("codex", "account-a", "login").env).toEqual(launch("codex").env);
    expect(launch("codex").env.CODEX_HOME).toBe("/tmp/djl-profiles/codex/account-a");
    expect(launch("codex").command.args).toContain('cli_auth_credentials_store="file"');
    expect(launch("codex", "account-a", "status").command.args.slice(-2)).toEqual([
      "login",
      "status",
    ]);
  });
  it("uses native provider directories for Claude, Cursor and OpenCode", () => {
    expect(launch("claudeAgent").env.CLAUDE_CONFIG_DIR).toBe(launch("claudeAgent").directory);
    // Claude names the account's Keychain item after this folder.
    expect(launch("claudeAgent").env.CLAUDE_SECURESTORAGE_CONFIG_DIR).toBe(
      launch("claudeAgent").directory,
    );
    expect(launch("cursor").env.CURSOR_CONFIG_DIR).toBe(launch("cursor").directory);
    expect(launch("opencode").env.XDG_DATA_HOME).toBe(`${launch("opencode").directory}/data`);
    expect(launch("claudeAgent", "account-a", "login").command.args).toEqual(["auth", "login"]);
  });
  it("uses an AI account's saved folder, the one its chats and usage read", () => {
    const settings = {
      ...DEFAULT_SERVER_SETTINGS,
      cliAccounts: {
        ...DEFAULT_SERVER_SETTINGS.cliAccounts,
        accounts: [
          {
            id: "claude-work",
            provider: "claudeAgent" as const,
            name: "work",
            dir: "/home/me/.djl/userdata/terminal-accounts/claudeAgent/claude-work",
          },
        ],
      },
    };
    const work = (action: "login" | "status") =>
      buildProfileTerminalLaunch(
        { provider: "claudeAgent", profileId: "claude-work", action },
        settings,
        "/other-home/userdata/terminal-accounts",
        baseEnv,
      );
    for (const action of ["login", "status"] as const) {
      expect(work(action).directory).toBe(
        "/home/me/.djl/userdata/terminal-accounts/claudeAgent/claude-work",
      );
      expect(work(action).env.CLAUDE_CONFIG_DIR).toBe(work(action).directory);
      expect(work(action).env.CLAUDE_SECURESTORAGE_CONFIG_DIR).toBe(work(action).directory);
    }
    // Same id under another provider is a workspace profile, not that account.
    expect(
      buildProfileTerminalLaunch(
        { provider: "codex", profileId: "claude-work", action: "run" },
        settings,
        "/other-home/userdata/terminal-accounts",
        baseEnv,
      ).directory,
    ).toBe("/other-home/userdata/terminal-accounts/codex/claude-work");
  });
  it.each(["../escape", "/tmp/escape", "a/b", "", "a.b"])("rejects unsafe profile id %s", (id) => {
    expect(() => launch("codex", id)).toThrow();
  });
});

describe("shared-login terminal harness launches", () => {
  it.each(["codex", "claudeAgent", "cursor", "opencode", "kimi", "grok"] as const)(
    "prepares a persistent %s shell using the installed CLI configuration",
    async (harness) => {
      const root = await mkdtemp(join(tmpdir(), "djl-terminal-launch-"));
      const settings = structuredClone(DEFAULT_SERVER_SETTINGS);
      const configuredSettings = {
        ...settings,
        providers: {
          ...settings.providers,
          [harness]: { ...settings.providers[harness], binaryPath: "/bin/echo" },
        },
      };
      const manager = {
        isRunning: () => Effect.succeed(false),
        open: vi.fn(() => Effect.succeed({} as never)),
      };
      try {
        await Effect.runPromise(
          openProfileTerminal(
            { threadId: "t", terminalId: harness, cwd: root, harness },
            configuredSettings,
            root,
            manager,
          ),
        );
        const [input, command] = manager.open.mock.calls[0] as unknown as [
          Record<string, unknown>,
          { persistentShell?: boolean },
        ];
        expect(command?.persistentShell).toBe(true);
        expect(input.cwd).toBe(root);
        expect(JSON.stringify(input)).not.toContain("account-a");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  );
});

describe("workspace terminals on the normal sign-in", () => {
  it("runs the `default` account as the installed CLI with its usual login, not a profile folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-terminal-default-"));
    const settings = structuredClone(DEFAULT_SERVER_SETTINGS);
    // Even when chats use an extra account, the workspace's main account keeps the normal login.
    const configuredSettings = {
      ...settings,
      providers: {
        ...settings.providers,
        codex: { ...settings.providers.codex, binaryPath: "/bin/echo" },
      },
      cliAccounts: {
        accounts: [{ id: "codex-abc", provider: "codex" as const, name: "Work", dir: "/x/work" }],
        active: { codex: "codex-abc" },
        autoSwitch: true,
      },
    };
    const manager = {
      isRunning: () => Effect.succeed(false),
      open: vi.fn(() => Effect.succeed({} as never)),
    };
    try {
      await Effect.runPromise(
        openProfileTerminal(
          {
            threadId: "w",
            terminalId: "t",
            cwd: root,
            agentProfile: { provider: "codex", profileId: "default", action: "run" },
          },
          configuredSettings,
          root,
          manager,
        ),
      );
      const [input, command] = manager.open.mock.calls[0] as unknown as [
        { agentProfile?: unknown; env?: Record<string, string> },
        { persistentShell?: boolean },
      ];
      expect(command?.persistentShell).toBe(true);
      expect(input.agentProfile).toBeUndefined();
      expect(JSON.stringify(input)).not.toContain("/x/work");
      expect(JSON.stringify(input)).not.toContain("/codex/default");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  it("runs the CLI's own login command when the main account signs in", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-terminal-default-login-"));
    const settings = structuredClone(DEFAULT_SERVER_SETTINGS);
    const configuredSettings = {
      ...settings,
      providers: {
        ...settings.providers,
        claudeAgent: { ...settings.providers.claudeAgent, binaryPath: "/bin/echo" },
      },
    };
    const manager = {
      isRunning: () => Effect.succeed(false),
      open: vi.fn(() => Effect.succeed({} as never)),
    };
    const startupScripts = async () => {
      const files = await readdir(root, { recursive: true, withFileTypes: true });
      const texts = await Promise.all(
        files
          .filter((file) => file.isFile())
          .map((file) => readFile(join(file.parentPath, file.name), "utf8")),
      );
      return texts.join("\n");
    };
    try {
      const open = (action: "run" | "login", threadId: string) =>
        Effect.runPromise(
          openProfileTerminal(
            {
              threadId,
              terminalId: "t",
              cwd: root,
              agentProfile: { provider: "claudeAgent", profileId: "default", action },
            },
            configuredSettings,
            root,
            manager,
          ),
        );
      await open("run", "run");
      expect(await startupScripts()).not.toContain("claude 'auth' 'login'");
      await open("login", "login");
      expect(await startupScripts()).toContain("claude 'auth' 'login'");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
