import { assert, it } from "@effect/vitest";
import { ThreadId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

import { ProviderSessionRuntimeRepository } from "../Services/ProviderSessionRuntime.ts";
import { ProviderSessionRuntimeRepositoryLive } from "./ProviderSessionRuntime.ts";
import { SqlitePersistenceMemory } from "./Sqlite.ts";

const layer = it.layer(
  ProviderSessionRuntimeRepositoryLive.pipe(Layer.provideMerge(SqlitePersistenceMemory)),
);

layer("ProviderSessionRuntimeRepository", (it) => {
  it.effect("still loads a row whose saved cursor is not JSON, so the chat can replace it", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const repository = yield* ProviderSessionRuntimeRepository;
      yield* sql`
        INSERT INTO provider_session_runtime (
          thread_id, provider_name, adapter_key, runtime_mode, status, last_seen_at,
          resume_cursor_json, runtime_payload_json
        ) VALUES (
          'thread-garbage', 'claudeAgent', 'claudeAgent', 'full-access', 'stopped',
          '2026-11-20T10:00:00.000Z', '{"nativeSessionId": "b469168a', '{"cwd": "/tmp/project"}'
        )
      `;
      yield* sql`
        INSERT INTO provider_session_runtime (
          thread_id, provider_name, adapter_key, runtime_mode, status, last_seen_at,
          resume_cursor_json, runtime_payload_json
        ) VALUES (
          'thread-good', 'codex', 'codex', 'full-access', 'stopped',
          '2026-11-20T10:00:00.000Z', '{"nativeSessionId":"codex-thread"}', NULL
        )
      `;

      const garbage = yield* repository.getByThreadId({
        threadId: ThreadId.makeUnsafe("thread-garbage"),
      });
      assert.isTrue(Option.isSome(garbage));
      const row = Option.getOrThrow(garbage);
      // Kept as the stored text: the adapter judges it unusable and the chat starts fresh.
      assert.strictEqual(row.resumeCursor, '{"nativeSessionId": "b469168a');
      assert.deepStrictEqual(row.runtimePayload, { cwd: "/tmp/project" });

      // One bad row never hides every other chat's binding.
      const rows = yield* repository.list();
      assert.deepStrictEqual(
        rows.map((entry) => [entry.threadId, entry.resumeCursor]),
        [
          ["thread-garbage", '{"nativeSessionId": "b469168a'],
          ["thread-good", { nativeSessionId: "codex-thread" }],
        ],
      );
    }),
  );
});
