// FILE: 070_ExternalChatImports.ts
// Purpose: Chats brought in from other apps (Codex, Claude Code, Cursor): which DJL thread each
//          became, how much of it was copied, and when, so a scan never imports one twice and
//          can add the turns a chat gained in its own app since.
// Layer: Persistence migration

import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE IF NOT EXISTS external_chat_imports (
      provider TEXT NOT NULL,
      external_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      source TEXT NOT NULL,
      source_updated_at TEXT NOT NULL,
      imported_message_count INTEGER NOT NULL,
      imported_at TEXT NOT NULL,
      PRIMARY KEY (provider, external_id)
    )
  `;
});
