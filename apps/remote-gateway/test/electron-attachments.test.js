const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createElectronAttachments,
  ATTACHMENT_EXPIRED_MESSAGE,
} = require("../src/electron-attachments");

function staging({ start = 1_000_000 } = {}) {
  let time = start;
  let next = 0;
  const attachments = createElectronAttachments({
    clock: () => time,
    makeId: () => `att-${++next}`,
  });
  return {
    attachments,
    advance(ms) {
      time += ms;
    },
  };
}

function upload(attachments, uploadId, bytes, { mimeType = "image/jpeg", chunk = 4 } = {}) {
  let result;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    const part = bytes.subarray(offset, offset + chunk);
    result = attachments.upload({
      uploadId,
      mimeType,
      sizeBytes: bytes.length,
      offset,
      data: part.toString("base64"),
      final: offset + chunk >= bytes.length,
    });
  }
  return result;
}

test("ordered chunks join into one staged attachment", () => {
  const { attachments } = staging();
  const bytes = Buffer.from("hello photo bytes");
  const first = attachments.upload({
    uploadId: "u1",
    mimeType: "image/png",
    sizeBytes: bytes.length,
    offset: 0,
    data: bytes.subarray(0, 5).toString("base64"),
  });
  assert.deepEqual(first, { received: 5 });
  const done = attachments.upload({
    uploadId: "u1",
    offset: 5,
    data: bytes.subarray(5).toString("base64"),
    final: true,
  });
  assert.deepEqual(done, { attachmentId: "att-1" });
  const resolved = attachments.resolveInput({
    threadId: "t",
    input: [{ type: "image", url: "djl-attachment:att-1" }],
  });
  assert.equal(resolved.input[0].url, `data:image/png;base64,${bytes.toString("base64")}`);
});

test("a chunk at the wrong offset is refused", () => {
  const { attachments } = staging();
  attachments.upload({
    uploadId: "u1",
    mimeType: "image/jpeg",
    sizeBytes: 8,
    offset: 0,
    data: Buffer.from("abcd").toString("base64"),
  });
  assert.throws(
    () => attachments.upload({ uploadId: "u1", offset: 2, data: "YWI=" }),
    /out of order/,
  );
  assert.throws(
    () => attachments.upload({ uploadId: "never-started", offset: 4, data: "YWI=" }),
    /out of order/,
  );
});

test("bad ids, types, sizes and chunks are refused", () => {
  const { attachments } = staging();
  const base = { uploadId: "u1", mimeType: "image/jpeg", sizeBytes: 3, offset: 0, data: "YWJj" };
  assert.throws(() => attachments.upload({ ...base, uploadId: "../x" }), /Invalid upload id/);
  assert.throws(() => attachments.upload({ ...base, mimeType: "image/svg+xml" }), /photo/);
  assert.throws(() => attachments.upload({ ...base, mimeType: "text/plain" }), /photo/);
  assert.throws(() => attachments.upload({ ...base, sizeBytes: 0 }), /Invalid upload size/);
  assert.throws(() => attachments.upload({ ...base, sizeBytes: 12 * 1024 * 1024 + 1 }), /12 MB/);
  assert.throws(() => attachments.upload({ ...base, data: "not base64!" }), /Invalid upload chunk/);
  const tooBig = Buffer.alloc(512 * 1024 + 3).toString("base64");
  assert.throws(
    () => attachments.upload({ ...base, sizeBytes: 600 * 1024, data: tooBig }),
    /Invalid upload chunk/,
  );
});

test("bytes past the declared size are refused and the upload is dropped", () => {
  const { attachments } = staging();
  assert.throws(
    () =>
      attachments.upload({
        uploadId: "u1",
        mimeType: "image/jpeg",
        sizeBytes: 2,
        offset: 0,
        data: "YWJj",
      }),
    /larger than its declared size/,
  );
  assert.throws(
    () => attachments.upload({ uploadId: "u1", offset: 3, data: "YQ==" }),
    /out of order/,
  );
});

test("a final chunk before every byte arrived is refused", () => {
  const { attachments } = staging();
  assert.throws(
    () =>
      attachments.upload({
        uploadId: "u1",
        mimeType: "image/jpeg",
        sizeBytes: 9,
        offset: 0,
        data: "YWJj",
        final: true,
      }),
    /incomplete/,
  );
});

test("a cancelled upload is forgotten", () => {
  const { attachments } = staging();
  attachments.upload({
    uploadId: "u1",
    mimeType: "image/jpeg",
    sizeBytes: 6,
    offset: 0,
    data: "YWJj",
  });
  assert.deepEqual(attachments.upload({ uploadId: "u1", cancel: true }), { cancelled: true });
  assert.throws(
    () => attachments.upload({ uploadId: "u1", offset: 3, data: "ZGVm" }),
    /out of order/,
  );
});

