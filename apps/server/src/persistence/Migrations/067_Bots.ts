// FILE: 067_Bots.ts
// Purpose: DJL Bots: one row per saved bot. The soul and memory live in the bot's home folder.
// Layer: Persistence migration

import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE IF NOT EXISTS bots (
      bot_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      home_path TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      avatar_json TEXT NOT NULL,
      model_selection_json TEXT NOT NULL,
      computer_use INTEGER NOT NULL DEFAULT 0,
      skills_json TEXT NOT NULL DEFAULT '[]',
      starters_json TEXT NOT NULL DEFAULT '[]',
      preset_id TEXT,
      imported_from TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
});
