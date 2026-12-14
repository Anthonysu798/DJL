import { DEFAULT_SERVER_SETTINGS, ThreadId, type ProviderSessionStartInput } from "@djl/contracts";
import { Effect, Stream } from "effect";
import { describe, expect, it } from "vitest";
import { buildHarnessInvocation } from "../accounts";
import { ServerSettingsService } from "../../serverSettings";
import { makeConfiguredNativeAdapter } from "./layer";
import { nativeProfileOptions } from "./profile";
import { codexPermissions } from "./codex";
import type { NativeDriverFactory, NativeSink } from "./types";

const profileA = { binaryPath: "/custom/account-a/codex", homePath: "/custom/account-a/home" };
const profileB = { binaryPath: "/custom/account-b/codex", homePath: "/custom/account-b/home" };

describe("server-authoritative native runtime profiles", () => {
  it("uses the Accounts profile for discovery/chat and retains it through recovery after settings change", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const settings = yield* ServerSettingsService;
          const calls: ProviderSessionStartInput[] = [];
          const factory: NativeDriverFactory = async (input) => {
            calls.push(input);
            return {
              id: "native-session",
              send: async () => new Promise<void>(() => {}),
              close: () => {},
              interrupt: async () => {},
              models: async () => ({ models: [{ slug: "native", name: "Native" }] }),
            };
          };
          const adapter = yield* makeConfiguredNativeAdapter("codex", factory);
          const account = buildHarnessInvocation("codex", yield* settings.getSettings, {});
          yield* adapter.listModels!({ provider: "codex", cwd: "/tmp" });
          expect(calls[0]?.providerOptions?.codex).toEqual({
            binaryPath: account.binary,
            homePath: account.env.CODEX_HOME,
          });
          const threadId = ThreadId.makeUnsafe("configured-profile");
          const session = yield* adapter.startSession({
            threadId,
            cwd: "/tmp",
            runtimeMode: "full-access",
            approvalPolicy: "on-request",
            sandboxMode: "read-only",
          });
          expect(calls[1]?.providerOptions?.codex).toEqual(profileA);
          yield* settings.updateSettings({ providers: { codex: profileB } });
          yield* adapter.listModels!({ provider: "codex", cwd: "/tmp" });
          expect(calls[2]?.providerOptions?.codex).toEqual(profileB);
          yield* adapter.sendTurn({ threadId, input: "hello" });
          yield* adapter.interruptTurn(threadId);
          const restarted = yield* makeConfiguredNativeAdapter("codex", factory);
          yield* restarted.startSession({
            threadId,
            cwd: "/tmp",
            runtimeMode: "full-access",
            resumeCursor: JSON.parse(JSON.stringify(session.resumeCursor)),
          });
          expect(calls[3]?.providerOptions?.codex).toEqual(profileA);
          expect(codexPermissions(calls[3]!)).toEqual({
            approvalsReviewer: "user",
            approvalPolicy: "on-request",
            sandbox: "read-only",
          });
          yield* restarted.listModels!({ provider: "codex", cwd: "/tmp", ...profileA });
          expect(calls).toHaveLength(4); // The matching profile is reusable; account B was not reused.
        }),
      ).pipe(Effect.provide(ServerSettingsService.layerTest({ providers: { codex: profileA } }))),
    );
  });

  it("resolves configured Claude and Cursor paths without changing credential ownership", () => {
    const settings = {
      ...DEFAULT_SERVER_SETTINGS,
      providers: {
        ...DEFAULT_SERVER_SETTINGS.providers,
        claudeAgent: {
          ...DEFAULT_SERVER_SETTINGS.providers.claudeAgent,
          binaryPath: "/custom/claude",
        },
        cursor: {
          ...DEFAULT_SERVER_SETTINGS.providers.cursor,
          binaryPath: "/custom/cursor",
          apiEndpoint: "https://cursor.example",
        },
      },
    };
    expect(nativeProfileOptions("claudeAgent", settings)).toEqual({
      claudeAgent: { binaryPath: "/custom/claude" },
    });
    expect(nativeProfileOptions("cursor", settings)).toEqual({
      cursor: { binaryPath: "/custom/cursor", apiEndpoint: "https://cursor.example" },
    });
  });
});

