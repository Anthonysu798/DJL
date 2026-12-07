// FILE: OpenCodeTextGeneration.test.ts
// Purpose: Locks down OpenCode git text-generation behavior around server reuse,
// plain-text JSON parsing, and upstream structured-output failures.
// Depends on: OpenCodeTextGenerationServiceLive, OpenCodeRuntime, ServerConfig, TestClock.

import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import { Duration, Effect, Fiber, Layer } from "effect";
import { TestClock } from "effect/testing";
import { beforeEach, expect } from "vitest";

import { ServerConfig } from "../../config.ts";
import {
  OPENCODE_CLI_SPEC,
  OpenCodeRuntime,
  OpenCodeRuntimeError,
  type OpenCodeRuntimeShape,
} from "../../provider/opencodeRuntime.ts";
import { OpenCodeTextGeneration } from "../Services/TextGeneration.ts";
import { OpenCodeTextGenerationServiceLive } from "./OpenCodeTextGeneration.ts";

const runtimeMock = {
  state: {
    startCalls: [] as string[],
    startCwds: [] as Array<string | undefined>,
    sessionCreateInputs: [] as Array<Record<string, unknown>>,
    promptUrls: [] as string[],
    promptInputs: [] as Array<Record<string, unknown>>,
    authHeaders: [] as Array<string | null>,
    closeCalls: [] as string[],
    clientDirectories: [] as string[],
    abortCalls: [] as string[],
    deleteCalls: [] as string[],
    activePrompts: 0,
    maxActivePrompts: 0,
    createWaits: [] as Array<Promise<void>>,
    promptStartedResolvers: [] as Array<() => void>,
    promptWaits: [] as Array<Promise<void>>,
    promptResult: undefined as
      | { data?: { info?: { error?: unknown }; parts?: Array<{ type: string; text?: string }> } }
      | undefined,
  },
  reset() {
    this.state.startCalls.length = 0;
    this.state.startCwds.length = 0;
    this.state.sessionCreateInputs.length = 0;
    this.state.promptUrls.length = 0;
    this.state.promptInputs.length = 0;
    this.state.authHeaders.length = 0;
    this.state.closeCalls.length = 0;
    this.state.clientDirectories.length = 0;
    this.state.abortCalls.length = 0;
    this.state.deleteCalls.length = 0;
    this.state.activePrompts = 0;
    this.state.maxActivePrompts = 0;
    this.state.createWaits.length = 0;
    this.state.promptStartedResolvers.length = 0;
    this.state.promptWaits.length = 0;
    this.state.promptResult = undefined;
  },
};

