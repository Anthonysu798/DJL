// FILE: 068_BotsV2.ts
// Purpose: DJL Bot v2: pin, hide, permission, apps, voice and server per bot; a bot as a group
//          member; secret webhook tokens for routines.
// Layer: Persistence migration

import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

import { columnExists } from "./schemaHelpers.ts";

const botColumns = [
  ["pinned", "INTEGER NOT NULL DEFAULT 0"],
  ["hidden", "INTEGER NOT NULL DEFAULT 0"],
  ["permission", "TEXT NOT NULL DEFAULT 'auto'"],
  // NULL means all my apps.
  ["app_ids_json", "TEXT"],
  ["voice_json", `TEXT NOT NULL DEFAULT '{"autoRead":false,"voiceName":null,"rate":1}'`],
  // NULL means this computer.
  ["server_id", "TEXT"],
] as const;

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  for (const [column, definition] of botColumns) {
    if (yield* columnExists(sql, "bots", column)) continue;
    yield* sql.unsafe(`ALTER TABLE bots ADD COLUMN ${column} ${definition}`);
  }
  if (!(yield* columnExists(sql, "group_members", "bot_id"))) {
    yield* sql.unsafe("ALTER TABLE group_members ADD COLUMN bot_id TEXT");
  }
  yield* sql`
    CREATE TABLE IF NOT EXISTS automation_webhooks (
      automation_id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    )
  `;
});
