// An older version's database, opened by this one: a Claude chat whose saved session cannot be
// resumed (cleared, not JSON, an old cursor shape, or a session Claude no longer has) still answers
// the next message, in a new session handed the chat so far, with a note in the thread.
import {
  CommandId,
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  FRESH_SESSION_ACTIVITY_KIND,
  MessageId,
  ProjectId,
  ThreadId,
} from "@djl/contracts";
import { assert, it } from "@effect/vitest";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

import { makeNativeAdapter } from "../src/harnesses/native/adapter.ts";
import type { NativeDriverFactory } from "../src/harnesses/native/types.ts";
import { runMigrations } from "../src/persistence/Migrations.ts";
import * as NodeSqliteClient from "../src/persistence/NodeSqliteClient.ts";
import { makeOrchestrationIntegrationHarness } from "./OrchestrationEngineHarness.integration.ts";

const PROJECT_ID = ProjectId.makeUnsafe("project-old");
const THREAD_ID = ThreadId.makeUnsafe("thread-old");
const CLAUDE = { provider: "claudeAgent" as const, model: DEFAULT_MODEL_BY_PROVIDER.claudeAgent };
const GONE_SESSION = "9db54bba-d330-4fa5-b488-661cab7579c7";
// Migrations as of v0.5.6, the oldest build still updating.
const OLD_MIGRATION = 58;

const cases: ReadonlyArray<readonly [string, string | null]> = [
  ["a cursor cleared to null", null],
  ["a cursor that is not JSON", '{"nativeSessionId": "b469168a'],
  [
    "a cursor from the old Claude adapter",
    JSON.stringify({
      threadId: THREAD_ID,
      resume: "b469168a-2625-4447-927f-d86d94bb7237",
      resumeSessionAt: "msg_01",
      turnCount: 1,
    }),
  ],
  ["a Claude session that no longer exists", JSON.stringify({ nativeSessionId: GONE_SESSION })],
];

const seedOldDatabase =
  (resumeCursorJson: string | null) =>
  (input: { readonly dbPath: string; readonly workspaceDir: string }) =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runMigrations({ toMigrationInclusive: OLD_MIGRATION });
      const at = "2026-09-01T10:00:00.000Z";
      const message = (messageId: string, role: "user" | "assistant", text: string) => ({
        threadId: THREAD_ID,
        messageId,
        role,
        text,
        turnId: null,
        streaming: false,
        createdAt: at,
        updatedAt: at,
      });
      const events = [
        [
          "project",
          PROJECT_ID,
          "project.created",
          {
            projectId: PROJECT_ID,
            title: "Old project",
            workspaceRoot: input.workspaceDir,
            defaultModelSelection: null,
            scripts: [],
            createdAt: at,
            updatedAt: at,
          },
        ],
        [
          "thread",
          THREAD_ID,
          "thread.created",
          {
            threadId: THREAD_ID,
            projectId: PROJECT_ID,
            title: "Old chat",
            modelSelection: CLAUDE,
            runtimeMode: "full-access",
            interactionMode: "default",
            branch: null,
            worktreePath: null,
            createdAt: at,
            updatedAt: at,
          },
        ],
        [
          "thread",
          THREAD_ID,
          "thread.message-sent",
          message("msg-old-user", "user", "Move the changelog navigation to the left."),
        ],
        [
          "thread",
          THREAD_ID,
          "thread.message-sent",
          message("msg-old-assistant", "assistant", "I moved it into the left rail."),
        ],
        // The Claude session that answered, stopped when that version quit.
        [
          "thread",
          THREAD_ID,
          "thread.session-set",
          {
            threadId: THREAD_ID,
            session: {
              threadId: THREAD_ID,
              status: "stopped",
              providerName: "claudeAgent",
              runtimeMode: "approval-required",
              activeTurnId: null,
              lastError: null,
              updatedAt: at,
            },
          },
        ],
      ] as const;
      for (const [index, [kind, streamId, type, payload]] of events.entries())
        yield* sql`
          INSERT INTO orchestration_events (
            event_id, aggregate_kind, stream_id, stream_version, event_type, occurred_at,
            command_id, causation_event_id, correlation_id, actor_kind, payload_json, metadata_json
          ) VALUES (
            ${`evt-old-${index}`}, ${kind}, ${streamId}, ${kind === "project" ? 0 : index - 1},
            ${type}, ${at}, NULL, NULL, NULL, 'client', ${JSON.stringify(payload)}, '{}'
          )
        `;
      yield* sql`
        INSERT INTO provider_session_runtime (
          thread_id, provider_name, adapter_key, runtime_mode, status, last_seen_at,
          resume_cursor_json, runtime_payload_json
        ) VALUES (
          ${THREAD_ID}, 'claudeAgent', 'claudeAgent', 'full-access', 'stopped', ${at},
          ${resumeCursorJson},
          ${JSON.stringify({ cwd: input.workspaceDir, modelSelection: CLAUDE })}
        )
      `;
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: input.dbPath })));