const OpenCodeRuntimeTestDouble: OpenCodeRuntimeShape = {
  startOpenCodeServerProcess: () =>
    Effect.fail(
      new OpenCodeRuntimeError({
        operation: "startOpenCodeServerProcess",
        detail: "Text generation must borrow the shared server pool, not start its own server.",
        cause: null,
      }),
    ),
  connectToOpenCodeServer: ({ binaryPath, cwd, serverUrl }) =>
    Effect.gen(function* () {
      if (serverUrl) {
        return { url: serverUrl, exitCode: null, external: true };
      }
      const url = "http://127.0.0.1:4301";
      runtimeMock.state.startCalls.push(binaryPath);
      runtimeMock.state.startCwds.push(cwd);
      // Mirror the pool: the caller's scope releases its hold on the shared server.
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          runtimeMock.state.closeCalls.push(url);
        }),
      );
      return {
        url,
        exitCode: Effect.never,
        external: false,
        serverPassword: "managed-password-1",
      };
    }),
  runOpenCodeCommand: () =>
    Effect.fail(
      new OpenCodeRuntimeError({
        operation: "runOpenCodeCommand",
        detail: "OpenCodeRuntimeTestDouble.runOpenCodeCommand should not be used in this test",
        cause: null,
      }),
    ),
  createOpenCodeSdkClient: ({ baseUrl, directory, serverPassword }) => {
    runtimeMock.state.clientDirectories.push(directory);
    return {
      session: {
        abort: async ({ sessionID }: { sessionID: string }) => {
          runtimeMock.state.abortCalls.push(sessionID);
          return { data: true };
        },
        delete: async ({ sessionID }: { sessionID: string }) => {
          runtimeMock.state.deleteCalls.push(sessionID);
          return { data: true };
        },
        create: async (input: Record<string, unknown>) => {
          runtimeMock.state.sessionCreateInputs.push(input);
          const createWait = runtimeMock.state.createWaits.shift();
          if (createWait) {
            await createWait;
          }
          return { data: { id: `${baseUrl}/session` } };
        },
        prompt: async (input: Record<string, unknown>) => {
          runtimeMock.state.promptUrls.push(baseUrl);
          runtimeMock.state.promptInputs.push(input);
          runtimeMock.state.authHeaders.push(
            serverPassword ? `Basic ${btoa(`opencode:${serverPassword}`)}` : null,
          );
          runtimeMock.state.activePrompts += 1;
          runtimeMock.state.maxActivePrompts = Math.max(
            runtimeMock.state.maxActivePrompts,
            runtimeMock.state.activePrompts,
          );
          runtimeMock.state.promptStartedResolvers.shift()?.();
          const promptWait = runtimeMock.state.promptWaits.shift();
          if (promptWait) {
            await promptWait.finally(() => {
              runtimeMock.state.activePrompts -= 1;
            });
          } else {
            runtimeMock.state.activePrompts -= 1;
          }

          return (
            runtimeMock.state.promptResult ?? {
              data: {
                parts: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      subject: "Improve OpenCode reuse",
                      body: "Reuse one server for the full action.",
                    }),
                  },
                ],
              },
            }
          );
        },
      },
    } as unknown as ReturnType<OpenCodeRuntimeShape["createOpenCodeSdkClient"]>;
  },
  loadOpenCodeInventory: () =>
    Effect.fail(
      new OpenCodeRuntimeError({
        operation: "loadOpenCodeInventory",
        detail: "OpenCodeRuntimeTestDouble.loadOpenCodeInventory should not be used in this test",
        cause: null,
      }),
    ),
  listOpenCodeCliModels: () =>
    Effect.fail(
      new OpenCodeRuntimeError({
        operation: "listOpenCodeCliModels",
        detail: "OpenCodeRuntimeTestDouble.listOpenCodeCliModels should not be used in this test",
        cause: null,
      }),
    ),
  loadOpenCodeCredentialProviderIDs: () => Effect.succeed([]),
};

const DEFAULT_TEST_MODEL_SELECTION = {
  provider: "opencode" as const,
  model: "openai/gpt-5",
};

const OPENCODE_TEXT_GENERATION_TIMEOUT_MS = 180_000;

const OpenCodeTextGenerationServerConfigLayer = ServerConfig.layerTest(process.cwd(), {
  prefix: "djl-opencode-text-generation-test-",
});

const OpenCodeTextGenerationExistingServerConfigLayer = ServerConfig.layerTest(process.cwd(), {
  prefix: "djl-opencode-text-generation-existing-server-test-",
});

const OpenCodeTextGenerationTestLayer = Layer.mergeAll(
  NodeServices.layer,
  OpenCodeTextGenerationServiceLive.pipe(
    Layer.provide(OpenCodeTextGenerationServerConfigLayer),
    Layer.provide(Layer.succeed(OpenCodeRuntime, OpenCodeRuntimeTestDouble)),
    Layer.provide(NodeServices.layer),
  ),
);

const OpenCodeTextGenerationExistingServerTestLayer = Layer.mergeAll(
  NodeServices.layer,
  OpenCodeTextGenerationServiceLive.pipe(
    Layer.provide(OpenCodeTextGenerationExistingServerConfigLayer),
    Layer.provide(Layer.succeed(OpenCodeRuntime, OpenCodeRuntimeTestDouble)),
    Layer.provide(NodeServices.layer),
  ),
);

beforeEach(() => {
  runtimeMock.reset();
});

