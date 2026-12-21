import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { Cause, Effect, Exit, Fiber, Stream } from "effect";
import { ApprovalRequestId, ThreadId, type ProviderRuntimeEvent } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import { isUnusableSavedSessionError } from "../../provider/savedSession";
import { makeNativeAdapter } from "./adapter";
import { codexPermissions } from "./codex";
import { isLocalHarness, isNativeProvider } from "./types";
import type { NativeDriverFactory, NativeProvider, NativeSink, NativeTurn } from "./types";

const threadId = ThreadId.makeUnsafe("native-test");
const start = { threadId, cwd: "/tmp", runtimeMode: "approval-required" as const };
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

const resumeFactory = async (input: Parameters<import("./types").NativeDriverFactory>[0]) => ({
  id: input.resumeCursor
    ? (input.resumeCursor as { nativeSessionId: string }).nativeSessionId
    : "persisted-native-session",
  send: async () => new Promise<void>(() => {}),
  interrupt: async () => {},
  close: () => {},
  models: async () => ({ models: [] }),
});

describe("fresh native adapter lifecycle", () => {
  it("steers Codex on the existing canonical turn without a second send or start event", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const sent: unknown[] = [],
            steered: unknown[] = [],
            events: ProviderRuntimeEvent[] = [];
          let release!: () => void;
          const adapter = yield* makeNativeAdapter("codex", async () => ({
            id: "steer-session",
            send: (input) => {
              sent.push(input);
              return new Promise<void>((resolve) => {
                release = resolve;
              });
            },
            steer: async (input) => {
              steered.push(input);
            },
            interrupt: async () => {},
            close: () => {},
            models: async () => ({ models: [] }),
          }));
          expect(adapter.capabilities.supportsTurnSteering).toBe(true);
          expect(adapter.steerTurn).toBeTypeOf("function");
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.startSession(start);
          const running = yield* adapter.sendTurn({ threadId, input: "original" });
          for (const invalid of [
            { input: "" },
            {
              input: "image",
              attachments: [
                {
                  type: "image" as const,
                  id: "qa-image",
                  name: "qa.png",
                  mimeType: "image/png",
                  sizeBytes: 1,
                },
              ],
            },
            { input: "foreign", modelSelection: { provider: "grok" as const, model: "other" } },
            { input: "plan", interactionMode: "plan" as const },
          ]) {
            expect((yield* Effect.exit(adapter.steerTurn!({ threadId, ...invalid })))._tag).toBe(
              "Failure",
            );
          }
          expect(steered).toHaveLength(0);
          const result = yield* adapter.steerTurn!({ threadId, input: "redirect" });
          expect(result.turnId).toBe(running.turnId);
          expect(sent).toHaveLength(1);
          expect(steered).toEqual([{ threadId, input: "redirect" }]);
          yield* Effect.promise(tick);
          expect(events.filter((event) => event.type === "turn.started")).toHaveLength(1);
          expect((yield* adapter.listSessions())[0]?.activeTurnId).toBe(running.turnId);
          release();
          yield* Effect.promise(tick);
          const failure = yield* Effect.exit(adapter.steerTurn!({ threadId, input: "late" }));
          expect(failure._tag).toBe("Failure");
          expect(steered).toHaveLength(1);
        }),
      ),
    );
  });

  it("steers Claude into its running turn, and starts a turn when none is running", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const sent: string[] = [],
            steered: string[] = [];
          let release!: () => void;
          const adapter = yield* makeNativeAdapter("claudeAgent", async () => ({
            id: "claude-steer-session",
            send: (input) => {
              sent.push(input.input!);
              return new Promise<void>((resolve) => {
                release = resolve;
              });
            },
            steer: async (input) => {
              steered.push(input.input!);
              return true;
            },
            interrupt: async () => {},
            close: () => {},
            models: async () => ({ models: [] }),
          }));
          expect(adapter.capabilities.supportsTurnSteering).toBe(true);
          yield* adapter.startSession(start);
          const running = yield* adapter.sendTurn({ threadId, input: "original" });
          const result = yield* adapter.steerTurn!({ threadId, input: "also this" });
          expect(result.turnId).toBe(running.turnId);
          expect(sent).toEqual(["original"]);
          expect(steered).toEqual(["also this"]);
          release();
          yield* Effect.promise(tick);
          const next = yield* adapter.steerTurn!({ threadId, input: "after it ended" });
          expect(next.turnId).not.toBe(running.turnId);
          expect(sent).toEqual(["original", "after it ended"]);
          expect(steered).toEqual(["also this"]);
        }),
      ),
    );
  });

  it("does not advertise steering for other native providers", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter("djlCloud", resumeFactory);
          expect(adapter.capabilities.supportsTurnSteering).toBe(false);
          expect(adapter.steerTurn).toBeUndefined();
        }),
      ),
    );
  });

  it("starts hosted DJL Cloud chat without a local project folder", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter("djlCloud", resumeFactory);
          const session = yield* adapter.startSession({
            threadId,
            runtimeMode: "approval-required",
            modelSelection: { provider: "djlCloud", model: "cloud-live" },
          });
          expect(session.provider).toBe("djlCloud");
          yield* adapter.stopSession(threadId);
        }),
      ),
    );
  });
  it("starts Local chat without a project folder", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter("localChat", resumeFactory);
          const session = yield* adapter.startSession({
            threadId,
            runtimeMode: "approval-required",
            modelSelection: { provider: "localChat", model: "ollama/qwen3:0.6b" },
          });
          expect(session.provider).toBe("localChat");
          yield* adapter.stopSession(threadId);
        }),
      ),
    );
  });

  it("treats Local chat as a native provider that opens no files", () => {
    expect(isNativeProvider("localChat")).toBe(true);
    expect(isLocalHarness("localChat")).toBe(false);
  });
  it("preserves explicit restrictive Codex policies through serialized cursor recovery", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const calls: Parameters<NativeDriverFactory>[0][] = [];
          const factory: NativeDriverFactory = async (input) => {
            calls.push(input);
            return resumeFactory(input);
          };
          const original = yield* makeNativeAdapter("codex", factory);
          const saved = yield* original.startSession({
            ...start,
            runtimeMode: "full-access",
            sandboxMode: "read-only",
            approvalPolicy: "on-request",
          });
          yield* original.sendTurn({ threadId, input: "read" });
          yield* original.interruptTurn(threadId);
          const restarted = yield* makeNativeAdapter("codex", factory);
          const restored = yield* restarted.startSession({
            ...start,
            runtimeMode: "full-access",
            resumeCursor: JSON.parse(JSON.stringify(saved.resumeCursor)),
          });
          expect(codexPermissions(calls[1]!)).toEqual({
            approvalsReviewer: "user",
            sandbox: "read-only",
            approvalPolicy: "on-request",
          });
          expect(restored.resumeCursor).toEqual({
            nativeSessionId: "persisted-native-session",
            sandboxMode: "read-only",
            approvalPolicy: "on-request",
          });
        }),
      ),
    );
  });

  it("restores the saved provider cursor in a fresh adapter after interrupt or restart", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const original = yield* makeNativeAdapter("codex", resumeFactory);
          const saved = yield* original.startSession(start);
          yield* original.sendTurn({ threadId, input: "hello" });
          yield* original.interruptTurn(threadId);
          expect(yield* original.hasSession(threadId)).toBe(false);
          const restarted = yield* makeNativeAdapter("codex", resumeFactory);
          const restored = yield* restarted.startSession({
            ...start,
            resumeCursor: saved.resumeCursor,
          });
          expect(restored.resumeCursor).toEqual({ nativeSessionId: "persisted-native-session" });
          expect(restored.status).toBe("ready");
        }),
      ),
    );
  });

  it("starts fresh when the saved cursor was cleared to null", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter("claudeAgent", resumeFactory);
          const session = yield* adapter.startSession({ ...start, resumeCursor: null });
          expect(session.status).toBe("ready");
          expect(session.resumeCursor).toEqual({ nativeSessionId: "persisted-native-session" });
        }),
      ),
    );
  });

  it("reports a saved cursor it cannot read as unusable saved state, without starting the CLI", async () => {
    // Garbage text, a cursor from the old Claude adapter, and an empty session id.
    for (const resumeCursor of [
      "{not json",
      42,
      { threadId: "thread-1", resume: "b469168a", resumeSessionAt: "msg-1", turnCount: 3 },
      { nativeSessionId: "" },
    ]) {
      let started = 0;
      const exit = await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const adapter = yield* makeNativeAdapter("claudeAgent", async (input) => {
              started += 1;
              return resumeFactory(input);
            });
            return yield* Effect.exit(adapter.startSession({ ...start, resumeCursor }));
          }),
        ),
      );
      expect(Exit.isFailure(exit) && isUnusableSavedSessionError(Cause.squash(exit.cause))).toBe(
        true,
      );
      expect(started).toBe(0);
    }
  });

  it("replaces a live session when the chat is restarted, without announcing an exit", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const closed: string[] = [];
          const events: ProviderRuntimeEvent[] = [];
          let started = 0;
          const adapter = yield* makeNativeAdapter("claudeAgent", async () => {
            const id = `native-${(started += 1)}`;
            return {
              id,
              send: async () => {},
              interrupt: async () => {},
              close: () => {
                closed.push(id);
              },
              models: async () => ({ models: [] }),
            };
          });
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.startSession(start);
          // A permission-mode change restarts the chat while its session is still alive.
          const restarted = yield* adapter.startSession({ ...start, runtimeMode: "full-access" });
          yield* Effect.promise(tick);
          expect(restarted.runtimeMode).toBe("full-access");
          expect(closed).toEqual(["native-1"]);
          expect(yield* adapter.listSessions()).toHaveLength(1);
          expect(events.some((event) => event.type === "session.exited")).toBe(false);
          // The replacement must still take a turn: the retired session may not delete it.
          yield* adapter.sendTurn({ threadId, input: "hello" });
        }),
      ),
    );
  });

  describe("attachments", () => {
    const imageId = "native-test-11111111-1111-4111-8111-111111111111";
    const fileId = "native-test-22222222-2222-4222-8222-222222222222";
    const image = {
      type: "image" as const,
      id: imageId as never,
      name: "screen.png",
      mimeType: "image/png",
      sizeBytes: 3,
    };
    const file = {
      type: "file" as const,
      id: fileId as never,
      name: "notes.v2.md",
      mimeType: "text/markdown",
      sizeBytes: 5,
    };
    const scenario = async (
      provider: NativeProvider,
      attachments: ReadonlyArray<unknown>,
      saved: Record<string, Buffer> = {},
    ) => {
      const attachmentsDir = mkdtempSync(join(tmpdir(), "djl-native-attachments-"));
      writeFileSync(join(attachmentsDir, `${imageId}.png`), "png");
      writeFileSync(join(attachmentsDir, `${fileId}.md`), "notes");
      for (const [name, bytes] of Object.entries(saved))
        writeFileSync(join(attachmentsDir, name), bytes);
      const sent: NativeTurn[] = [];
      const extracted: string[] = [];
      await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const adapter = yield* makeNativeAdapter(
              provider,
              async () => ({
                id: "native",
                send: async (turn) => {
                  sent.push(turn);
                  // Read now: the extracted text lives only as long as the adapter.
                  for (const file of turn.files ?? [])
                    if (file.textPath) extracted.push(readFileSync(file.textPath, "utf8"));
                },
                interrupt: async () => {},
                close: () => {},
                models: async () => ({ models: [] }),
              }),
              undefined,
              undefined,
              undefined,
              attachmentsDir,
            );
            yield* adapter.startSession(start);
            yield* adapter.sendTurn({
              threadId,
              input: "what is this?",
              attachments: attachments as never,
            });
            yield* Effect.promise(tick);
          }),
        ),
      );
      return { sent, attachmentsDir, extracted };
    };

    it("lists every attachment's saved path and hands images to the driver", async () => {
      const { sent, attachmentsDir } = await scenario("claudeAgent", [image, file]);
      expect(sent).toHaveLength(1);
      const imagePath = join(attachmentsDir, `${imageId}.png`);
      expect(sent[0]!.input).toMatch(/^what is this\?\n\n<attached_files>/);
      expect(sent[0]!.input).toContain(`"screen.png" - image/png - 3 B - ${imagePath}`);
      expect(sent[0]!.input).toContain(join(attachmentsDir, `${fileId}.md`));
      expect(sent[0]!.files).toEqual([
        { path: imagePath, name: "screen.png", mimeType: "image/png", sizeBytes: 3, image: true },
        {
          path: join(attachmentsDir, `${fileId}.md`),
          name: "notes.v2.md",
          mimeType: "text/markdown",
          sizeBytes: 5,
          image: false,
        },
      ]);
    });

    it("adds the text of an Office file beside its path, for runtimes that cannot open one", async () => {
      // A one-entry stored ZIP is the smallest valid .docx body.
      const name = Buffer.from("word/document.xml");
      const data = Buffer.from(
        "<w:document><w:body><w:p><w:r><w:t>Quarterly revenue rose</w:t></w:r></w:p></w:body></w:document>",
      );
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4);
      local.writeUInt32LE(crc32(data) >>> 0, 14);
      local.writeUInt32LE(data.byteLength, 18);
      local.writeUInt32LE(data.byteLength, 22);
      local.writeUInt16LE(name.byteLength, 26);
      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(20, 4);
      central.writeUInt16LE(20, 6);
      central.writeUInt32LE(crc32(data) >>> 0, 16);
      central.writeUInt32LE(data.byteLength, 20);
      central.writeUInt32LE(data.byteLength, 24);
      central.writeUInt16LE(name.byteLength, 28);
      const end = Buffer.alloc(22);
      end.writeUInt32LE(0x06054b50, 0);
      end.writeUInt16LE(1, 8);
      end.writeUInt16LE(1, 10);
      end.writeUInt32LE(central.byteLength + name.byteLength, 12);
      end.writeUInt32LE(local.byteLength + name.byteLength + data.byteLength, 16);
      const docx = Buffer.concat([local, name, data, central, name, end]);
      const docxId = "native-test-44444444-4444-4444-8444-444444444444";
      const { sent, attachmentsDir, extracted } = await scenario(
        "codex",
        [
          {
            type: "file",
            id: docxId,
            name: "report.docx",
            mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            sizeBytes: docx.byteLength,
          },
        ],
        { [`${docxId}.docx`]: docx },
      );
      const report = sent[0]!.files![0]!;
      expect(report.path).toBe(join(attachmentsDir, `${docxId}.docx`));
      expect(extracted.join()).toContain("Quarterly revenue rose");
      expect(sent[0]!.input).toContain(`${report.path} (text extracted to ${report.textPath})`);
    });

    it("leaves a group turn alone, because the group lists the paths for its members", async () => {
      const { sent } = await scenario("group", [image]);
      expect(sent[0]!.input).toBe("what is this?");
      expect(sent[0]!.files).toBeUndefined();
    });

    it("stops with a readable reason when a file is gone or the model cannot see images", async () => {
      await expect(
        scenario("claudeAgent", [
          { ...image, id: "native-test-33333333-3333-4333-8333-333333333333" },
        ]),
      ).rejects.toThrow("'screen.png' is no longer available");
      await expect(scenario("deepseek", [image])).rejects.toThrow("cannot read images");
      await expect(scenario("djlCloud", [file])).rejects.toThrow("cannot open attached files");
      await expect(scenario("localChat", [file])).rejects.toThrow(
        "Local models cannot open attached files or images",
      );
      await expect(scenario("localChat", [image])).rejects.toThrow(
        "Local models cannot open attached files or images",
      );
    });
  });

  it("streams canonical events, rejects overlapping turns and scopes approvals to the task", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let sink!: NativeSink;
          let resolveTurn!: () => void;
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("codex", async (_input, value) => {
            sink = value;
            return {
              id: "official-session",
              send: () =>
                new Promise<void>((resolve) => {
                  resolveTurn = resolve;
                }),
              interrupt: async () => {},
              close: () => {},
              models: async () => ({ models: [] }),
            };
          });
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* Effect.promise(async () => {
            const session = await Effect.runPromise(adapter.startSession(start));
            expect(session.resumeCursor).toEqual({ nativeSessionId: "official-session" });
            await Effect.runPromise(adapter.sendTurn({ threadId, input: "Hello" }));
            await expect(
              Effect.runPromise(adapter.sendTurn({ threadId, input: "Another" })),
            ).rejects.toThrow("already running");
            sink.emit({
              type: "content.delta",
              itemId: "text",
              payload: { streamKind: "assistant_text", delta: "Hello back" },
            });
            let answered = false;
            const approval = sink
              .request("command_execution_approval", { command: "echo hello" })
              .then((answer) => {
                answered = true;
                return answer;
              });
            await tick();
            expect(answered).toBe(false);
            const request = events.find((event) => event.type === "request.opened")!;
            await expect(
              Effect.runPromise(
                adapter.respondToRequest(
                  ThreadId.makeUnsafe("wrong-task"),
                  ApprovalRequestId.makeUnsafe(request.requestId!),
                  "accept",
                ),
              ),
            ).rejects.toThrow("No active");
            await Effect.runPromise(
              adapter.respondToRequest(
                threadId,
                ApprovalRequestId.makeUnsafe(request.requestId!),
                "decline",
              ),
            );
            expect(await approval).toBe("decline");
            await expect(
              Effect.runPromise(
                adapter.respondToRequest(
                  threadId,
                  ApprovalRequestId.makeUnsafe(request.requestId!),
                  "accept",
                ),
              ),
            ).rejects.toThrow("expired");
            resolveTurn();
            await tick();
            expect(
              events.some(
                (event) => event.type === "content.delta" && event.payload.delta === "Hello back",
              ),
            ).toBe(true);
            expect(events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
          });
        }),
      ),
    );
  });

  it("interrupts, cancels pending permission and disposes a session exactly once", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let sink!: NativeSink;
          let stopped = 0;
          let interrupted = 0;
          const adapter = yield* makeNativeAdapter("cursor", async (_input, value) => {
            sink = value;
            return {
              id: "cursor-session",
              send: async () => new Promise<void>(() => {}),
              interrupt: async () => {
                interrupted++;
              },
              close: () => {
                stopped++;
              },
              models: async () => ({ models: [] }),
            };
          });
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "Edit file" });
          const approval = sink.request("file_change_approval", {});
          yield* adapter.interruptTurn(threadId);
          expect(yield* Effect.promise(() => approval)).toBe("cancel");
          expect(yield* adapter.hasSession(threadId)).toBe(false);
          yield* adapter.stopAll();
          expect(interrupted).toBe(1);
          expect(stopped).toBe(1);
        }),
      ),
    );
  });

  it("stops a Claude turn without closing its CLI, and falls back to closing it if stuck", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let stopped = 0;
          let stuck = false;
          const adapter = yield* makeNativeAdapter("claudeAgent", async () => ({
            id: "claude-session",
            send: async () => new Promise<void>(() => {}),
            interrupt: async () => {
              if (stuck) throw new Error("Native runtime request timed out");
            },
            close: () => {
              stopped++;
            },
            models: async () => ({ models: [] }),
          }));
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "work" });
          yield* adapter.interruptTurn(threadId);
          expect(yield* adapter.hasSession(threadId)).toBe(true);
          expect(stopped).toBe(0);
          yield* adapter.sendTurn({ threadId, input: "next" });
          stuck = true;
          yield* adapter.interruptTurn(threadId);
          expect(yield* adapter.hasSession(threadId)).toBe(false);
          expect(stopped).toBe(1);
        }),
      ),
    );
  });

  it("fails closed for native startup errors, unsupported inputs and expired approvals", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter("claudeAgent", async () => {
            throw new Error("Login required in official runtime");
          });
          yield* Effect.promise(async () => {
            await expect(
              Effect.runPromise(adapter.startSession({ ...start, cwd: "relative" })),
            ).rejects.toThrow("absolute project directory");
            await expect(
              Effect.runPromise(
                adapter.startSession({ ...start, cwd: "/tmp/djl-missing-workspace-" + Date.now() }),
              ),
            ).rejects.toThrow("Working folder is unavailable");
            await expect(Effect.runPromise(adapter.startSession(start))).rejects.toThrow(
              "Login required",
            );
            expect(await Effect.runPromise(adapter.hasSession(threadId))).toBe(false);
            await expect(Effect.runPromise(adapter.rollbackThread(threadId, 1))).rejects.toThrow(
              "not supported",
            );
          });
        }),
      ),
    );
  });

  it("lists plan models and refuses to switch a running chat to another backend", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const started: string[] = [];
          const factory: NativeDriverFactory = async (input) => {
            started.push(input.modelSelection?.model ?? "");
            return {
              ...(await resumeFactory(input)),
              send: async () => {},
              models: async () => ({ models: [{ slug: "claude-sonnet-4-6", name: "Sonnet" }] }),
            };
          };
          const adapter = yield* makeNativeAdapter(
            "claudeAgent",
            factory,
            async () => ({}),
            async () => [
              {
                slug: "plan/zai-coding-plan/glm-5.3",
                name: "GLM-5.3",
                upstreamProviderName: "Z.AI Coding Plan",
              },
            ],
          );
          const listed = yield* adapter.listModels!({ provider: "claudeAgent", cwd: "/tmp" });
          expect(listed.models.map((model) => model.slug)).toEqual([
            "claude-sonnet-4-6",
            "plan/zai-coding-plan/glm-5.3",
          ]);

          yield* adapter.startSession({
            ...start,
            modelSelection: { provider: "claudeAgent", model: "plan/zai-coding-plan/glm-5.3" },
          });
          const sameBackend = yield* adapter
            .sendTurn({
              threadId,
              input: "hi",
              modelSelection: {
                provider: "claudeAgent",
                model: "plan/zai-coding-plan/glm-5.3-flash",
              },
            })
            .pipe(Effect.result);
          expect(sameBackend._tag).toBe("Success");
          yield* Effect.promise(tick);
          const switched = yield* adapter
            .sendTurn({
              threadId,
              input: "hi",
              modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" },
            })
            .pipe(Effect.flip);
          expect(switched.message).toContain("Start a new chat to use the default provider");
          const sessions = yield* adapter.listSessions();
          const cursor = sessions[0]?.resumeCursor as { modelBackend?: string };
          expect(cursor.modelBackend).toBe("plan:zai-coding-plan");
          yield* adapter.stopSession(threadId);

          const resumed = yield* adapter
            .startSession({
              ...start,
              resumeCursor: cursor,
              modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" },
            })
            .pipe(Effect.flip);
          expect(resumed.message).toContain("This chat runs on Z.AI Coding Plan");
          // The first, model-less start is listModels' discovery driver.
          expect(started.filter(Boolean)).toEqual(["plan/zai-coding-plan/glm-5.3"]);
        }),
      ),
    );
  });

  it("sends a Claude Code or Codex chat that used a local model to Local chat", async () => {
    const message = "This chat used a local model. Continue in a new Local chat.";
    for (const provider of ["claudeAgent", "codex"] as const) {
      await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const started: string[] = [];
            const adapter = yield* makeNativeAdapter(provider, async (input) => {
              started.push(input.modelSelection?.model ?? "");
              return resumeFactory(input);
            });
            const localStart = yield* adapter
              .startSession({ ...start, modelSelection: { provider, model: "ollama/llama3.2" } })
              .pipe(Effect.flip);
            expect(localStart.message).toContain(message);
            for (const modelSelection of [
              undefined,
              { provider, model: provider === "codex" ? "gpt-5.5" : "claude-sonnet-4-6" },
            ]) {
              const resumed = yield* adapter
                .startSession({
                  ...start,
                  resumeCursor: { nativeSessionId: "old-local", modelBackend: "ollama" },
                  ...(modelSelection ? { modelSelection } : {}),
                })
                .pipe(Effect.flip);
              expect(resumed.message).toContain(message);
            }
            expect(started).toEqual([]);
            yield* adapter.startSession(start);
            const switched = yield* adapter
              .sendTurn({
                threadId,
                input: "hi",
                modelSelection: { provider, model: "ollama/llama3.2" },
              })
              .pipe(Effect.flip);
            expect(switched.message).toContain(message);
          }),
        ),
      );
    }
  });

  it("still lists plan models when the signed-out harness cannot list its own", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const adapter = yield* makeNativeAdapter(
            "claudeAgent",
            async () => {
              throw new Error("Not logged in");
            },
            async () => ({}),
            async () => [{ slug: "plan/zai-coding-plan/glm-5.3", name: "GLM-5.3" }],
          );
          const listed = yield* adapter.listModels!({ provider: "claudeAgent", cwd: "/tmp" });
          expect(listed.models.map((model) => model.slug)).toEqual([
            "plan/zai-coding-plan/glm-5.3",
          ]);
          const plain = yield* makeNativeAdapter("claudeAgent", async () => {
            throw new Error("Not logged in");
          });
          const failure = yield* plain.listModels!({ provider: "claudeAgent", cwd: "/tmp" }).pipe(
            Effect.flip,
          );
          expect(failure.message).toContain("Not logged in");
        }),
      ),
    );
  });
});