for (const [name, resumeCursorJson] of cases)
  it.live(`answers an old chat with ${name} in a new session, with a note`, () =>
    Effect.scoped(
      Effect.gen(function* () {
        // A fake Claude CLI: resumes what it is given, knows nothing of GONE_SESSION, replies "pong".
        const starts: unknown[] = [];
        const prompts: string[] = [];
        const factory: NativeDriverFactory = async (input, sink) => {
          starts.push(input.resumeCursor);
          const resume = (input.resumeCursor as { nativeSessionId?: string } | undefined)
            ?.nativeSessionId;
          if (resume === GONE_SESSION)
            throw new Error(
              `Claude Code returned an error result: No conversation found with session ID: ${resume}`,
            );
          return {
            id: resume ?? `fresh-${starts.length}`,
            send: async (turn) => {
              prompts.push(turn.input ?? "");
              sink.emit({
                type: "content.delta",
                itemId: `reply-${prompts.length}`,
                payload: { streamKind: "assistant_text", delta: `pong ${prompts.length}` },
              });
            },
            interrupt: async () => {},
            close: () => {},
            models: async () => ({ models: [] }),
          };
        };
        const adapter = yield* makeNativeAdapter("claudeAgent", factory);
        const harness = yield* Effect.acquireRelease(
          makeOrchestrationIntegrationHarness({
            provider: "claudeAgent",
            adapter,
            seedDatabase: seedOldDatabase(resumeCursorJson),
          }),
          (harness) => harness.dispose,
        );
        const send = (id: string, text: string) =>
          harness.engine.dispatch({
            type: "thread.turn.start",
            commandId: CommandId.makeUnsafe(`cmd-${id}`),
            threadId: THREAD_ID,
            message: { messageId: MessageId.makeUnsafe(id), role: "user", text, attachments: [] },
            modelSelection: CLAUDE,
            interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
            runtimeMode: "full-access",
            createdAt: new Date().toISOString(),
          });
        const answered = (reply: string) =>
          harness.waitForThread(
            THREAD_ID,
            (thread) =>
              thread.messages.some(
                (message) => message.role === "assistant" && message.text.includes(reply),
              ),
            15_000,
          );

        yield* send("msg-new-1", "and now the footer");
        const thread = yield* answered("pong 1");

        const kinds = thread.activities.map((activity) => activity.kind);
        assert.include(kinds, FRESH_SESSION_ACTIVITY_KIND);
        assert.notInclude(kinds, "provider.turn.start.failed");
        // The CLI was started fresh, and the reply was given the chat so far.
        assert.equal(starts.at(-1), undefined);
        assert.include(prompts[0], "<thread_context>");
        assert.include(prompts[0], "Move the changelog navigation to the left.");
        assert.include(prompts[0], "and now the footer");
        // The old history is still there.
        assert.deepEqual(
          thread.messages.filter((entry) => entry.role === "user").map((entry) => entry.text),
          ["Move the changelog navigation to the left.", "and now the footer"],
        );
        // The bad saved state was replaced by the new session's cursor.
        const binding = yield* harness.providerService.listSessions();
        assert.deepEqual(binding.find((session) => session.threadId === THREAD_ID)?.resumeCursor, {
          nativeSessionId: `fresh-${starts.length}`,
        });

        // The next message continues in that session as normal: no restart, context or note.
        const startsBefore = starts.length;
        yield* send("msg-new-2", "thanks");
        const next = yield* answered("pong 2");
        assert.equal(starts.length, startsBefore);
        assert.equal(prompts[1], "thanks");
        assert.equal(
          next.activities.filter((activity) => activity.kind === FRESH_SESSION_ACTIVITY_KIND)
            .length,
          1,
        );
      }),
    ).pipe(Effect.provide(NodeServices.layer)),
  );
