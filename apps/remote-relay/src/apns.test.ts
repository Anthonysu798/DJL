import { afterEach, describe, expect, it, vi } from "vitest";

import { buildGenericPushPayload, normalizeDeviceToken, sendGenericPush } from "./apns";

describe("generic DJL push payload", () => {
  it("contains routing metadata but never transcript content", () => {
    const payload = buildGenericPushPayload({
      threadId: "thread-123",
      turnId: "turn-456",
      result: "completed",
    });

    expect(payload).toEqual({
      aps: {
        alert: {
          title: "DJL task finished",
          body: "Open DJL to review the result.",
        },
        sound: "default",
      },
      source: "djl.runCompletion",
      threadId: "thread-123",
      turnId: "turn-456",
      result: "completed",
    });
    expect(JSON.stringify(payload)).not.toMatch(/prompt|response|preview|message/i);
  });

  it("asks the person to answer when an agent is waiting on them", () => {
    const payload = buildGenericPushPayload({
      threadId: "thread-123",
      turnId: "turn-456",
      result: "attention",
    });

    expect(payload).toEqual({
      aps: {
        alert: { title: "An agent needs your answer", body: "Open DJL to reply." },
        sound: "default",
      },
      source: "codex.structuredUserInput",
      threadId: "thread-123",
      turnId: "turn-456",
    });
    expect(JSON.stringify(payload)).not.toMatch(/prompt|response|preview|message/i);
  });

  it("accepts only canonical APNs tokens", () => {
    expect(normalizeDeviceToken("AA bb-01")).toBe("aabb01");
    expect(normalizeDeviceToken("xyz")).toBeNull();
    expect(normalizeDeviceToken("ab".repeat(101))).toBeNull();
  });
});

const configuration = async () => {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const body = btoa(String.fromCharCode(...pkcs8));
  return {
    APNS_TEAM_ID: "TEAM123456",
    APNS_KEY_ID: "KEY1234567",
    APNS_BUNDLE_ID: "app.djl.mobile",
    APNS_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`,
  };
};
const input = (environment: "development" | "production") => ({
  deviceToken: "ab".repeat(32),
  environment,
  threadId: "thread-1",
  result: "completed" as const,
});

describe("APNs delivery route", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts through the HTTP/2 forwarder when the VPS binds one", async () => {
    const calls: { url: string; init?: RequestInit | undefined }[] = [];
    const APNS_FORWARDER = {
      fetch: async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return new Response(null, { status: 200 });
      },
    };
    const direct = vi.fn();
    vi.stubGlobal("fetch", direct);
    const config = { ...(await configuration()), APNS_FORWARDER };

    expect(await sendGenericPush(config, input("development"))).toEqual({ ok: true });
    expect(await sendGenericPush(config, input("production"))).toEqual({ ok: true });

    expect(direct).not.toHaveBeenCalled();
    expect(calls.map((call) => call.url)).toEqual([
      `http://apns-forwarder/sandbox/3/device/${"ab".repeat(32)}`,
      `http://apns-forwarder/production/3/device/${"ab".repeat(32)}`,
    ]);
    const headers = calls[0]!.init!.headers as Record<string, string>;
    expect(headers["apns-topic"]).toBe("app.djl.mobile");
    expect(headers.authorization).toMatch(/^bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it("reports Apple's reason from the forwarder", async () => {
    const APNS_FORWARDER = {
      fetch: async () => Response.json({ reason: "BadDeviceToken" }, { status: 400 }),
    };
    const config = { ...(await configuration()), APNS_FORWARDER };
    expect(await sendGenericPush(config, input("development"))).toEqual({
      ok: false,
      reason: "BadDeviceToken",
    });
  });

  it("reports an unreachable forwarder instead of throwing", async () => {
    const APNS_FORWARDER = {
      fetch: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    };
    const config = { ...(await configuration()), APNS_FORWARDER };
    expect(await sendGenericPush(config, input("production"))).toEqual({
      ok: false,
      reason: "apns_forwarder_unreachable",
    });
  });

  it("calls Apple directly when no forwarder is bound", async () => {
    const direct = vi.fn(async (_url: string) => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", direct);
    expect(await sendGenericPush(await configuration(), input("development"))).toEqual({
      ok: true,
    });
    expect(direct.mock.calls[0]![0]).toBe(
      `https://api.sandbox.push.apple.com/3/device/${"ab".repeat(32)}`,
    );
  });
});
