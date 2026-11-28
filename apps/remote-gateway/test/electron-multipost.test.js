const test = require("node:test");
const assert = require("node:assert/strict");
const { createElectronMultiPost, phoneMultiPostState } = require("../src/electron-multipost");

const TOKEN_ENDPOINT = "ws://127.0.0.1:4100/ws?token=secret-token";
const CHUNK = 384 * 1024;
const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";

function fakeFetch(respond = () => new Response(JSON.stringify({ ok: true }))) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url: new URL(url), init });
    return respond(new URL(url), init);
  };
  return { impl, calls };
}

function bridge(respond) {
  const fetch = fakeFetch(respond);
  const multipost = createElectronMultiPost({ endpoint: TOKEN_ENDPOINT, fetchImpl: fetch.impl });
  const call = async (method, params) => {
    const result = multipost.handleRequest(method, params);
    assert.notEqual(result, undefined, method);
    return result;
  };
  return { fetch, multipost, call };
}

test("each phone method sends exactly one allowed command as the remote owner", async () => {
  const cases = [
    [
      "djl/multipost/quickPost",
      { threadId: "t-1", text: "Hi" },
      { action: "quick-post", post: { text: "Hi" } },
    ],
    [
      "djl/multipost/quickPost",
      {
        threadId: "t-1",
        text: "Hi",
        title: "T",
        media: [{ name: "a.jpg", url: `Media/${UUID}`, type: "image/jpeg", size: 3 }],
        accountIds: ["acc-1"],
        scheduledAt: "2026-12-01T10:00:00Z",
      },
      {
        action: "quick-post",
        post: {
          text: "Hi",
          title: "T",
          media: [{ name: "a.jpg", url: `Media/${UUID}`, type: "image/jpeg", size: 3 }],
          accountIds: ["acc-1"],
          scheduledAt: "2026-12-01T10:00:00Z",
        },
      },
    ],
    [
      "djl/multipost/approveDraft",
      { threadId: "t-1", draftId: "d-1", revision: 2 },
      { action: "approve-draft", draftId: "d-1", revision: 2 },
    ],
    [
      "djl/multipost/submitDraft",
      { threadId: "t-1", draftId: "d-1", revision: 2 },
      { action: "submit-draft", draftId: "d-1", revision: 2 },
    ],
    [
      "djl/multipost/verifyJob",
      { threadId: "t-1", jobId: "j-1" },
      { action: "verify-job", jobId: "j-1" },
    ],
    [
      "djl/multipost/openJob",
      { threadId: "t-1", jobId: "j-1" },
      { action: "open-job", jobId: "j-1" },
    ],
    [
      "djl/multipost/cancelJob",
      { threadId: "t-1", jobId: "j-1" },
      { action: "cancel-job", jobId: "j-1" },
    ],
    [
      "djl/multipost/retryJob",
      { threadId: "t-1", jobId: "j-1" },
      { action: "retry-job", jobId: "j-1" },
    ],
    [
      "djl/multipost/setAutopilot",
      { threadId: "t-1", accountId: "acc-1", enabled: true, dailyLimit: 50 },
      { action: "set-autopilot", accountId: "acc-1", enabled: true },
    ],
    [
      "djl/multipost/connectAccount",
      { threadId: "t-1", accountId: "acc-1" },
      { action: "connect-account", accountId: "acc-1" },
    ],
  ];
  for (const [method, params, command] of cases) {
    const { fetch, call } = bridge();
    await call(method, params);
    assert.equal(fetch.calls.length, 1, method);
    const { url, init } = fetch.calls[0];
    assert.equal(url.pathname, "/api/multipost/command", method);
    assert.equal(url.protocol, "http:");
    assert.equal(url.searchParams.get("token"), "secret-token");
    assert.equal(init.method, "POST");
    assert.equal(init.headers["X-DJL-MultiPost-Actor"], "remote-owner");
    assert.deepEqual(JSON.parse(init.body), { threadId: "t-1", command }, method);
  }
});

