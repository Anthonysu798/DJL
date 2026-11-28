// FILE: electron-multipost.js
// Purpose: The phone's MultiPost methods. Each builds one allowed command and sends it to the
//          desktop's loopback MultiPost route as the remote owner; uploads arrive in chunks.
// Layer: CLI helper
// Exports: createElectronMultiPost, phoneMultiPostState

const NO_ENDPOINT_MESSAGE = "Posting needs the DJL desktop app.";
const ACTOR_HEADER = "X-DJL-MultiPost-Actor";
const ACTOR = "remote-owner";
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const UPLOAD_CHUNK_MAX_BYTES = 512 * 1024;
const DOWNLOAD_CHUNK_BYTES = 384 * 1024;
const UPLOAD_IDLE_MS = 10 * 60 * 1000;
const UPLOAD_BUFFER_MAX_BYTES = 200 * 1024 * 1024;
const UPLOAD_OPEN_MAX = 4;
const PREVIEW_MAX_BYTES = 20 * 1024 * 1024;
const PREVIEW_CACHE_MS = 5 * 60 * 1000;
const PREVIEW_CACHE_MAX = 8;
const UPLOAD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MEDIA_URL_PATTERN = /^Media\/[a-f0-9-]{36}$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const STATE_DRAFTS = 20;
const STATE_JOBS = 50;
// The photo and video subset of the server's media types (handler.ts).
const MEDIA_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

function id(value, label = "id") {
  if (typeof value !== "string" || !value.trim() || value.length > 200)
    throw new Error(`Invalid ${label}.`);
  return value;
}

function revision(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid revision.");
  return value;
}

function text(value, max = 100_000) {
  return typeof value === "string" && value.length <= max ? value : null;
}

function mediaList(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.length > 20) throw new Error("Invalid media.");
  return value.map((file) => {
    if (!file || typeof file.url !== "string" || !MEDIA_URL_PATTERN.test(file.url))
      throw new Error("Upload the photo or video first");
    return {
      name: id(file.name, "file name"),
      url: file.url,
      ...(typeof file.type === "string" ? { type: file.type } : {}),
      ...(Number.isSafeInteger(file.size) ? { size: file.size } : {}),
    };
  });
}

function quickPost(params) {
  const media = mediaList(params.media);
  const accountIds =
    params.accountIds == null
      ? null
      : Array.isArray(params.accountIds)
        ? params.accountIds.map((value) => id(value, "account"))
        : (() => {
            throw new Error("Invalid accounts.");
          })();
  const scheduledAt =
    params.scheduledAt == null
      ? null
      : typeof params.scheduledAt === "string" && !Number.isNaN(Date.parse(params.scheduledAt))
        ? params.scheduledAt
        : (() => {
            throw new Error("Invalid schedule time.");
          })();
  const title = text(params.title, 500);
  return {
    action: "quick-post",
    post: {
      text: text(params.text) ?? "",
      ...(title ? { title } : {}),
      ...(media?.length ? { media } : {}),
      ...(accountIds?.length ? { accountIds } : {}),
      ...(scheduledAt ? { scheduledAt } : {}),
    },
  };
}

// One phone method → one backend command, built from named fields only.
const COMMANDS = {
  "djl/multipost/quickPost": quickPost,
  "djl/multipost/approveDraft": (p) => ({
    action: "approve-draft",
    draftId: id(p.draftId, "draft"),
    revision: revision(p.revision),
  }),
  "djl/multipost/submitDraft": (p) => ({
    action: "submit-draft",
    draftId: id(p.draftId, "draft"),
    revision: revision(p.revision),
  }),
  "djl/multipost/verifyJob": (p) => ({ action: "verify-job", jobId: id(p.jobId, "job") }),
  "djl/multipost/openJob": (p) => ({ action: "open-job", jobId: id(p.jobId, "job") }),
  "djl/multipost/cancelJob": (p) => ({ action: "cancel-job", jobId: id(p.jobId, "job") }),
  "djl/multipost/retryJob": (p) => ({ action: "retry-job", jobId: id(p.jobId, "job") }),
  "djl/multipost/setAutopilot": (p) => ({
    action: "set-autopilot",
    accountId: id(p.accountId, "account"),
    enabled: p.enabled === true,
  }),
  "djl/multipost/connectAccount": (p) => ({
    action: "connect-account",
    accountId: id(p.accountId, "account"),
  }),
};

function at(value) {
  const time = Date.parse(value ?? "");
  return Number.isNaN(time) ? 0 : time;
}

function draftMedia(data) {
  const files = [
    ...(Array.isArray(data?.images) ? data.images : []),
    ...(Array.isArray(data?.videos) ? data.videos : []),
    ...(data?.video ? [data.video] : []),
  ];
  return files
    .filter((file) => file && typeof file.url === "string")
    .map((file) => ({
      name: file.name ?? "",
      url: file.url,
      type: file.type ?? null,
      size: file.size ?? null,
    }));
}