it.layer(OpenCodeTextGenerationTestLayer)("OpenCodeTextGenerationServiceLive", (it) => {
  it.effect("borrows the shared OpenCode server for each request and deletes its session", () =>
    Effect.gen(function* () {
      const textGeneration = yield* OpenCodeTextGeneration;

      yield* textGeneration.generateCommitMessage({
        cwd: process.cwd(),
        branch: "feature/opencode-reuse",
        stagedSummary: "M README.md",
        stagedPatch: "diff --git a/README.md b/README.md",
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });
      yield* textGeneration.generateCommitMessage({
        cwd: process.cwd(),
        branch: "feature/opencode-reuse",
        stagedSummary: "M README.md",
        stagedPatch: "diff --git a/README.md b/README.md",
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });

      expect(runtimeMock.state.startCalls).toEqual([
        OPENCODE_CLI_SPEC.defaultBinaryPath,
        OPENCODE_CLI_SPEC.defaultBinaryPath,
      ]);
      expect(runtimeMock.state.promptUrls).toEqual([
        "http://127.0.0.1:4301",
        "http://127.0.0.1:4301",
      ]);
      expect(runtimeMock.state.authHeaders).toEqual([
        `Basic ${btoa("opencode:managed-password-1")}`,
        `Basic ${btoa("opencode:managed-password-1")}`,
      ]);
      // Each request hands the server back to the pool, which owns idle shutdown.
      expect(runtimeMock.state.closeCalls).toEqual([
        "http://127.0.0.1:4301",
        "http://127.0.0.1:4301",
      ]);
      // One-off sessions must not pile up in the user's OpenCode session list.
      expect(runtimeMock.state.deleteCalls).toEqual([
        "http://127.0.0.1:4301/session",
        "http://127.0.0.1:4301/session",
      ]);
    }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect("connects with the request cwd and scopes the client to it", () =>
    Effect.gen(function* () {
      const textGeneration = yield* OpenCodeTextGeneration;
      const cwd = "/repo/with-local-opencode-config";

      yield* textGeneration.generateCommitMessage({
        cwd,
        branch: "feature/opencode-config",
        stagedSummary: "M README.md",
        stagedPatch: "diff --git a/README.md b/README.md",
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });

      expect(runtimeMock.state.startCalls).toEqual([OPENCODE_CLI_SPEC.defaultBinaryPath]);
      expect(runtimeMock.state.startCwds).toEqual([cwd]);
      expect(runtimeMock.state.clientDirectories).toEqual([cwd]);
    }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect("serves concurrent requests from different folders on the one shared server", () =>
    Effect.gen(function* () {
      const textGeneration = yield* OpenCodeTextGeneration;
      let releaseFirstPrompt!: () => void;
      const firstPromptStarted = new Promise<void>((resolve) => {
        runtimeMock.state.promptStartedResolvers.push(resolve);
      });
      runtimeMock.state.promptWaits.push(
        new Promise<void>((resolve) => {
          releaseFirstPrompt = resolve;
        }),
      );

      const firstFiber = yield* textGeneration
        .generateCommitMessage({
          cwd: "/repo/alpha",
          branch: "feature/opencode-alpha",
          stagedSummary: "M README.md",
          stagedPatch: "diff --git a/README.md b/README.md",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
        })
        .pipe(Effect.forkChild);

      yield* Effect.promise(() => firstPromptStarted);

      yield* textGeneration.generateCommitMessage({
        cwd: "/repo/beta",
        branch: "feature/opencode-beta",
        stagedSummary: "M README.md",
        stagedPatch: "diff --git a/README.md b/README.md",
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });

      releaseFirstPrompt();
      yield* Fiber.join(firstFiber);

      // Both requests held the pooled connection at the same time, each scoped to its own folder;
      // neither started a server of its own (the test double fails startOpenCodeServerProcess).
      expect(runtimeMock.state.maxActivePrompts).toBe(2);
      expect(runtimeMock.state.startCwds).toEqual(["/repo/alpha", "/repo/beta"]);
      expect(runtimeMock.state.clientDirectories).toEqual(["/repo/alpha", "/repo/beta"]);
      expect(runtimeMock.state.closeCalls).toHaveLength(2);
    }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect("gives up on a stuck request and stops its OpenCode session", () =>
    Effect.gen(function* () {
      const textGeneration = yield* OpenCodeTextGeneration;
      const promptStarted = new Promise<void>((resolve) => {
        runtimeMock.state.promptStartedResolvers.push(resolve);
      });
      // OpenCode keeps a session in "retry" (for example after a free-tier limit) and never
      // answers the prompt request.
      runtimeMock.state.promptWaits.push(new Promise<void>(() => {}));

      const fiber = yield* textGeneration
        .generateThreadTitle({
          cwd: "/repo/alpha",
          message: "Say hello",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
        })
        .pipe(Effect.flip, Effect.forkChild);
      yield* Effect.promise(() => promptStarted);
      yield* TestClock.adjust(Duration.millis(OPENCODE_TEXT_GENERATION_TIMEOUT_MS + 1));
      const error = yield* Fiber.join(fiber);
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 0)));

      expect(error.message).toContain("timed out");
      expect(runtimeMock.state.abortCalls).toEqual(["http://127.0.0.1:4301/session"]);
      expect(runtimeMock.state.deleteCalls).toEqual(["http://127.0.0.1:4301/session"]);
      expect(runtimeMock.state.closeCalls).toEqual(["http://127.0.0.1:4301"]);
    }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect(
    "does not send a prompt when the time limit runs out while the session is created",
    () =>
      Effect.gen(function* () {
        const textGeneration = yield* OpenCodeTextGeneration;
        let finishCreate!: () => void;
        runtimeMock.state.createWaits.push(
          new Promise<void>((resolve) => {
            finishCreate = resolve;
          }),
        );

        const fiber = yield* textGeneration
          .generateThreadTitle({
            cwd: "/repo/alpha",
            message: "Say hello",
            modelSelection: DEFAULT_TEST_MODEL_SELECTION,
          })
          .pipe(Effect.flip, Effect.forkChild);
        yield* Effect.yieldNow;
        yield* TestClock.adjust(Duration.millis(OPENCODE_TEXT_GENERATION_TIMEOUT_MS + 1));
        const error = yield* Fiber.join(fiber);
        finishCreate();
        yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 10)));

        expect(error.message).toContain("timed out");
        expect(runtimeMock.state.promptInputs).toEqual([]);
        expect(runtimeMock.state.abortCalls).toEqual(["http://127.0.0.1:4301/session"]);
        expect(runtimeMock.state.deleteCalls).toEqual(["http://127.0.0.1:4301/session"]);
      }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect("returns a typed empty-output error when OpenCode returns no text parts", () =>
    Effect.gen(function* () {
      runtimeMock.state.promptResult = { data: {} };
      const textGeneration = yield* OpenCodeTextGeneration;

      const error = yield* textGeneration
        .generateCommitMessage({
          cwd: process.cwd(),
          branch: "feature/opencode-reuse",
          stagedSummary: "M README.md",
          stagedPatch: "diff --git a/README.md b/README.md",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
        })
        .pipe(Effect.flip);

      expect(error.message).toContain("OpenCode returned empty output.");
    }),
  );

  it.effect("parses JSON returned inside plain text output", () =>
    Effect.gen(function* () {
      runtimeMock.state.promptResult = {
        data: {
          parts: [
            {
              type: "text",
              text: 'Here is the result:\n{"subject":"Tighten OpenCode parsing","body":"Handle JSON text output locally."}',
            },
          ],
        },
      };
      const textGeneration = yield* OpenCodeTextGeneration;

      const result = yield* textGeneration.generateCommitMessage({
        cwd: process.cwd(),
        branch: "feature/opencode-reuse",
        stagedSummary: "M README.md",
        stagedPatch: "diff --git a/README.md b/README.md",
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });

      expect(result).toEqual({
        subject: "Tighten OpenCode parsing",
        body: "Handle JSON text output locally.",
      });
    }),
  );

  it.effect("pins the selected OpenCode model on generated sessions", () =>
    Effect.gen(function* () {
      runtimeMock.state.promptResult = {
        data: {
          parts: [{ type: "text", text: JSON.stringify({ title: "Model check" }) }],
        },
      };
      const textGeneration = yield* OpenCodeTextGeneration;

      yield* textGeneration.generateThreadTitle({
        cwd: process.cwd(),
        message: "which model are you",
        modelSelection: {
          provider: "opencode",
          model: "opencode/big-pickle",
          options: {
            agent: "build",
            variant: "fast",
          },
        },
      });

      expect(runtimeMock.state.sessionCreateInputs[0]).toMatchObject({
        model: {
          providerID: "opencode",
          id: "big-pickle",
          variant: "fast",
        },
        agent: "build",
      });
    }),
  );

  it.effect("projects generic attachments into text-generation prompts", () =>
    Effect.gen(function* () {
      runtimeMock.state.promptResult = {
        data: {
          parts: [{ type: "text", text: JSON.stringify({ title: "Meeting recap" }) }],
        },
      };
      const textGeneration = yield* OpenCodeTextGeneration;

      yield* textGeneration.generateThreadTitle({
        cwd: process.cwd(),
        message: "summarize this",
        attachments: [
          {
            type: "file" as const,
            id: "thread-title-docx-00000000-0000-4000-8000-000000000001",
            name: "minutes.docx",
            mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            sizeBytes: 4_096,
          },
        ],
        modelSelection: DEFAULT_TEST_MODEL_SELECTION,
      });

      const parts = runtimeMock.state.promptInputs[0]?.parts as
        | Array<Record<string, unknown>>
        | undefined;
      expect(parts).toHaveLength(1);
      expect(parts?.[0]).toMatchObject({ type: "text" });
      expect(parts?.[0]?.text).toEqual(expect.stringContaining("<attached_files>"));
      expect(parts?.[0]?.text).toEqual(expect.stringContaining('"minutes.docx"'));
      expect(parts?.[0]?.text).toEqual(
        expect.stringContaining(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ),
      );
    }),
  );

  it.effect("surfaces the upstream structured-output error message", () =>
    Effect.gen(function* () {
      runtimeMock.state.promptResult = {
        data: {
          info: {
            error: {
              name: "StructuredOutputError",
              data: {
                message: "Model did not produce structured output",
                retries: 2,
              },
            },
          },
        },
      };
      const textGeneration = yield* OpenCodeTextGeneration;

      const error = yield* textGeneration
        .generateCommitMessage({
          cwd: process.cwd(),
          branch: "feature/opencode-reuse",
          stagedSummary: "M README.md",
          stagedPatch: "diff --git a/README.md b/README.md",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
        })
        .pipe(Effect.flip);

      expect(error.message).toContain("Model did not produce structured output");
    }),
  );
});

it.layer(OpenCodeTextGenerationExistingServerTestLayer)(
  "OpenCodeTextGenerationServiceLive with configured server URL",
  (it) => {
    it.effect("reuses a configured OpenCode server URL without spawning a server", () =>
      Effect.gen(function* () {
        const textGeneration = yield* OpenCodeTextGeneration;

        yield* textGeneration.generateCommitMessage({
          cwd: process.cwd(),
          branch: "feature/opencode-reuse",
          stagedSummary: "M README.md",
          stagedPatch: "diff --git a/README.md b/README.md",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
          providerOptions: {
            opencode: {
              serverUrl: "http://127.0.0.1:9999",
              serverPassword: "secret-password",
            },
          },
        });
        yield* textGeneration.generateCommitMessage({
          cwd: process.cwd(),
          branch: "feature/opencode-reuse",
          stagedSummary: "M README.md",
          stagedPatch: "diff --git a/README.md b/README.md",
          modelSelection: DEFAULT_TEST_MODEL_SELECTION,
          providerOptions: {
            opencode: {
              serverUrl: "http://127.0.0.1:9999",
              serverPassword: "secret-password",
            },
          },
        });

        expect(runtimeMock.state.startCalls).toEqual([]);
        expect(runtimeMock.state.promptUrls).toEqual([
          "http://127.0.0.1:9999",
          "http://127.0.0.1:9999",
        ]);
        expect(runtimeMock.state.authHeaders).toEqual([
          `Basic ${btoa("opencode:secret-password")}`,
          `Basic ${btoa("opencode:secret-password")}`,
        ]);
        expect(runtimeMock.state.closeCalls).toEqual([]);
      }).pipe(Effect.provide(TestClock.layer())),
    );
  },
);
