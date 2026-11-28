// The project folders whose MultiPost accounts are ready to post, for the phone's
// composer: one entry per folder, scoped to a chat in it.
import path from "node:path";
import { Effect } from "effect";
import type * as SqlClient from "effect/unstable/sql/SqlClient";
import type { MultiPostWorkspace } from "@djl/contracts";
import { multiPostScope } from "./live";
import type { MultiPostService } from "./service";

export async function listMultiPostWorkspaces(
  sql: SqlClient.SqlClient,
  service: Pick<MultiPostService, "readyAccountCounts">,
  currentThreadId?: string,
): Promise<MultiPostWorkspace[]> {
  const rows = await Effect.runPromise(
    sql<{
      thread_id: string;
      root: string;
      workspace_root: string;
      title: string;
    }>`SELECT t.thread_id, COALESCE(t.worktree_path,p.workspace_root) AS root, p.workspace_root, p.title FROM projection_threads t JOIN projection_projects p ON p.project_id=t.project_id WHERE t.deleted_at IS NULL AND t.archived_at IS NULL AND t.parent_thread_id IS NULL AND p.deleted_at IS NULL ORDER BY t.updated_at DESC`,
  );
  const counts = await service.readyAccountCounts();
  const current = rows.find((row) => row.thread_id === currentThreadId);
  const seen = new Set<string>();
  const result: MultiPostWorkspace[] = [];
  for (const row of rows) {
    if (!row.root || seen.has(row.root)) continue;
    seen.add(row.root);
    const isCurrent = current?.root === row.root;
    const threadId = isCurrent ? current!.thread_id : row.thread_id;
    let workspaceId: string;
    try {
      workspaceId = (await multiPostScope(row.root, threadId)).workspaceId;
    } catch {
      continue; // The folder no longer exists.
    }
    const readyAccounts = counts.get(workspaceId) ?? 0;
    if (readyAccounts === 0) continue;
    result.push({
      workspaceId,
      root: row.root,
      title:
        row.root === row.workspace_root ? row.title : `${row.title} · ${path.basename(row.root)}`,
      threadId,
      readyAccounts,
      current: isCurrent,
    });
  }
  return result.toSorted((a, b) => Number(b.current) - Number(a.current));
}