// What the phone's card shows of a post; anything else is reviewed on the computer.
const PHONE_SHOWN_FIELDS = new Set([
  "title",
  "content",
  "description",
  "images",
  "videos",
  "video",
]);
const COMPUTER_ONLY_FIELDS = [
  "cover",
  "verticalCover",
  "horizontalCover",
  "audio",
  "wordFileData",
  "htmlContent",
  "markdownContent",
];

function present(value) {
  return value !== undefined && value !== null && value !== "";
}

function draftTarget(target) {
  const overrides = target?.overrides ?? {};
  return {
    accountId: target?.accountId,
    title: overrides.title ?? null,
    text: overrides.content ?? overrides.description ?? null,
    media: draftMedia(overrides),
  };
}

function reviewOnComputer(draft) {
  if (COMPUTER_ONLY_FIELDS.some((key) => present(draft.data?.[key]))) return true;
  return (Array.isArray(draft.targets) ? draft.targets : []).some((target) =>
    Object.entries(target?.overrides ?? {}).some(
      ([key, value]) => present(value) && !PHONE_SHOWN_FIELDS.has(key),
    ),
  );
}

function phoneAccount(account) {
  return {
    id: account.id,
    platformKey: account.platformKey,
    label: account.label,
    status: account.status,
    username: account.identity?.username ?? null,
    autopilot: account.autopilot ?? null,
  };
}

function phoneJob(job) {
  return {
    id: job.id,
    draftId: job.draftId,
    revision: job.revision,
    accountId: job.accountId,
    state: job.state,
    dueAt: job.dueAt ?? null,
    createdAt: job.createdAt ?? null,
    submittedAt: job.submittedAt ?? null,
    autopilot: job.autopilot === true,
    retriedAt: job.retriedAt ?? null,
    error: job.error ?? null,
    scheduledAt: job.snapshot?.scheduledAt ?? null,
    scheduledPublishTime: job.snapshot?.data?.scheduledPublishTime ?? null,
    text: (job.snapshot?.data?.content ?? "").slice(0, 280),
    evidence: job.evidence
      ? {
          postUrl: job.evidence.postUrl ?? null,
          requiresManual: job.evidence.requiresManual === true,
          message: job.evidence.message ?? null,
        }
      : null,
  };
}

const phoneJobs = (jobs) => (Array.isArray(jobs) ? jobs.map(phoneJob) : []);

// Command results in the shape state gives the phone. Unlisted methods pass through
// (approveDraft's draft is not read by the phone; openJob returns { opened: true }).
const RESULTS = {
  "djl/multipost/quickPost": (result) => ({
    jobs: phoneJobs(result?.jobs),
    posted: result?.posted === true,
    needsApproval: result?.needsApproval === true,
    skipped: Array.isArray(result?.skipped) ? result.skipped : [],
    message: result?.message ?? "",
  }),
  "djl/multipost/submitDraft": phoneJobs,
  "djl/multipost/verifyJob": phoneJob,
  "djl/multipost/cancelJob": phoneJob,
  "djl/multipost/retryJob": phoneJob,
  "djl/multipost/setAutopilot": phoneAccount,
  "djl/multipost/connectAccount": phoneAccount,
};