describe("per-chat subscription accounts", () => {
  it("runs a chat in the account folder it chose, ignores client folders, and never resumes across accounts", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const calls: ProviderSessionStartInput[] = [];
          const factory: NativeDriverFactory = async (input) => {
            calls.push(input);
            return {
              id: `native-${calls.length}`,
              send: async () => new Promise<void>(() => {}),
              close: () => {},
              interrupt: async () => {},
              models: async () => ({ models: [{ slug: "native", name: "Native" }] }),
            };
          };
          const adapter = yield* makeConfiguredNativeAdapter("codex", factory);
          const threadId = ThreadId.makeUnsafe("chat-account");
          const work = yield* adapter.startSession({
            threadId,
            cwd: "/tmp",
            runtimeMode: "full-access",
            providerOptions: { codex: { cliAccountId: "codex-work", homePath: "/client/home" } },
          });
          expect(calls[0]?.providerOptions?.codex?.homePath).toBe("/accounts/work");
          yield* adapter.stopSession(threadId);

          // Same account: the saved session resumes.
          yield* adapter.startSession({
            threadId,
            cwd: "/tmp",
            runtimeMode: "full-access",
            resumeCursor: work.resumeCursor,
            providerOptions: { codex: { cliAccountId: "codex-work" } },
          });
          expect(calls[1]?.resumeCursor).toBeDefined();
          yield* adapter.stopSession(threadId);

          // Back to the normal sign-in: never the Work session. Codex cannot carry it over, so the
          // start reports the saved session unusable and the chat goes on with its transcript.
          const crossAccount = yield* adapter
            .startSession({
              threadId,
              cwd: "/tmp",
              runtimeMode: "full-access",
              resumeCursor: work.resumeCursor,
              providerOptions: { codex: { cliAccountId: "default" } },
            })
            .pipe(Effect.flip);
          expect(crossAccount._tag).toBe("UnusableSavedSessionError");
          expect(calls).toHaveLength(2);
          yield* adapter.startSession({
            threadId,
            cwd: "/tmp",
            runtimeMode: "full-access",
            providerOptions: { codex: { cliAccountId: "default" } },
          });
          expect(calls[2]?.resumeCursor).toBeUndefined();
          expect(calls[2]?.providerOptions?.codex?.homePath).toBe("/normal/codex");
        }),
      ).pipe(
        Effect.provide(
          ServerSettingsService.layerTest({
            providers: { codex: { homePath: "/normal/codex" } },
            cliAccounts: {
              accounts: [
                { id: "codex-work", provider: "codex", name: "Work", dir: "/accounts/work" },
              ],
            },
          }),
        ),
      ),
    );
  });

  it("resumes a Claude Code chat made under another sign-in in the account it runs on now", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const calls: ProviderSessionStartInput[] = [];
          const factory: NativeDriverFactory = async (input) => {
            calls.push(input);
            return {
              id: `native-${calls.length}`,
              send: async () => new Promise<void>(() => {}),
              close: () => {},
              interrupt: async () => {},
              models: async () => ({ models: [{ slug: "native", name: "Native" }] }),
            };
          };
          const adapter = yield* makeConfiguredNativeAdapter("claudeAgent", factory);
          // A chat brought in from the Claude Code CLI: its cursor names no account.
          yield* adapter.startSession({
            threadId: ThreadId.makeUnsafe("imported-claude"),
            cwd: "/tmp",
            runtimeMode: "full-access",
            resumeCursor: { nativeSessionId: "cli-session" },
            providerOptions: { claudeAgent: { cliAccountId: "claude-work" } },
          });
          // The Claude driver brings the session into the account's folder (claudeSessionFile).
          expect(calls[0]?.resumeCursor).toEqual({ nativeSessionId: "cli-session" });
          expect(calls[0]?.providerOptions?.claudeAgent?.configDir).toBe("/accounts/claude-work");
        }),
      ).pipe(
        Effect.provide(
          ServerSettingsService.layerTest({
            cliAccounts: {
              accounts: [
                {
                  id: "claude-work",
                  provider: "claudeAgent",
                  name: "Work",
                  dir: "/accounts/claude-work",
                },
              ],
            },
          }),
        ),
      ),
    );
  });

  it("tags each live limit reading with the account the chat runs on", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const sinks: NativeSink[] = [];
          const factory: NativeDriverFactory = async (_input, sink) => {
            sinks.push(sink);
            return {
              id: `native-${sinks.length}`,
              send: async () => new Promise<void>(() => {}),
              close: () => {},
              interrupt: async () => {},
              models: async () => ({ models: [] }),
            };
          };
          const adapter = yield* makeConfiguredNativeAdapter("codex", factory);
          const tagged: Array<string | undefined> = [];
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              if (event.type === "account.rate-limits.updated")
                tagged.push(event.payload.cliAccountId);
            }),
          ).pipe(Effect.forkChild);
          const chats = [
            // A chat that picked an account, one that follows the app-wide pick (Work), and
            // one that asked for the normal sign-in.
            { id: "picked", options: { codex: { cliAccountId: "codex-home" } } },
            { id: "app-wide", options: undefined },
            { id: "normal", options: { codex: { cliAccountId: "default" } } },
          ];
          for (const [index, chat] of chats.entries()) {
            const threadId = ThreadId.makeUnsafe(chat.id);
            yield* adapter.startSession({
              threadId,
              cwd: "/tmp",
              runtimeMode: "full-access",
              ...(chat.options ? { providerOptions: chat.options } : {}),
            });
            yield* adapter.sendTurn({ threadId, input: "hello" });
            sinks[index]!.emit({
              type: "account.rate-limits.updated",
              payload: { rateLimits: { rateLimits: { primary: { usedPercent: 10 } } } },
            });
          }
          yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 0)));
          expect(tagged).toEqual(["codex-home", "codex-work", "default"]);
        }),
      ).pipe(
        Effect.provide(
          ServerSettingsService.layerTest({
            providers: { codex: { homePath: "/normal/codex" } },
            cliAccounts: {
              accounts: [
                { id: "codex-work", provider: "codex", name: "Work", dir: "/accounts/work" },
                { id: "codex-home", provider: "codex", name: "Home", dir: "/accounts/home" },
              ],
              active: { codex: "codex-work" },
            },
          }),
        ),
      ),
    );
  });
});
