// FILE: 069_BotApprovals.ts
// Purpose: Drafts a bot asked its owner to approve before sending, posting or paying
//          (`djl_request_approval`), and how the owner answered.
// Layer: Persistence migration

import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE IF NOT EXISTS bot_approvals (
      approval_id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      recipient TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      final_body TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    )
  `;
  yield* sql`
    CREATE INDEX IF NOT EXISTS idx_bot_approvals_status_created
    ON bot_approvals (status, created_at)
  `;
});