/** MultiPost state for one chat, small enough for a relay frame. */
function phoneMultiPostState(state, threadId) {
  const seen = new Set();
  const capabilities = [];
  for (const cap of Array.isArray(state?.capabilities) ? state.capabilities : []) {
    const key = `${cap.platformKey}|${cap.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    capabilities.push({
      platformKey: cap.platformKey,
      kind: cap.kind,
      displayName: cap.displayName,
      identitySupported: cap.identitySupported === true,
    });
  }
  const allJobs = (Array.isArray(state?.jobs) ? state.jobs : []).filter(
    (job) => job.threadId === threadId,
  );
  // From every job, so a draft whose jobs are past the newest fifty stays posted.
  const postedRevisions = new Set(allJobs.map((job) => `${job.draftId}|${job.revision}`));
  const drafts = (Array.isArray(state?.drafts) ? state.drafts : [])
    .filter((draft) => draft.threadId === threadId)
    .toSorted((a, b) => at(b.updatedAt ?? b.createdAt) - at(a.updatedAt ?? a.createdAt))
    .slice(0, STATE_DRAFTS)
    .map((draft) => ({
      id: draft.id,
      revision: draft.revision,
      approvedRevision: draft.approvedRevision ?? null,
      kind: draft.kind,
      title: draft.data?.title ?? "",
      text: draft.data?.content ?? draft.data?.description ?? "",
      media: draftMedia(draft.data),
      accountIds: (Array.isArray(draft.targets) ? draft.targets : []).map((t) => t.accountId),
      targets: (Array.isArray(draft.targets) ? draft.targets : []).map(draftTarget),
      reviewOnComputer: reviewOnComputer(draft),
      posted: postedRevisions.has(`${draft.id}|${draft.revision}`),
      scheduledAt: draft.scheduledAt ?? null,
    }));
  const jobs = allJobs
    .toSorted((a, b) => at(b.createdAt) - at(a.createdAt))
    .slice(0, STATE_JOBS)
    .map(phoneJob);
  return {
    accounts: (Array.isArray(state?.accounts) ? state.accounts : []).map(phoneAccount),
    capabilities,
    drafts,
    jobs,
    runtimeAvailable: state?.runtimeAvailable === true,
    currentTime: state?.currentTime ?? null,
    localTimezone: state?.localTimezone ?? null,
  };
}

// Frees the chunks as the file is joined, so a file is not held twice.
function takeBody(entry) {
  const body = Buffer.concat(entry.chunks, entry.received);
  entry.chunks = [];
  return body;
}

function decodeChunk(data) {
  const maxChars = Math.ceil(UPLOAD_CHUNK_MAX_BYTES / 3) * 4;
  if (typeof data !== "string" || data.length > maxChars || !BASE64_PATTERN.test(data))
    throw new Error("Invalid upload chunk.");
  return Buffer.from(data, "base64");
}

function createElectronMultiPost({ endpoint = null, fetchImpl = (url, init) => fetch(url, init) }) {
  const uploads = new Map();
  const previews = new Map();

  // HTTP shares the WebSocket endpoint's origin and token; the URL is never logged.
  function backendHttp() {
    if (!endpoint) throw new Error(NO_ENDPOINT_MESSAGE);
    return async (pathname, { method, query = {}, headers = {}, body }) => {
      const url = new URL(endpoint);
      if (url.protocol === "ws:") url.protocol = "http:";
      else if (url.protocol === "wss:") url.protocol = "https:";
      url.pathname = pathname;
      for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value));
      let response;
      try {
        response = await fetchImpl(url.toString(), {
          method,
          headers: { [ACTOR_HEADER]: ACTOR, ...headers },
          ...(body !== undefined ? { body } : {}),
        });
      } catch {
        throw new Error("Could not reach the DJL desktop app.");
      }
      if (!response.ok) {
        const message = (await response.text().catch(() => "")).trim().slice(0, 300);
        throw new Error(message || `MultiPost request failed (${response.status}).`);
      }
      return response;
    };
  }

  async function command(threadId, built) {
    const http = backendHttp();
    const response = await http("/api/multipost/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: id(threadId, "chat"), command: built }),
    });
    return response.json();
  }

  async function upload(params) {
    expireUploads();
    const uploadId = params?.uploadId;
    if (typeof uploadId !== "string" || !UPLOAD_ID_PATTERN.test(uploadId))
      throw new Error("Invalid upload id.");
    if (params.cancel === true) {
      uploads.delete(uploadId);
      return { cancelled: true };
    }
    const offset = params.offset;
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid upload offset.");
    let entry = uploads.get(uploadId);
    if (offset === 0) {
      const sizeBytes = params.sizeBytes;
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1)
        throw new Error("Invalid upload size.");
      if (sizeBytes > MAX_FILE_BYTES) throw new Error("Photos and videos can be up to 100 MB.");
      const name = id(params.name, "file name");
      const type = MEDIA_TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
      if (!type) throw new Error("Choose a photo or video.");
      // Declared sizes, so open uploads cannot grow past the cap later.
      uploads.delete(uploadId);
      let reserved = 0;
      for (const other of uploads.values()) reserved += other.sizeBytes;
      if (uploads.size >= UPLOAD_OPEN_MAX || reserved + sizeBytes > UPLOAD_BUFFER_MAX_BYTES)
        throw new Error("Too many uploads at once. Try again in a moment.");
      entry = {
        threadId: id(params.threadId, "chat"),
        name,
        type,
        sizeBytes,
        chunks: [],
        received: 0,
        touchedAt: 0,
      };
      uploads.set(uploadId, entry);
    }
    if (!entry || offset !== entry.received) throw new Error("Upload out of order");
    const chunk = decodeChunk(params.data);
    if (entry.received + chunk.length > entry.sizeBytes) {
      uploads.delete(uploadId);
      throw new Error("Upload is larger than its declared size.");
    }
    entry.chunks.push(chunk);
    entry.received += chunk.length;
    entry.touchedAt = Date.now();
    if (params.final !== true) return { received: entry.received };
    uploads.delete(uploadId);
    if (entry.received !== entry.sizeBytes) throw new Error("Upload is incomplete.");
    const http = backendHttp();
    const response = await http("/api/multipost/media", {
      method: "POST",
      query: { threadId: entry.threadId },
      headers: {
        "Content-Type": entry.type,
        "X-DJL-Filename": encodeURIComponent(entry.name),
      },
      body: takeBody(entry),
    });
    return { file: await response.json() };
  }

  function expireUploads() {
    const cutoff = Date.now() - UPLOAD_IDLE_MS;
    for (const [key, entry] of uploads) if (entry.touchedAt < cutoff) uploads.delete(key);
  }

  /** Reads a response body, stopping as soon as it passes [max] bytes. */
  async function readCapped(response, max) {
    const tooLarge = () => new Error("Too large to preview on the phone.");
    if (Number(response.headers.get("content-length") || 0) > max) {
      await response.body?.cancel().catch(() => undefined);
      throw tooLarge();
    }
    if (!response.body) return Buffer.alloc(0);
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) {
        await reader.cancel().catch(() => undefined);
        throw tooLarge();
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, total);
  }

  async function media(params) {
    const threadId = id(params?.threadId, "chat");
    const url = params?.url;
    let pathname, query;
    if (typeof url === "string" && MEDIA_URL_PATTERN.test(url)) {
      pathname = `/api/multipost/media/${url.slice("Media/".length)}`;
      query = { threadId };
    } else if (
      typeof url === "string" &&
      url.length <= 500 &&
      !url.startsWith("/") &&
      !url.includes("..") &&
      !/^[a-z]+:/i.test(url)
    ) {
      pathname = "/api/multipost/media/source";
      query = { threadId, path: url };
    } else {
      throw new Error("Invalid media.");
    }
    const offset = params.offset ?? 0;
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid media offset.");
    const key = `${threadId}|${url}`;
    const time = Date.now();
    for (const [k, entry] of previews) if (entry.expiresAt <= time) previews.delete(k);
    let entry = previews.get(key);
    if (entry) {
      previews.delete(key);
      previews.set(key, entry);
    } else {
      const http = backendHttp();
      entry = {
        promise: (async () => {
          const response = await http(pathname, { method: "GET", query });
          const bytes = await readCapped(response, PREVIEW_MAX_BYTES);
          const type = (response.headers.get("content-type") || "").split(";")[0].trim();
          return { bytes, mimeType: type || "application/octet-stream" };
        })(),
        expiresAt: 0,
      };
      previews.set(key, entry);
      // Keeps the newest few: Map order is insertion order, and a hit re-inserts.
      while (previews.size > PREVIEW_CACHE_MAX) previews.delete(previews.keys().next().value);
      entry.promise.catch(() => {
        if (previews.get(key) === entry) previews.delete(key);
      });
    }
    entry.expiresAt = time + PREVIEW_CACHE_MS;
    const { bytes, mimeType } = await entry.promise;
    if (offset > bytes.length) throw new Error("Invalid media offset.");
    const end = Math.min(offset + DOWNLOAD_CHUNK_BYTES, bytes.length);
    return {
      data: bytes.subarray(offset, end).toString("base64"),
      offset,
      sizeBytes: bytes.length,
      mimeType,
      done: end >= bytes.length,
    };
  }

  // Each workspace's absolute root reaches the phone on purpose, unredacted: only the owner's
  // own paired phone (the remote-owner actor) can ask, and it matches the chat's workspace by
  // root and passes the root back to open Accounts on the computer.
  async function workspaces(params) {
    const http = backendHttp();
    const threadId = params?.threadId == null ? null : id(params.threadId, "chat");
    const response = await http("/api/multipost/workspaces", {
      method: "GET",
      query: threadId ? { threadId } : {},
    });
    return response.json();
  }

  // Returns undefined for a method that is not a MultiPost method.
  function handleRequest(method, params) {
    if (typeof method !== "string" || !method.startsWith("djl/multipost/")) return undefined;
    const p = params && typeof params === "object" ? params : {};
    if (method === "djl/multipost/workspaces") return workspaces(p);
    if (method === "djl/multipost/upload") return upload(p);
    if (method === "djl/multipost/media") return media(p);
    if (method === "djl/multipost/state")
      return (async () =>
        phoneMultiPostState(await command(p.threadId, { action: "state" }), p.threadId))();
    const build = COMMANDS[method];
    if (!build) return undefined;
    const trim = RESULTS[method] ?? ((result) => result);
    return (async () => trim(await command(p.threadId, build(p))))();
  }

  function stop() {
    uploads.clear();
    previews.clear();
  }

  return { handleRequest, stop };
}

module.exports = { createElectronMultiPost, phoneMultiPostState };