test("phone-supplied actions and extra fields never reach the desktop", async () => {
  const { fetch, call } = bridge();
  await assert.rejects(
    call("djl/multipost/quickPost", {
      threadId: "t-1",
      text: "x",
      action: "remove-account",
      grantId: "g",
      media: [{ name: "a.jpg", url: "../secret", type: "image/jpeg" }],
    }),
    /Upload the photo or video first/,
  );
  await call("djl/multipost/approveDraft", {
    threadId: "t-1",
    draftId: "d",
    revision: 1,
    action: "create-grant",
    grantId: "g",
  });
  const body = JSON.parse(fetch.calls.at(-1).init.body);
  assert.equal(body.command.action, "approve-draft");
  assert.equal("grantId" in body.command, false);
});

test("workspaces asks the desktop once and passes the current chat", async () => {
  const workspaces = [
    { workspaceId: "w", root: "/a", title: "A", threadId: "t-1", readyAccounts: 1, current: true },
  ];
  const { fetch, call } = bridge(() => new Response(JSON.stringify({ workspaces })));
  const result = await call("djl/multipost/workspaces", { threadId: "t-1" });
  assert.equal(fetch.calls.length, 1);
  assert.equal(fetch.calls[0].url.pathname, "/api/multipost/workspaces");
  assert.equal(fetch.calls[0].url.searchParams.get("threadId"), "t-1");
  assert.equal(fetch.calls[0].url.searchParams.get("token"), "secret-token");
  assert.deepEqual(result, { workspaces });
});

test("state is trimmed for the phone and stays under the relay's frame size", async () => {
  const snapshot = "x".repeat(20 * 1024);
  const jobs = Array.from({ length: 2000 }, (_, i) => ({
    id: `j-${i}`,
    draftId: "d-1",
    revision: 1,
    accountId: "acc-1",
    threadId: "t-1",
    state: "published",
    createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(),
    dueAt: "2026-01-01T00:00:00Z",
    snapshot: { data: { content: snapshot } },
    target: { homeUrl: "https://hook" },
    evidence: { postUrl: "https://p", observedAt: "x" },
  }));
  const state = {
    accounts: [
      { id: "acc-1", platformKey: "x", label: "X", status: "connected", homeUrl: "https://hook" },
    ],
    capabilities: [
      { id: "A", platformKey: "x", kind: "dynamic", displayName: "X", identitySupported: true },
      { id: "B", platformKey: "x", kind: "dynamic", displayName: "X", identitySupported: true },
    ],
    drafts: [
      {
        id: "d-1",
        threadId: "t-1",
        revision: 1,
        kind: "dynamic",
        data: { content: "Hi" },
        targets: [],
      },
      {
        id: "d-2",
        threadId: "other",
        revision: 1,
        kind: "dynamic",
        data: { content: "No" },
        targets: [],
      },
    ],
    jobs: [...jobs, { ...jobs[0], id: "other-job", threadId: "other" }],
    runtimeAvailable: true,
  };
  const trimmed = phoneMultiPostState(state, "t-1");
  const text = JSON.stringify(trimmed);
  assert.ok(Buffer.byteLength(text) < 512 * 1024, `${Buffer.byteLength(text)} bytes`);
  assert.equal(trimmed.jobs.length, 50);
  assert.equal(trimmed.jobs[0].id, "j-1999");
  assert.equal(trimmed.drafts.length, 1);
  assert.equal(trimmed.capabilities.length, 1);
  assert.equal(
    trimmed.jobs.some((j) => j.id === "other-job"),
    false,
  );
  for (const key of ["snapshot", "target", "homeUrl"])
    assert.equal(text.includes(`"${key}"`), false, key);
});

test("a desktop refusal reaches the phone as its own words", async () => {
  const { call } = bridge(
    () => new Response("Sign in to this account before switching on Autopilot", { status: 400 }),
  );
  await assert.rejects(
    call("djl/multipost/setAutopilot", { threadId: "t-1", accountId: "a", enabled: true }),
    /Sign in to this account before switching on Autopilot/,
  );
});

test("MultiPost methods need the desktop app's endpoint", async () => {
  const multipost = createElectronMultiPost({
    endpoint: null,
    fetchImpl: async () => new Response(""),
  });
  await assert.rejects(
    multipost.handleRequest("djl/multipost/state", { threadId: "t-1" }),
    /Posting needs the DJL desktop app\./,
  );
});

test("methods that are not MultiPost's are left to the next handler", () => {
  const { multipost } = bridge();
  assert.equal(multipost.handleRequest("djl/groups/list", {}), undefined);
});