describe("provider /goal on the native adapter", () => {
  const collect = (adapter: { streamEvents: Stream.Stream<ProviderRuntimeEvent> }) =>
    Effect.gen(function* () {
      const events: ProviderRuntimeEvent[] = [];
      yield* Stream.runForEach(adapter.streamEvents, (event) =>
        Effect.sync(() => {
          events.push(event);
        }),
      ).pipe(Effect.forkChild);
      return events;
    });

  it("shows turns the CLI starts itself, keeps the session, and starts a queued one after DJL's turn", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let sink!: NativeSink;
          let release!: () => void;
          const adapter = yield* makeNativeAdapter("codex", async (_input, nativeSink) => {
            sink = nativeSink;
            return {
              id: "goal-session",
              send: () =>
                new Promise<void>((resolve) => {
                  release = resolve;
                }),
              interrupt: async () => {},
              close: () => {},
              models: async () => ({ models: [] }),
            };
          });
          const events = yield* collect(adapter);
          yield* adapter.startSession(start);
          const own = yield* adapter.sendTurn({ threadId, input: "/goal ship it" });
          // Codex starts its continuation before DJL's turn has finished settling.
          release();
          sink.providerTurnStarted!();
          yield* Effect.promise(tick);
          const continuation = (yield* adapter.listSessions())[0]?.activeTurnId;
          expect(continuation).toBeDefined();
          expect(continuation).not.toBe(own.turnId);
          sink.emit({
            type: "content.delta",
            itemId: "a",
            payload: { streamKind: "assistant_text", delta: "more" },
          });
          let approved: unknown;
          void sink.request("command_execution_approval", { command: "ls" }).then((answer) => {
            approved = answer;
          });
          yield* Effect.promise(tick);
          const opened = events.find((event) => event.type === "request.opened");
          expect(opened?.turnId).toBe(continuation);
          yield* adapter.respondToRequest(
            threadId,
            ApprovalRequestId.makeUnsafe(String(opened?.requestId)),
            "accept",
          );
          yield* Effect.promise(tick);
          expect(approved).toBe("accept");
          sink.providerTurnCompleted!("failed", "usage limit");
          yield* Effect.promise(tick);
          const session = (yield* adapter.listSessions())[0];
          expect(session?.activeTurnId).toBeUndefined();
          expect(session?.status).toBe("error");
          expect(yield* adapter.hasSession(threadId)).toBe(true);
          expect(events.filter((event) => event.type === "turn.started")).toHaveLength(2);
          expect(
            events
              .filter((event) => event.type === "turn.completed")
              .map((event) => [event.turnId, (event.payload as { state: string }).state]),
          ).toEqual([
            [own.turnId, "completed"],
            [continuation, "failed"],
          ]);
          expect(events.some((event) => event.type === "session.exited")).toBe(false);
        }),
      ),
    );
  });

  it("runs /goal beside a running turn, steers a message into the CLI's own turn, and says a stopped goal ended", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let sink!: NativeSink;
          const commands: unknown[] = [];
          const steered: unknown[] = [];
          const adapter = yield* makeNativeAdapter("codex", async (_input, nativeSink) => {
            sink = nativeSink;
            return {
              id: "goal-session",
              send: () => new Promise<void>(() => {}),
              steer: async (input) => {
                steered.push(input.input);
              },
              command: async (command) => {
                commands.push(command);
              },
              interrupt: async () => {},
              close: () => {},
              models: async () => ({ models: [] }),
            };
          });
          expect(adapter.capabilities.nativeTurnCommands).toEqual(["goal"]);
          const events = yield* collect(adapter);
          yield* adapter.startSession(start);
          sink.emitThreadEvent!({
            type: "thread.goal.updated",
            payload: { status: "active", objective: "ship it" },
          });
          sink.providerTurnStarted!();
          const running = (yield* adapter.listSessions())[0]!.activeTurnId!;
          const paused = yield* adapter.sendTurn({
            threadId,
            input: "/goal pause",
            nativeCommand: { name: "goal", args: "pause" },
          });
          expect(paused.turnId).toBe(running);
          expect(commands).toEqual([{ name: "goal", args: "pause" }]);
          const steer = yield* adapter.sendTurn({ threadId, input: "also check the docs" });
          expect(steer.turnId).toBe(running);
          expect(steered).toEqual(["also check the docs"]);
          yield* adapter.stopSession(threadId);
          yield* Effect.promise(tick);
          const goals = events.filter((event) => event.type === "thread.goal.updated");
          expect(goals.map((event) => (event.payload as { status: string }).status)).toEqual([
            "active",
            "ended",
          ]);
          expect(goals[1]?.payload).toMatchObject({ objective: "ship it" });
        }),
      ),
    );
  });

  it("offers only /goal from the CLI's commands, caches it per folder, and answers for a live chat", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let started = 0;
          const adapter = yield* makeNativeAdapter("claudeAgent", async () => {
            started += 1;
            return {
              id: `commands-${started}`,
              send: () => new Promise<void>(() => {}),
              interrupt: async () => {},
              close: () => {},
              models: async () => ({ models: [] }),
              commands: async () => [
                { name: "goal", description: "Set a goal" },
                { name: "review", description: "Review" },
              ],
            };
          });
          expect(
            (yield* adapter.getComposerCapabilities!()).supportsNativeSlashCommandDiscovery,
          ).toBe(true);
          const first = yield* adapter.listCommands!({ provider: "claudeAgent", cwd: "/tmp" });
          expect(first).toEqual({
            commands: [{ name: "goal", description: "Set a goal" }],
            source: "claudeAgent.native",
            cached: false,
          });
          expect(
            (yield* adapter.listCommands!({ provider: "claudeAgent", cwd: "/tmp" })).cached,
          ).toBe(true);
          expect(started).toBe(1);
          yield* adapter.listCommands!({ provider: "claudeAgent", cwd: "/tmp", forceReload: true });
          expect(started).toBe(2);
          yield* adapter.startSession(start);
          const live = yield* adapter.listCommands!({
            provider: "claudeAgent",
            cwd: "/tmp",
            threadId,
          });
          expect(live.cached).toBe(false);
          expect(started).toBe(3);
          const none = yield* makeNativeAdapter("gemini", resumeFactory);
          expect((yield* none.listCommands!({ provider: "gemini", cwd: "/tmp" })).commands).toEqual(
            [],
          );
          expect(none.capabilities.supportsNativeSlashCommandDiscovery).toBe(false);
          expect(
            (yield* Effect.exit(
              none.sendTurn({
                threadId,
                input: "/goal x",
                nativeCommand: { name: "goal", args: "x" },
              }),
            ))._tag,
          ).toBe("Failure");
        }),
      ),
    );
  });

  it("does not let a late result complete a turn that began after it", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          let sink!: NativeSink;
          const releases: Array<() => void> = [];
          const adapter = yield* makeNativeAdapter("codex", async (_input, nativeSink) => {
            sink = nativeSink;
            return {
              id: "late-session",
              send: () =>
                new Promise<void>((resolve) => {
                  releases.push(resolve);
                }),
              interrupt: async () => {},
              close: () => {},
              models: async () => ({ models: [] }),
            };
          });
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "first" });
          sink.emit({ type: "turn.completed", payload: { state: "interrupted" } });
          yield* Effect.promise(tick);
          const second = yield* adapter.sendTurn({ threadId, input: "second" });
          releases[0]!();
          yield* Effect.promise(tick);
          expect((yield* adapter.listSessions())[0]?.activeTurnId).toBe(second.turnId);
        }),
      ),
    );
  });
});

