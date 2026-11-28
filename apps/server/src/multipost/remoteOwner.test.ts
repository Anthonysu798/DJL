import { afterEach, describe, expect, it } from "vitest";
import { Effect, ManagedRuntime } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { layerMemory } from "../persistence/NodeSqliteClient";
import { MultiPostService } from "./service";
import type {
  MultiPostAccount,
  MultiPostBrowserRuntime,
  MultiPostCapability,
  MultiPostCommand,
  MultiPostJob,
  MultiPostQuickPostResult,
  MultiPostScope,
  MultiPostState,
} from "@djl/contracts";

const scope: MultiPostScope = { workspaceId: "a", threadId: "chat-a", authorizedRoot: "/tmp" };
const capabilities: MultiPostCapability[] = [
  {
    id: "DYNAMIC_X",
    platformKey: "x",
    kind: "dynamic",
    displayName: "x",
    homeUrl: "https://x.example",
    injectUrl: "https://x.example/new",
    identitySupported: true,
  },
];
const resources: { dispose(): Promise<void> }[] = [];
afterEach(async () => {
  for (const r of resources.splice(0)) await r.dispose();
});

async function setup() {
  const db = ManagedRuntime.make(layerMemory());
  resources.push(db);
  const now = new Date("2026-11-05T12:00:00Z");
  const calls = { connect: 0, open: 0 };
  const runtime: MultiPostBrowserRuntime = {
    available: async () => true,
    connect: async () => {
      calls.connect += 1;
    },
    open: async () => {
      calls.open += 1;
    },
    disconnect: async () => {},
    identity: async (_scope, account) => ({
      provider: account.platformKey,
      accountId: "real-user",
      username: "tester",
      verifiedAt: now.toISOString(),
    }),
    notify: async () => {},
    prepare: async () => ({ state: "prepared", observedAt: now.toISOString() }),
    postLink: async () => null,
    submit: async () => ({
      state: "published",
      postUrl: "https://example.com/post/1",
      observedAt: now.toISOString(),
    }),
    verify: async () => ({ state: "uncertain", observedAt: now.toISOString() }),
    cancel: async () => ({ state: "uncertain", observedAt: now.toISOString() }),
  };
  const sql = await db.runPromise(Effect.service(SqlClient.SqlClient));
  const service = new MultiPostService(sql, runtime, capabilities, () => now);
  await service.initialize();
  const created = (await service.command(
    scope,
    { action: "create-account", platformKey: "x", label: "x" },
    "ui",
  )) as MultiPostAccount;
  const account = (await service.command(
    scope,
    { action: "verify-account", accountId: created.id },
    "ui",
  )) as MultiPostAccount;
  const state = async () =>
    (await service.command(scope, { action: "state" }, "ui")) as MultiPostState;
  return { service, account, calls, state };
}

describe("remote-owner (the paired phone)", () => {
  it("lets the phone post as the user: quick-post goes straight out", async () => {
    const c = await setup();
    const result = await c.service.command(
      scope,
      { action: "quick-post", post: { text: "Hi" } },
      "remote-owner",
    );
    expect(result).toMatchObject({ posted: true, needsApproval: false });
  });

  it("lets the phone approve and post an agent's waiting draft", async () => {
    const c = await setup();
    const saved = (await c.service.command(
      scope,
      { action: "quick-post", post: { text: "Hi" } },
      "agent",
    )) as MultiPostQuickPostResult;
    expect(saved.needsApproval).toBe(true);
    const d = saved.drafts[0]!;
    await c.service.command(
      scope,
      { action: "approve-draft", draftId: d.id, revision: d.revision },
      "remote-owner",
    );
    const jobs = await c.service.command(
      scope,
      { action: "submit-draft", draftId: d.id, revision: d.revision },
      "remote-owner",
    );
    expect(jobs).toHaveLength(1);
  });

  it("lets the phone switch Autopilot on and off", async () => {
    const c = await setup();
    await c.service.command(
      scope,
      { action: "set-autopilot", accountId: c.account.id, enabled: true },
      "remote-owner",
    );
    expect((await c.state()).accounts[0]!.autopilot?.dailyLimit).toBe(5);
    await c.service.command(
      scope,
      { action: "set-autopilot", accountId: c.account.id, enabled: false },
      "remote-owner",
    );
    expect((await c.state()).accounts[0]!.autopilot ?? null).toBeNull();
  });

  it("lets the phone read state, check a job, and open sign-in or a job window on the computer", async () => {
    const c = await setup();
    await c.service.command(scope, { action: "state" }, "remote-owner");
    await c.service.command(scope, { action: "quick-post", post: { text: "Hi" } }, "remote-owner");
    const job = (await c.state()).jobs[0] as MultiPostJob;
    const verified = (await c.service.command(
      scope,
      { action: "verify-job", jobId: job.id },
      "remote-owner",
    )) as MultiPostJob;
    expect(verified.id).toBe(job.id);
    await c.service.command(scope, { action: "open-job", jobId: job.id }, "remote-owner");
    expect(c.calls.open).toBe(1);
    // cancel and retry pass the phone gate; what they do is the service's own rule.
    for (const action of ["cancel-job", "retry-job"] as const) {
      await c.service
        .command(scope, { action, jobId: job.id }, "remote-owner")
        .catch((error: Error) => expect(error.message).not.toMatch(/on your computer/));
    }
    await c.service.command(
      scope,
      { action: "connect-account", accountId: c.account.id },
      "remote-owner",
    );
    expect(c.calls.connect).toBe(1);
  });

  it("refuses every other command from the phone", async () => {
    const c = await setup();
    const id = c.account.id;
    const refused: MultiPostCommand[] = [
      { action: "create-account", platformKey: "x", label: "y" },
      { action: "verify-account", accountId: id },
      { action: "disconnect-account", accountId: id },
      { action: "remove-account", accountId: id },
      { action: "check-accounts" },
      { action: "reschedule-job", jobId: "j", scheduledAt: "2026-11-06T00:00:00Z" },
      { action: "review-draft", draftId: "d", revision: 1 },
      { action: "close-job", jobId: "j" },
      { action: "revoke-grant", grantId: "g" },
      { action: "request-authorization" },
      { action: "inspect-media", paths: [] },
      { action: "import-media", paths: [] },
    ];
    for (const command of refused)
      await expect(c.service.command(scope, command, "remote-owner")).rejects.toThrow(
        /on your computer/,
      );
    expect((await c.state()).accounts[0]!.status).toBe("connected");
  });
});