test("upload assembles 384 KiB chunks and hands the file to MultiPost as the remote owner", async () => {
  const bytes = Buffer.alloc(CHUNK + 10, 7);
  const { fetch, call } = bridge(
    () =>
      new Response(
        JSON.stringify({
          name: "Clip 1.mov",
          type: "video/quicktime",
          size: bytes.length,
          url: `Media/${UUID}`,
        }),
      ),
  );
  const first = await call("djl/multipost/upload", {
    threadId: "t-1",
    uploadId: "u1",
    name: "Clip 1.mov",
    sizeBytes: bytes.length,
    offset: 0,
    data: bytes.subarray(0, CHUNK).toString("base64"),
    final: false,
  });
  assert.deepEqual(first, { received: CHUNK });
  assert.equal(fetch.calls.length, 0);
  const done = await call("djl/multipost/upload", {
    threadId: "t-1",
    uploadId: "u1",
    name: "Clip 1.mov",
    sizeBytes: bytes.length,
    offset: CHUNK,
    data: bytes.subarray(CHUNK).toString("base64"),
    final: true,
  });
  assert.equal(fetch.calls.length, 1);
  const { url, init } = fetch.calls[0];
  assert.equal(url.pathname, "/api/multipost/media");
  assert.equal(url.searchParams.get("threadId"), "t-1");
  assert.equal(url.searchParams.get("token"), "secret-token");
  assert.equal(init.headers["Content-Type"], "video/quicktime");
  assert.equal(init.headers["X-DJL-Filename"], encodeURIComponent("Clip 1.mov"));
  assert.equal(init.headers["X-DJL-MultiPost-Actor"], "remote-owner");
  assert.ok(Buffer.from(init.body).equals(bytes));
  assert.equal(done.file.url, `Media/${UUID}`);
});

test("upload refuses a file over 100 MB before taking any of it", async () => {
  const { call } = bridge();
  const base = { threadId: "t-1", uploadId: "big", name: "a.mp4", data: "AAAA" };
  await assert.rejects(
    call("djl/multipost/upload", { ...base, sizeBytes: 100 * 1024 * 1024 + 1, offset: 0 }),
    /Photos and videos can be up to 100 MB\./,
  );
  await assert.rejects(
    call("djl/multipost/upload", { ...base, sizeBytes: 100 * 1024 * 1024 + 1, offset: 3 }),
    /Upload out of order/,
  );
});

test("upload refuses out-of-order, oversize, wrong-type and incomplete uploads", async () => {
  const { call } = bridge();
  const chunk = Buffer.alloc(4, 1).toString("base64");
  await assert.rejects(
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId: "o",
      name: "a.jpg",
      sizeBytes: 8,
      offset: 4,
      data: chunk,
    }),
    /Upload out of order/,
  );
  await assert.rejects(
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId: "s",
      name: "a.jpg",
      sizeBytes: 2,
      offset: 0,
      data: chunk,
    }),
    /Upload is larger than its declared size\./,
  );
  for (const name of ["a.pdf", "a.heic"])
    await assert.rejects(
      call("djl/multipost/upload", {
        threadId: "t-1",
        uploadId: "w",
        name,
        sizeBytes: 4,
        offset: 0,
        data: chunk,
      }),
      /Choose a photo or video\./,
    );
  await assert.rejects(
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId: "i",
      name: "a.jpg",
      sizeBytes: 8,
      offset: 0,
      data: chunk,
      final: true,
    }),
    /Upload is incomplete\./,
  );
});

test("a cancelled upload is dropped and cannot be finished", async () => {
  const { call } = bridge();
  const chunk = Buffer.alloc(4, 1).toString("base64");
  await call("djl/multipost/upload", {
    threadId: "t-1",
    uploadId: "c",
    name: "a.jpg",
    sizeBytes: 8,
    offset: 0,
    data: chunk,
  });
  assert.deepEqual(await call("djl/multipost/upload", { uploadId: "c", cancel: true }), {
    cancelled: true,
  });
  await assert.rejects(
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId: "c",
      name: "a.jpg",
      sizeBytes: 8,
      offset: 4,
      data: chunk,
      final: true,
    }),
    /Upload out of order/,
  );
});