describe("sessions warmed while the first message is typed", () => {
  const counting = () => {
    const started: string[] = [];
    const closed: string[] = [];
    const sinks: NativeSink[] = [];
    const sent: string[] = [];
    let failNext = false;
    const factory: NativeDriverFactory = async (_input, sink) => {
      const id = `warm-${started.length + 1}`;
      started.push(id);
      sinks.push(sink);
      if (failNext) {
        failNext = false;
        throw new Error("Claude could not start");
      }
      return {
        id,
        send: async (turn) => {
          sent.push(`${id}:${turn.input}`);
        },
        interrupt: async () => {},
        close: () => {
          closed.push(id);
        },
        models: async () => ({ models: [{ slug: "claude-sonnet-4-6", name: "Sonnet" }] }),
        commands: async () => [{ name: "goal", description: "Set a goal" }],
      };
    };
    return {
      started,
      closed,
      sinks,
      sent,
      factory,
      failNextStart: () => {
        failNext = true;
      },
    };
  };

  it("starts the chat on the warmed session and routes its events and questions to the chat", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1"]);
          // Nothing is asked before the chat exists.
          expect(yield* Effect.promise(() => cli.sinks[0]!.request("file_read_approval", {}))).toBe(
            "cancel",
          );

          const session = yield* adapter.startSession(start);
          expect(cli.started).toEqual(["warm-1"]);
          expect((session.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-1",
          );
          const turn = yield* adapter.sendTurn({ threadId, input: "hello" });
          expect(cli.sent).toEqual(["warm-1:hello"]);
          cli.sinks[0]!.emit({
            type: "content.delta",
            itemId: "a",
            payload: { streamKind: "assistant_text", delta: "Hi" },
          });
          void cli.sinks[0]!.request("command_execution_approval", { command: "ls" });
          yield* Effect.promise(tick);
          expect(
            events.some((event) => event.type === "content.delta" && event.turnId === turn.turnId),
          ).toBe(true);
          expect(events.some((event) => event.type === "request.opened")).toBe(true);
        }),
      ),
    );
  });

  it("starts fresh, closing the warmed session, when the chat starts with other settings", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* adapter.prewarmSession!({
            ...start,
            modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" },
          });
          yield* Effect.promise(tick);
          const session = yield* adapter.startSession({
            ...start,
            modelSelection: { provider: "claudeAgent", model: "claude-opus-4-7" },
          });
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1", "warm-2"]);
          expect(cli.closed).toEqual(["warm-1"]);
          expect((session.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-2",
          );
        }),
      ),
    );
  });

  it("starts fresh when the warmed session failed to start or died before the chat began", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          cli.failNextStart();
          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(tick);
          const afterFailure = yield* adapter.startSession(start);
          expect((afterFailure.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-2",
          );
          yield* adapter.stopSession(threadId);

          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(tick);
          cli.sinks[2]!.fail(new Error("Claude exited"));
          const afterDeath = yield* adapter.startSession(start);
          expect((afterDeath.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-4",
          );
        }),
      ),
    );
  });

  it("keeps one warmed session per chat, replacing it only when the folder or settings change", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* adapter.prewarmSession!(start);
          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1"]);
          const folder = mkdtempSync(join(tmpdir(), "djl-warm-"));
          yield* adapter.prewarmSession!({ ...start, cwd: folder });
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1", "warm-2"]);
          expect(cli.closed).toEqual(["warm-1"]);
          // A chat that already runs is never warmed again.
          yield* adapter.startSession({ ...start, cwd: folder });
          yield* adapter.prewarmSession!({ ...start, cwd: folder });
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1", "warm-2"]);
          // Stopping everything closes warmed sessions too.
          yield* adapter.prewarmSession!({ ...start, threadId: ThreadId.makeUnsafe("other") });
          yield* Effect.promise(tick);
          yield* adapter.stopAll();
          yield* Effect.promise(tick);
          expect(cli.closed).toEqual(["warm-1", "warm-2", "warm-3"]);
        }),
      ),
    );
  });

  it("closes a warmed session its draft gave up, so the chat starts fresh", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(tick);
          yield* adapter.discardPrewarm!(threadId);
          yield* adapter.discardPrewarm!(ThreadId.makeUnsafe("never-warmed"));
          yield* Effect.promise(tick);
          expect(cli.closed).toEqual(["warm-1"]);
          const session = yield* adapter.startSession(start);
          expect((session.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-2",
          );
        }),
      ),
    );
  });

  it("keeps the spare warm while two project drafts warm beside it", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* adapter.prewarmSession!({ ...start, threadId: ThreadId.makeUnsafe("spare") });
          yield* adapter.prewarmSession!({ ...start, threadId: ThreadId.makeUnsafe("project-1") });
          yield* adapter.prewarmSession!({ ...start, threadId: ThreadId.makeUnsafe("project-2") });
          yield* Effect.promise(tick);
          expect(cli.started).toEqual(["warm-1", "warm-2", "warm-3"]);
          expect(cli.closed).toEqual([]);
          const session = yield* adapter.startSession({
            ...start,
            threadId: ThreadId.makeUnsafe("spare"),
          });
          expect((session.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-1",
          );
        }),
      ),
    );
  });

  it("keeps the newest settings when an older warm request finishes reading them last", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          // The first request's settings read is slow, so it finishes after the second's.
          let reads = 0;
          const readProfile = async () => {
            if (reads++ === 0) await new Promise((resolve) => setTimeout(resolve, 40));
            return {};
          };
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory, readProfile);
          const sonnet = {
            ...start,
            modelSelection: { provider: "claudeAgent" as const, model: "claude-sonnet-4-6" },
          };
          const opus = {
            ...start,
            modelSelection: { provider: "claudeAgent" as const, model: "claude-opus-4-7" },
          };
          const first = yield* Effect.forkChild(adapter.prewarmSession!(sonnet));
          yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 5)));
          yield* adapter.prewarmSession!(opus);
          yield* Fiber.join(first);
          yield* Effect.promise(tick);
          const session = yield* adapter.startSession(opus);
          expect(cli.started).toEqual(["warm-1"]);
          expect((session.resumeCursor as { nativeSessionId: string }).nativeSessionId).toBe(
            "warm-1",
          );
        }),
      ),
    );
  });

  it("starts no CLI for a warm request its draft gave up while it read its settings", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          // Its settings take a moment to read, so the draft gives it up meanwhile.
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory, async () => {
            await new Promise((resolve) => setTimeout(resolve, 40));
            return {};
          });
          const inFlight = yield* Effect.forkChild(adapter.prewarmSession!(start));
          yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 5)));
          yield* adapter.discardPrewarm!(threadId);
          yield* Fiber.join(inFlight);
          yield* Effect.promise(tick);
          expect(cli.started).toEqual([]);
        }),
      ),
    );
  });

  it("starts no CLI for a warm request that arrives once everything has stopped", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          // The first request is still reading its settings when the app quits.
          let reads = 0;
          const readProfile = async () => {
            if (reads++ === 0) await new Promise((resolve) => setTimeout(resolve, 40));
            return {};
          };
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory, readProfile);
          const inFlight = yield* Effect.forkChild(adapter.prewarmSession!(start));
          yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 5)));
          yield* adapter.stopAll();
          yield* Fiber.join(inFlight);
          yield* adapter.prewarmSession!({ ...start, threadId: ThreadId.makeUnsafe("late") });
          yield* Effect.promise(tick);
          expect(cli.started).toEqual([]);
        }),
      ),
    );
  });

  it("answers model and command lists from one discovery, whatever the folder", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = counting();
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          const other = mkdtempSync(join(tmpdir(), "djl-discovery-"));
          for (const cwd of ["/tmp", other]) {
            expect(
              (yield* adapter.listModels!({ provider: "claudeAgent", cwd })).models.map(
                (model) => model.slug,
              ),
            ).toEqual(["claude-sonnet-4-6"]);
            expect(
              (yield* adapter.listCommands!({ provider: "claudeAgent", cwd })).commands,
            ).toEqual([{ name: "goal", description: "Set a goal" }]);
          }
          expect(cli.started).toEqual(["warm-1", "warm-2"]);
        }),
      ),
    );
  });
});