test("staged photos and idle uploads expire after ten minutes unused", () => {
  const { attachments, advance } = staging();
  const { attachmentId } = upload(attachments, "u1", Buffer.from("photo"));
  attachments.upload({
    uploadId: "u2",
    mimeType: "image/jpeg",
    sizeBytes: 6,
    offset: 0,
    data: "YWJj",
  });
  advance(10 * 60 * 1000 + 1);
  assert.throws(
    () =>
      attachments.resolveInput({
        input: [{ type: "image", url: `djl-attachment:${attachmentId}` }],
      }),
    { message: ATTACHMENT_EXPIRED_MESSAGE },
  );
  assert.throws(
    () => attachments.upload({ uploadId: "u2", offset: 3, data: "ZGVm" }),
    /out of order/,
  );
});

test("at most eight photos are staged or uploading at once", () => {
  const { attachments } = staging();
  for (let index = 0; index < 8; index++) upload(attachments, `u${index}`, Buffer.from("x"));
  assert.throws(() => upload(attachments, "u9", Buffer.from("x")), /Too many photos/);
});

test("staged and uploading bytes stay under 64 MB", () => {
  const { attachments } = staging();
  for (let index = 0; index < 5; index++)
    attachments.upload({
      uploadId: `u${index}`,
      mimeType: "image/jpeg",
      sizeBytes: 12 * 1024 * 1024,
      offset: 0,
      data: "YWJj",
    });
  assert.throws(
    () =>
      attachments.upload({
        uploadId: "u6",
        mimeType: "image/jpeg",
        sizeBytes: 4 * 1024 * 1024 + 1,
        offset: 0,
        data: "YWJj",
      }),
    /Too many photos/,
  );
  // Restarting one upload releases its own reservation first.
  assert.deepEqual(
    attachments.upload({
      uploadId: "u0",
      mimeType: "image/jpeg",
      sizeBytes: 12 * 1024 * 1024,
      offset: 0,
      data: "YWJj",
    }),
    { received: 3 },
  );
});

test("each image key the phone may use is replaced and the photo is consumed", () => {
  const { attachments } = staging();
  const a = upload(attachments, "a", Buffer.from("first"), { mimeType: "image/webp" }).attachmentId;
  const b = upload(attachments, "b", Buffer.from("second"), { mimeType: "image/gif" }).attachmentId;
  const params = {
    threadId: "t",
    input: [
      { type: "text", text: "look" },
      { type: "image", image_url: `djl-attachment:${a}` },
      { type: "image", url: "data:image/png;base64,iVBORw0KGgo=" },
      { type: "image", imageUrl: `djl-attachment:${b}` },
    ],
  };
  const resolved = attachments.resolveInput(params);
  assert.deepEqual(resolved.input, [
    { type: "text", text: "look" },
    {
      type: "image",
      image_url: `data:image/webp;base64,${Buffer.from("first").toString("base64")}`,
    },
    { type: "image", url: "data:image/png;base64,iVBORw0KGgo=" },
    {
      type: "image",
      imageUrl: `data:image/gif;base64,${Buffer.from("second").toString("base64")}`,
    },
  ]);
  assert.equal(resolved.threadId, "t");
  // The request the phone sent is not rewritten in place.
  assert.equal(params.input[1].image_url, `djl-attachment:${a}`);
  assert.throws(() => attachments.resolveInput(params), { message: ATTACHMENT_EXPIRED_MESSAGE });
});

test("an unknown photo id fails the request", () => {
  const { attachments } = staging();
  assert.throws(
    () => attachments.resolveInput({ input: [{ type: "image", url: "djl-attachment:nope" }] }),
    { message: ATTACHMENT_EXPIRED_MESSAGE },
  );
});

test("a request without staged photos passes through unchanged", () => {
  const { attachments } = staging();
  const params = { threadId: "t", input: [{ type: "image", url: "data:image/png;base64,YQ==" }] };
  assert.equal(attachments.resolveInput(params), params);
  const none = { threadId: "t" };
  assert.equal(attachments.resolveInput(none), none);
});

test("stop forgets every upload and staged photo", () => {
  const { attachments } = staging();
  const { attachmentId } = upload(attachments, "u1", Buffer.from("x"));
  attachments.stop();
  assert.throws(
    () =>
      attachments.resolveInput({
        input: [{ type: "image", url: `djl-attachment:${attachmentId}` }],
      }),
    { message: ATTACHMENT_EXPIRED_MESSAGE },
  );
});