test("an upload idle for ten minutes is dropped", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const { call } = bridge();
  const chunk = Buffer.alloc(4, 1).toString("base64");
  await call("djl/multipost/upload", {
    threadId: "t-1",
    uploadId: "idle",
    name: "a.jpg",
    sizeBytes: 8,
    offset: 0,
    data: chunk,
  });
  t.mock.timers.tick(10 * 60 * 1000 + 1);
  await assert.rejects(
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId: "idle",
      name: "a.jpg",
      sizeBytes: 8,
      offset: 4,
      data: chunk,
      final: true,
    }),
    /Upload out of order/,
  );
});

test("media pages an image preview from one download, and refuses paths outside MultiPost", async () => {
  const image = Buffer.alloc(CHUNK + 5, 9);
  const { fetch, call } = bridge(
    () => new Response(image, { headers: { "Content-Type": "image/jpeg" } }),
  );
  const first = await call("djl/multipost/media", {
    threadId: "t-1",
    url: `Media/${UUID}`,
    offset: 0,
  });
  assert.equal(fetch.calls[0].url.pathname, `/api/multipost/media/${UUID}`);
  assert.equal(fetch.calls[0].url.searchParams.get("threadId"), "t-1");
  assert.equal(first.done, false);
  assert.equal(first.mimeType, "image/jpeg");
  const second = await call("djl/multipost/media", {
    threadId: "t-1",
    url: `Media/${UUID}`,
    offset: CHUNK,
  });
  assert.equal(second.done, true);
  assert.equal(fetch.calls.length, 1);
  await call("djl/multipost/media", { threadId: "t-1", url: "photos/a.jpg", offset: 0 });
  assert.equal(fetch.calls[1].url.pathname, "/api/multipost/media/source");
  assert.equal(fetch.calls[1].url.searchParams.get("path"), "photos/a.jpg");
  for (const url of ["../x", "/etc/x", "https://x"])
    await assert.rejects(
      call("djl/multipost/media", { threadId: "t-1", url, offset: 0 }),
      /Invalid media\./,
    );
  const huge = bridge(
    () =>
      new Response(Buffer.alloc(20 * 1024 * 1024 + 1), {
        headers: { "Content-Type": "image/png" },
      }),
  );
  await assert.rejects(
    huge.call("djl/multipost/media", { threadId: "t-1", url: `Media/${UUID}`, offset: 0 }),
    /Too large to preview on the phone\./,
  );
});

test("a preview over the limit stops downloading there instead of reading it all", async () => {
  let pulled = 0;
  const piece = Buffer.alloc(1024 * 1024, 1);
  const endless = () =>
    new Response(
      new ReadableStream({
        pull(controller) {
          if (pulled >= 64 * 1024 * 1024) return controller.close();
          pulled += piece.length;
          controller.enqueue(piece);
        },
      }),
      { headers: { "Content-Type": "image/png" } },
    );
  const { call } = bridge(endless);
  await assert.rejects(
    call("djl/multipost/media", { threadId: "t-1", url: `Media/${UUID}`, offset: 0 }),
    /Too large to preview on the phone\./,
  );
  assert.ok(pulled <= 20 * 1024 * 1024 + 2 * piece.length, `pulled ${pulled} bytes`);
  const declared = bridge(
    () =>
      new Response(Buffer.alloc(4), {
        headers: { "Content-Type": "image/png", "Content-Length": String(20 * 1024 * 1024 + 1) },
      }),
  );
  await assert.rejects(
    declared.call("djl/multipost/media", { threadId: "t-1", url: `Media/${UUID}`, offset: 0 }),
    /Too large to preview on the phone\./,
  );
});

test("the preview cache keeps only the most recent eight photos", async () => {
  const { fetch, call } = bridge(
    () => new Response(Buffer.alloc(3, 1), { headers: { "Content-Type": "image/jpeg" } }),
  );
  for (let i = 0; i < 9; i++)
    await call("djl/multipost/media", { threadId: "t-1", url: `photos/${i}.jpg`, offset: 0 });
  assert.equal(fetch.calls.length, 9);
  await call("djl/multipost/media", { threadId: "t-1", url: "photos/8.jpg", offset: 0 });
  assert.equal(fetch.calls.length, 9);
  await call("djl/multipost/media", { threadId: "t-1", url: "photos/0.jpg", offset: 0 });
  assert.equal(fetch.calls.length, 10);
});