const timingsOf = (events: ProviderRuntimeEvent[]) =>
  events.flatMap((event) =>
    event.type === "turn.completed" && event.payload.timing ? [event.payload.timing] : [],
  );

describe("reply timing", () => {
  // A driver whose turns end when released, reporting what it saw while its CLI started.
  const timed = () => {
    const sinks: NativeSink[] = [];
    const releases: Array<() => void> = [];
    let count = 0;
    let preparedAt: number | undefined;
    let mcpPending = ["firebase"];
    const factory: NativeDriverFactory = async (_input, sink) => {
      sinks.push(sink);
      const spawnedAt = Date.now();
      await new Promise((resolve) => setTimeout(resolve, 30));
      return {
        id: `timed-${(count += 1)}`,
        send: () =>
          new Promise<void>((resolve) => {
            releases.push(resolve);
          }),
        interrupt: async () => {},
        close: () => {},
        models: async () => ({ models: [] }),
        startup: () => ({
          spawnedAt,
          hooksStartedAt: spawnedAt + 10,
          readyAt: spawnedAt + 30,
          hooks: [{ ms: 20, source: "plugin" as const, name: "stripe" }],
          ...(preparedAt ? { preparedAt, hooksEndedAt: preparedAt - 1, mcpPending } : {}),
        }),
      };
    };
    // The CLI began its first turn (after waiting for its MCP servers).
    const prepared = () => {
      preparedAt = Date.now();
    };
    // A driver report that is not a valid timing.
    const corrupt = () => {
      mcpPending = [""];
    };
    return { sinks, releases, factory, prepared, corrupt };
  };

  it("times a new session's reply from the accepted message to its first token and end", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = timed();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          const acceptedAt = new Date().toISOString();
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "first", acceptedAt });
          yield* Effect.promise(tick);
          cli.prepared();
          cli.sinks[0]!.emit({
            type: "content.delta",
            itemId: "a",
            payload: { streamKind: "assistant_text", delta: "Hi" },
          });
          cli.releases[0]!();
          yield* Effect.promise(tick);
          const [first] = timingsOf(events);
          expect(first).toMatchObject({
            provider: "claudeAgent",
            start: "cold",
            acceptedAt,
            hooks: [{ ms: 20, source: "plugin", name: "stripe" }],
            mcpPending: ["firebase"],
          });
          expect(first!.preparedMs).toBeGreaterThan(first!.sentMs);
          expect(first!.hooksEndMs).toBe(first!.preparedMs! - 1);
          expect(first!.firstTokenMs).toBeGreaterThanOrEqual(first!.preparedMs!);
          expect(first!.sessionMs).toBeGreaterThanOrEqual(0);
          expect(first!.spawnMs).toBeGreaterThanOrEqual(first!.sessionMs!);
          expect(first!.hooksMs).toBe(first!.spawnMs! + 10);
          expect(first!.readyMs).toBe(first!.spawnMs! + 30);
          expect(first!.sentMs).toBeGreaterThanOrEqual(first!.readyMs!);
          expect(first!.firstTokenMs).toBeGreaterThanOrEqual(first!.sentMs);
          expect(first!.doneMs).toBeGreaterThanOrEqual(first!.firstTokenMs!);

          // The next message reuses the running session, and counts from when it could start.
          yield* adapter.sendTurn({ threadId, input: "second", acceptedAt });
          cli.releases[1]!();
          yield* Effect.promise(tick);
          const second = timingsOf(events)[1]!;
          expect(second.start).toBe("reused");
          expect(second.sessionMs).toBeUndefined();
          expect(second.hooks).toBeUndefined();
          expect(second.preparedMs).toBeUndefined();
          expect(second.firstTokenMs).toBeUndefined();
          expect(Date.parse(second.acceptedAt)).toBeGreaterThan(Date.parse(acceptedAt));

          // A settings change restarts the CLI.
          yield* adapter.startSession({ ...start, runtimeMode: "full-access" });
          yield* adapter.sendTurn({ threadId, input: "third" });
          cli.releases[2]!();
          yield* Effect.promise(tick);
          expect(timingsOf(events)[2]!.start).toBe("restart");
        }),
      ),
    );
  });

  it("says a reply used the session warmed while the message was typed", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = timed();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.prewarmSession!(start);
          yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 60)));
          const acceptedAt = new Date().toISOString();
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "hello", acceptedAt });
          cli.releases[0]!();
          yield* Effect.promise(tick);
          const [timing] = timingsOf(events);
          expect(timing!.start).toBe("warm");
          // The CLI was ready before the message was sent.
          expect(timing!.readyMs).toBeLessThan(0);
          expect(timing!.spawnMs).toBeLessThan(0);
        }),
      ),
    );
  });

  it("leaves turns the CLI starts itself untimed", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = timed();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.startSession(start);
          cli.sinks[0]!.providerTurnStarted!();
          cli.sinks[0]!.providerTurnCompleted!("completed");
          yield* Effect.promise(tick);
          expect(events.some((event) => event.type === "turn.completed")).toBe(true);
          expect(timingsOf(events)).toEqual([]);
        }),
      ),
    );
  });

  it("counts a queued message from when it could start, even after its session was replaced", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = timed();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          const queuedAt = new Date(Date.now() - 60_000).toISOString();
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "first" });
          // The first reply fails, which stops its session; the queued one restarts it.
          cli.sinks[0]!.fail(new Error("boom"));
          yield* Effect.promise(tick);
          const failedAt = Date.now();
          yield* adapter.startSession({ ...start, runtimeMode: "full-access" });
          yield* adapter.sendTurn({ threadId, input: "queued", acceptedAt: queuedAt });
          cli.releases[1]!();
          yield* Effect.promise(tick);
          const queued = timingsOf(events)[1]!;
          expect(Date.parse(queued.acceptedAt)).toBeGreaterThanOrEqual(failedAt - 50);
        }),
      ),
    );
  });

  it("still completes a turn when the timing cannot be recorded", async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const cli = timed();
          cli.prepared();
          cli.corrupt();
          const events: ProviderRuntimeEvent[] = [];
          const adapter = yield* makeNativeAdapter("claudeAgent", cli.factory);
          yield* Stream.runForEach(adapter.streamEvents, (event) =>
            Effect.sync(() => {
              events.push(event);
            }),
          ).pipe(Effect.forkChild);
          yield* adapter.startSession(start);
          yield* adapter.sendTurn({ threadId, input: "hello" });
          cli.releases[0]!();
          yield* Effect.promise(tick);
          expect(events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
          expect(timingsOf(events)).toEqual([]);
          expect((yield* adapter.listSessions())[0]?.activeTurnId).toBeUndefined();
        }),
      ),
    );
  });
});
