// FILE: electron-attachments.js
// Purpose: Chat photos the phone stages on the computer in chunks before sending a turn, so a
//          message with several photos never has to fit in one relay frame. The turn then names
//          each photo as `djl-attachment:<id>` and the bridge puts the bytes back in.
// Layer: CLI helper
// Exports: createElectronAttachments, ATTACHMENT_EXPIRED_MESSAGE

const { randomUUID } = require("crypto");

const ATTACHMENT_REF_PREFIX = "djl-attachment:";
const ATTACHMENT_EXPIRED_MESSAGE = "A photo expired before it was sent. Attach it again.";
const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const UPLOAD_CHUNK_MAX_BYTES = 512 * 1024;
const IDLE_MS = 10 * 60 * 1000;
// Open uploads and staged photos share these caps.
const MAX_ENTRIES = 8;
const MAX_TOTAL_BYTES = 64 * 1024 * 1024;
const MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const IMAGE_KEYS = ["url", "image_url", "imageUrl"];
const UPLOAD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

function decodeChunk(data) {
  const maxChars = Math.ceil(UPLOAD_CHUNK_MAX_BYTES / 3) * 4;
  if (typeof data !== "string" || data.length > maxChars || !BASE64_PATTERN.test(data))
    throw new Error("Invalid upload chunk.");
  return Buffer.from(data, "base64");
}

function createElectronAttachments({ clock = () => Date.now(), makeId = () => randomUUID() } = {}) {
  const uploads = new Map();
  const staged = new Map();

  function expire() {
    const cutoff = clock() - IDLE_MS;
    for (const map of [uploads, staged])
      for (const [key, entry] of map) if (entry.touchedAt < cutoff) map.delete(key);
  }

  function upload(params) {
    expire();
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
      const mimeType = params.mimeType;
      if (!MIME_TYPES.has(mimeType)) throw new Error("Choose a JPEG, PNG, WebP or GIF photo.");
      const sizeBytes = params.sizeBytes;
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1)
        throw new Error("Invalid upload size.");
      if (sizeBytes > MAX_ATTACHMENT_BYTES) throw new Error("Photos can be up to 12 MB.");
      // Declared sizes, so open uploads cannot grow past the cap later.
      uploads.delete(uploadId);
      let reserved = 0;
      for (const other of uploads.values()) reserved += other.sizeBytes;
      for (const other of staged.values()) reserved += other.bytes.length;
      if (uploads.size + staged.size >= MAX_ENTRIES || reserved + sizeBytes > MAX_TOTAL_BYTES)
        throw new Error("Too many photos at once. Try again in a moment.");
      entry = { mimeType, sizeBytes, chunks: [], received: 0, touchedAt: 0 };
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
    entry.touchedAt = clock();
    if (params.final !== true) return { received: entry.received };
    uploads.delete(uploadId);
    if (entry.received !== entry.sizeBytes) throw new Error("Upload is incomplete.");
    const attachmentId = makeId();
    staged.set(attachmentId, {
      mimeType: entry.mimeType,
      bytes: Buffer.concat(entry.chunks, entry.received),
      touchedAt: clock(),
    });
    entry.chunks = [];
    return { attachmentId };
  }

  /**
   * Returns turn params whose `djl-attachment:<id>` image items carry the staged bytes as a
   * data URL under the same key, and forgets those photos. The params are returned unchanged
   * when they name none; an unknown or expired id throws and consumes nothing.
   */
  function resolveInput(params) {
    const input = params?.input;
    const named = (item) =>
      item && typeof item === "object" && item.type === "image"
        ? IMAGE_KEYS.find(
            (key) => typeof item[key] === "string" && item[key].startsWith(ATTACHMENT_REF_PREFIX),
          )
        : undefined;
    if (!Array.isArray(input) || !input.some(named)) return params;
    expire();
    const used = new Set();
    const resolved = input.map((item) => {
      const key = named(item);
      if (!key) return item;
      const attachmentId = item[key].slice(ATTACHMENT_REF_PREFIX.length);
      const entry = staged.get(attachmentId);
      if (!entry) throw new Error(ATTACHMENT_EXPIRED_MESSAGE);
      used.add(attachmentId);
      return { ...item, [key]: `data:${entry.mimeType};base64,${entry.bytes.toString("base64")}` };
    });
    for (const attachmentId of used) staged.delete(attachmentId);
    return { ...params, input: resolved };
  }

  function stop() {
    uploads.clear();
    staged.clear();
  }

  return { upload, resolveInput, stop };
}

module.exports = { createElectronAttachments, ATTACHMENT_EXPIRED_MESSAGE };