test("open uploads count their declared size, so a phone cannot open many and fill them later", async () => {
  const { call } = bridge();
  const start = (uploadId, sizeBytes = 100 * 1024 * 1024) =>
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId,
      name: "a.mp4",
      sizeBytes,
      offset: 0,
      data: Buffer.alloc(4, 1).toString("base64"),
    });
  await start("a");
  await start("b");
  await assert.rejects(start("c"), /Too many uploads at once/);
});

test("at most four uploads can be open at once", async () => {
  const { call } = bridge();
  const start = (uploadId) =>
    call("djl/multipost/upload", {
      threadId: "t-1",
      uploadId,
      name: "a.jpg",
      sizeBytes: 8,
      offset: 0,
      data: Buffer.alloc(4, 1).toString("base64"),
    });
  for (const uploadId of ["1", "2", "3", "4"]) await start(uploadId);
  await assert.rejects(start("5"), /Too many uploads at once/);
});

test("a draft carries each account's own changes, and says when only the computer can show it", () => {
  const draft = (id, data, targets) => ({
    id,
    threadId: "t-1",
    revision: 2,
    kind: "dynamic",
    data,
    targets,
    scheduledAt: "2026-12-01T09:30:00.000Z",
    updatedAt: "2026-11-01T00:00:00Z",
  });
  const trimmed = phoneMultiPostState(
    {
      drafts: [
        draft("plain", { content: "Hi" }, [
          { accountId: "a1", adapterId: "x" },
          {
            accountId: "a2",
            adapterId: "x",
            overrides: {
              title: "For X",
              content: "Short one",
              images: [{ name: "x.jpg", url: "Media/x", type: "image/jpeg" }],
            },
          },
        ]),
        draft("cover", { content: "Hi", cover: { name: "c.jpg", url: "Media/c" } }, [
          { accountId: "a1", adapterId: "x" },
        ]),
        draft("extra", { content: "Hi" }, [
          { accountId: "a1", adapterId: "x", overrides: { tags: ["a"] } },
        ]),
      ],
    },
    "t-1",
  );
  const byId = Object.fromEntries(trimmed.drafts.map((d) => [d.id, d]));
  assert.deepEqual(byId.plain.targets, [
    { accountId: "a1", title: null, text: null, media: [] },
    {
      accountId: "a2",
      title: "For X",
      text: "Short one",
      media: [{ name: "x.jpg", url: "Media/x", type: "image/jpeg", size: null }],
    },
  ]);
  assert.equal(byId.plain.reviewOnComputer, false);
  assert.equal(byId.plain.scheduledAt, "2026-12-01T09:30:00.000Z");
  assert.equal(byId.cover.reviewOnComputer, true);
  assert.equal(byId.extra.reviewOnComputer, true);
});

test("a draft posted long ago stays posted even when its jobs are past the newest fifty", () => {
  const jobs = Array.from({ length: 60 }, (_, i) => ({
    id: `j-${i}`,
    draftId: i === 0 ? "old" : "new",
    revision: 1,
    accountId: "a1",
    threadId: "t-1",
    state: "published",
    createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(),
  }));
  const draft = (id) => ({
    id,
    threadId: "t-1",
    revision: 1,
    kind: "dynamic",
    data: { content: id },
    targets: [],
  });
  const trimmed = phoneMultiPostState(
    { drafts: [draft("old"), draft("new"), { ...draft("fresh") }], jobs },
    "t-1",
  );
  assert.equal(
    trimmed.jobs.some((j) => j.draftId === "old"),
    false,
  );
  const posted = Object.fromEntries(trimmed.drafts.map((d) => [d.id, d.posted]));
  assert.deepEqual(posted, { old: true, new: true, fresh: false });
});

// A job as the desktop stores it: its private snapshot, target and scope never reach the phone.
function rawJob(id = "j-1") {
  return {
    id,
    workspaceId: "w-1",
    threadId: "t-1",
    draftId: "d-1",
    revision: 2,
    accountId: "acc-1",
    adapterId: "x",
    snapshot: {
      scheduledAt: "2026-12-01T09:30:00.000Z",
      data: { content: "Hello", scheduledPublishTime: 1764581400 },
      targets: [{ accountId: "acc-1", extraConfig: { homeUrl: "https://hook" } }],
    },
    target: { accountId: "acc-1", adapterId: "x" },
    state: "queued",
    dueAt: "2026-12-01T09:30:00.000Z",
    submittedAt: null,
    grantId: null,
    evidence: null,
    error: null,
    createdAt: "2026-11-28T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
  };
}

