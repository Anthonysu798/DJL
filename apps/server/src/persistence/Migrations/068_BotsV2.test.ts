import { assert, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

import { runMigrations } from "../Migrations.ts";
import * as NodeSqliteClient from "../NodeSqliteClient.ts";

const layer = it.layer(Layer.mergeAll(NodeSqliteClient.layerMemory()));

const columnNames = (sql: SqlClient.SqlClient, table: string) =>
  sql<{ readonly name: string }>`
    SELECT name FROM pragma_table_info(${table})
  `.pipe(Effect.map((rows) => rows.map((row) => row.name)));

layer("068_BotsV2", (it) => {
  it.effect("adds bot v2 columns, group member bots and webhook tokens", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      yield* runMigrations({ toMigrationInclusive: 67 });
      assert.notInclude(yield* columnNames(sql, "bots"), "voice_json");
      assert.notInclude(yield* columnNames(sql, "group_members"), "bot_id");

      yield* runMigrations();

      const botColumns = yield* columnNames(sql, "bots");
      for (const column of [
        "pinned",
        "hidden",
        "permission",
        "app_ids_json",
        "voice_json",
        "server_id",
      ]) {
        assert.include(botColumns, column);
      }
      assert.include(yield* columnNames(sql, "group_members"), "bot_id");
      assert.deepStrictEqual(yield* columnNames(sql, "automation_webhooks"), [
        "automation_id",
        "token_hash",
        "created_at",
      ]);
    }),
  );

  it.effect("is a no-op when run again", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runMigrations();
      yield* sql`DELETE FROM effect_sql_migrations WHERE migration_id = 68`;
      yield* runMigrations();
      assert.include(yield* columnNames(sql, "bots"), "voice_json");
    }),
  );
});
