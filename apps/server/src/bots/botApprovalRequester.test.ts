import { BOT_APPROVAL_BODY_MAX, ThreadId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  parseBotApprovalRequest,
  registerBotApprovalRequester,
  requestBotApproval,
} from "./botApprovalRequester";

describe("parseBotApprovalRequest", () => {
  it("keeps the body's lines and puts the title and recipient on one line", () => {
    expect(
      parseBotApprovalRequest({
        kind: "email",
        title: "Reply to Dana\nabout the refund",
        body: "  Hi Dana,\n\nThe refund is on its way.  ",
        recipient: " dana@example.com ",
      }),
    ).toEqual({
      kind: "email",
      title: "Reply to Dana about the refund",
      body: "Hi Dana,\n\nThe refund is on its way.",
      recipient: "dana@example.com",
    });
  });

  it("defaults the kind to other and an empty recipient to none", () => {
    expect(parseBotApprovalRequest({ title: "Note", body: "Text", recipient: " " })).toMatchObject({
      kind: "other",
      recipient: null,
    });
  });

  it("refuses a missing title or body, an unknown kind and a body over the limit", () => {
    expect(() => parseBotApprovalRequest({ body: "x" })).toThrow(/title/);
    expect(() => parseBotApprovalRequest({ title: "x", body: " " })).toThrow(/body/);
    expect(() => parseBotApprovalRequest({ kind: "tweet", title: "x", body: "y" })).toThrow(/kind/);
    expect(() =>
      parseBotApprovalRequest({ title: "x", body: "y".repeat(BOT_APPROVAL_BODY_MAX + 1) }),
    ).toThrow(/shorten/);
  });
});

describe("requestBotApproval", () => {
  it("fails plainly when no bot service is running", async () => {
    await expect(
      requestBotApproval(ThreadId.makeUnsafe("t1"), { title: "x", body: "y" }),
    ).rejects.toThrow(/unavailable/);
  });

  it("tells the bot to wait and not send", async () => {
    const unregister = registerBotApprovalRequester(async (threadId, request) => ({
      id: "a1" as never,
      botId: "b1" as never,
      threadId,
      ...request,
      status: "pending",
      createdAt: "2026-12-02T10:00:00.000Z",
      resolvedAt: null,
      finalBody: null,
    }));
    try {
      const result = await requestBotApproval(ThreadId.makeUnsafe("t1"), {
        kind: "post",
        title: "Launch post",
        body: "We launched.",
      });
      expect(result).toMatchObject({ requested: true, id: "a1" });
      expect(result.next).toMatch(/Waiting for your owner's yes; don't send it/);
    } finally {
      unregister();
    }
  });
});