const rawAccount = {
  id: "acc-1",
  workspaceId: "w-1",
  platformKey: "x",
  label: "X",
  status: "connected",
  identity: { provider: "x", accountId: "123", username: "djl" },
  autopilot: { dailyLimit: 5, expiresAt: "2026-12-28T00:00:00.000Z", timezone: "UTC" },
  createdAt: "2026-11-01T00:00:00.000Z",
};

const stateJob = (job) => phoneMultiPostState({ jobs: [job] }, job.threadId).jobs[0];
const stateAccount = (account) => phoneMultiPostState({ accounts: [account] }, "t-1").accounts[0];

test("setAutopilot returns the account trimmed like state, username kept", async () => {
  const { call } = bridge(() => new Response(JSON.stringify(rawAccount)));
  const account = await call("djl/multipost/setAutopilot", {
    threadId: "t-1",
    accountId: "acc-1",
    enabled: true,
  });
  assert.deepEqual(account, stateAccount(rawAccount));
  assert.equal(account.username, "djl");
  assert.equal("identity" in account, false);
});

test("connectAccount returns the account trimmed like state", async () => {
  const { call } = bridge(() => new Response(JSON.stringify(rawAccount)));
  const account = await call("djl/multipost/connectAccount", {
    threadId: "t-1",
    accountId: "acc-1",
  });
  assert.deepEqual(account, stateAccount(rawAccount));
});

test("verifyJob returns the job trimmed with scheduledAt", async () => {
  const { call } = bridge(() => new Response(JSON.stringify(rawJob())));
  const job = await call("djl/multipost/verifyJob", { threadId: "t-1", jobId: "j-1" });
  assert.deepEqual(job, stateJob(rawJob()));
  assert.equal(job.scheduledAt, "2026-12-01T09:30:00.000Z");
  for (const key of ["snapshot", "target", "workspaceId", "grantId"])
    assert.equal(key in job, false, key);
});

test("cancelJob and retryJob return the job trimmed like state", async () => {
  for (const method of ["djl/multipost/cancelJob", "djl/multipost/retryJob"]) {
    const { call } = bridge(() => new Response(JSON.stringify(rawJob())));
    const job = await call(method, { threadId: "t-1", jobId: "j-1" });
    assert.deepEqual(job, stateJob(rawJob()), method);
  }
});

test("openJob's confirmation passes through as it is", async () => {
  const { call } = bridge(() => new Response(JSON.stringify({ opened: true })));
  assert.deepEqual(await call("djl/multipost/openJob", { threadId: "t-1", jobId: "j-1" }), {
    opened: true,
  });
});

test("quickPost jobs are trimmed and skipped is kept", async () => {
  const skipped = [{ accountId: "acc-2", label: "Y", reason: "takes videos only" }];
  const { call } = bridge(
    () =>
      new Response(
        JSON.stringify({
          drafts: [{ id: "d-1", data: { content: "Hello" }, targets: [] }],
          jobs: [rawJob("j-1"), rawJob("j-2")],
          posted: true,
          needsApproval: false,
          skipped,
          message: "Queued for X.",
        }),
      ),
  );
  const result = await call("djl/multipost/quickPost", { threadId: "t-1", text: "Hello" });
  assert.deepEqual(result, {
    jobs: [stateJob(rawJob("j-1")), stateJob(rawJob("j-2"))],
    posted: true,
    needsApproval: false,
    skipped,
    message: "Queued for X.",
  });
});

test("submitDraft returns its jobs trimmed like state", async () => {
  const { call } = bridge(() => new Response(JSON.stringify([rawJob("j-1"), rawJob("j-2")])));
  const jobs = await call("djl/multipost/submitDraft", {
    threadId: "t-1",
    draftId: "d-1",
    revision: 2,
  });
  assert.deepEqual(jobs, [stateJob(rawJob("j-1")), stateJob(rawJob("j-2"))]);
});
