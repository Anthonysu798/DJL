import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Effect, ManagedRuntime } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { layerMemory } from "../persistence/NodeSqliteClient";
import { MultiPostService } from "./service";
import { multiPostScope } from "./live";
import { listMultiPostWorkspaces } from "./workspaces";
import type {
  MultiPostAccount,
  MultiPostBrowserRuntime,
  MultiPostCapability,
} from "@djl/contracts";

const resources: { dispose(): Promise<void> }[] = [];
afterEach(async () => {
  for (const r of resources.splice(0)) await r.dispose();
});

const runtime: MultiPostBrowserRuntime = {
  available: async () => true,
  connect: async () => {},
  disconnect: async () => {},
  identity: async (_scope, account) => ({
    provider: account.platformKey,
    accountId: "u",
    username: "u",
    verifiedAt: "2026-11-05T12:00:00Z",
  }),
  notify: async () => {},
  prepare: async () => ({ state: "prepared", observedAt: "2026-11-05T12:00:00Z" }),
  postLink: async () => null,
  submit: async () => ({ state: "published", observedAt: "2026-11-05T12:00:00Z" }),
  verify: async () => ({ state: "uncertain", observedAt: "2026-11-05T12:00:00Z" }),
  cancel: async () => ({ state: "uncertain", observedAt: "2026-11-05T12:00:00Z" }),
};

function cap(platformKey: string, identitySupported: boolean): MultiPostCapability {
  return {
    id: `DYNAMIC_${platformKey}`,
    platformKey,
    kind: "dynamic",
    displayName: platformKey,
    homeUrl: `https://${platformKey}.example`,
    injectUrl: `https://${platformKey}.example/new`,
    identitySupported,
  };
}

async function setup(capabilities = [cap("x", true)]) {
  const db = ManagedRuntime.make(layerMemory());
  resources.push(db);
  const sql = await db.runPromise(Effect.service(SqlClient.SqlClient));
  const run = <T>(effect: Effect.Effect<T, unknown>) =>
    Effect.runPromise(effect as never) as Promise<T>;
  await run(
    sql`CREATE TABLE projection_projects (project_id TEXT, kind TEXT, title TEXT, workspace_root TEXT, deleted_at TEXT)`,
  );
  await run(
    sql`CREATE TABLE projection_threads (thread_id TEXT, project_id TEXT, worktree_path TEXT, updated_at TEXT, deleted_at TEXT, archived_at TEXT, parent_thread_id TEXT)`,
  );
  const service = new MultiPostService(
    sql,
    runtime,
    capabilities,
    () => new Date("2026-11-05T12:00:00Z"),
  );
  await service.initialize();
  const base = await mkdtemp(path.join(tmpdir(), "mp-ws-"));
  resources.push({ dispose: () => rm(base, { recursive: true, force: true }) });
  const folder = async (name: string) => {
    const dir = path.join(base, name);
    await mkdir(dir, { recursive: true });
    return dir;
  };
  const project = (id: string, title: string, root: string, deleted: string | null = null) =>
    run(
      sql`INSERT INTO projection_projects VALUES (${id}, 'project', ${title}, ${root}, ${deleted})`,
    );
  const thread = (
    id: string,
    projectId: string,
    updated: string,
    extra: { worktree?: string; deleted?: string; archived?: string; parent?: string } = {},
  ) =>
    run(
      sql`INSERT INTO projection_threads VALUES (${id}, ${projectId}, ${extra.worktree ?? null}, ${updated}, ${extra.deleted ?? null}, ${extra.archived ?? null}, ${extra.parent ?? null})`,
    );
  const account = async (
    root: string,
    threadId: string,
    platformKey = "x",
    then: "verify" | "connect" | "none" = "verify",
  ) => {
    const scope = await multiPostScope(root, threadId);
    const created = (await service.command(
      scope,
      { action: "create-account", platformKey, label: platformKey },
      "ui",
    )) as MultiPostAccount;
    if (then !== "none")
      await service.command(
        scope,
        { action: then === "verify" ? "verify-account" : "connect-account", accountId: created.id },
        "ui",
      );
  };
  return { sql, service, folder, project, thread, account };
}

describe("listMultiPostWorkspaces", () => {
  it("lists each workspace with ready accounts once, newest chat first, with its latest chat", async () => {
    const c = await setup();
    const a = await c.folder("a");
    await c.project("pa", "Alpha", a);
    await c.thread("old", "pa", "2026-11-05T10:00:00Z");
    await c.thread("new", "pa", "2026-11-05T11:00:00Z");
    await c.account(a, "old");
    const list = await listMultiPostWorkspaces(c.sql, c.service);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      threadId: "new",
      readyAccounts: 1,
      title: "Alpha",
      current: false,
    });
  });

  it("uses the current chat for its own workspace and puts it first", async () => {
    const c = await setup();
    const a = await c.folder("a"),
      b = await c.folder("b");
    await c.project("pa", "Alpha", a);
    await c.project("pb", "Beta", b);
    await c.thread("a-old", "pa", "2026-11-05T09:00:00Z");
    await c.thread("a-new", "pa", "2026-11-05T10:00:00Z");
    await c.thread("b-1", "pb", "2026-11-05T11:00:00Z");
    await c.account(a, "a-old");
    await c.account(b, "b-1");
    const list = await listMultiPostWorkspaces(c.sql, c.service, "a-old");
    expect(list.map((w) => [w.title, w.threadId, w.current])).toEqual([
      ["Alpha", "a-old", true],
      ["Beta", "b-1", false],
    ]);
  });

  it("leaves out workspaces without ready accounts, deleted or archived chats, subagent chats and folders that no longer exist", async () => {
    const c = await setup();
    const a = await c.folder("a"),
      b = await c.folder("b"),
      gone = await c.folder("gone");
    await c.project("pa", "Alpha", a);
    await c.project("pb", "Beta", b);
    await c.project("pg", "Gone", gone);
    await c.thread("deleted", "pa", "2026-11-05T12:00:00Z", { deleted: "x" });
    await c.thread("archived", "pa", "2026-11-05T12:00:00Z", { archived: "x" });
    await c.thread("child", "pa", "2026-11-05T12:00:00Z", { parent: "p" });
    await c.thread("b-1", "pb", "2026-11-05T11:00:00Z");
    await c.thread("g-1", "pg", "2026-11-05T11:00:00Z");
    await c.account(b, "b-1", "x", "none"); // created, never signed in
    await c.account(gone, "g-1");
    await rm(gone, { recursive: true });
    expect(await listMultiPostWorkspaces(c.sql, c.service)).toEqual([]);
  });

  it("counts an account on a platform without sign-in checks as ready, like quick-post does", async () => {
    const c = await setup([cap("hook", false)]);
    const a = await c.folder("a");
    await c.project("pa", "Alpha", a);
    await c.thread("t", "pa", "2026-11-05T10:00:00Z");
    await c.account(a, "t", "hook", "connect"); // needs-login on a platform with no sign-in check
    const list = await listMultiPostWorkspaces(c.sql, c.service);
    expect(list[0]?.readyAccounts).toBe(1);
  });

  it("names a worktree chat's workspace after its project and folder", async () => {
    const c = await setup();
    const a = await c.folder("a"),
      wt = await c.folder("feature-x");
    await c.project("pa", "Proj", a);
    await c.thread("t", "pa", "2026-11-05T10:00:00Z", { worktree: wt });
    await c.account(wt, "t");
    const list = await listMultiPostWorkspaces(c.sql, c.service);
    expect(list[0]?.title).toBe("Proj · feature-x");
  });
});
