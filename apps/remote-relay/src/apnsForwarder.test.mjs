import http from "node:http";
import http2 from "node:http2";
import { afterEach, describe, expect, it } from "vitest";

import { createApnsForwarder } from "../vps/apns-forwarder.mjs";

const listen = (server) =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));

describe("APNs HTTP/2 forwarder", () => {
  const closers = [];
  afterEach(async () => {
    for (const close of closers.splice(0)) await close();
  });

  const start = async (respond) => {
    // A fake APNs that speaks only HTTP/2 (cleartext here, TLS in production).
    const seen = [];
    const apple = http2.createServer();
    apple.on("stream", (stream, headers) => {
      let body = "";
      stream.on("data", (chunk) => (body += chunk));
      stream.on("end", () => {
        seen.push({ headers, body });
        const [status, reply] = respond(headers);
        stream.respond({ ":status": status, "content-type": "application/json" });
        stream.end(reply);
      });
    });
    const applePort = await listen(apple);
    const forwarder = createApnsForwarder({
      hosts: {
        sandbox: `http://127.0.0.1:${applePort}`,
        production: `http://127.0.0.1:${applePort}`,
      },
    });
    const server = http.createServer(forwarder.handler);
    const port = await listen(server);
    closers.push(async () => {
      forwarder.close();
      await new Promise((r) => server.close(r));
      await new Promise((r) => apple.close(r));
    });
    return { seen, url: `http://127.0.0.1:${port}` };
  };

  const token = "ab".repeat(32);

  it("forwards an HTTP/1.1 push to APNs over HTTP/2 and passes Apple's answer back", async () => {
    const { seen, url } = await start(() => [400, JSON.stringify({ reason: "BadDeviceToken" })]);
    const response = await fetch(`${url}/sandbox/3/device/${token}`, {
      method: "POST",
      headers: {
        authorization: "bearer jwt",
        "apns-topic": "app.djl.mobile",
        "apns-push-type": "alert",
        "content-type": "application/json",
        cookie: "never-forwarded",
      },
      body: JSON.stringify({ aps: { alert: "hi" } }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ reason: "BadDeviceToken" });
    expect(seen).toHaveLength(1);
    expect(seen[0].headers[":path"]).toBe(`/3/device/${token}`);
    expect(seen[0].headers["apns-topic"]).toBe("app.djl.mobile");
    expect(seen[0].headers.authorization).toBe("bearer jwt");
    expect(seen[0].headers.cookie).toBeUndefined();
    expect(JSON.parse(seen[0].body)).toEqual({ aps: { alert: "hi" } });
  });

  it("returns 200 when Apple accepts the push", async () => {
    const { url } = await start(() => [200, ""]);
    const response = await fetch(`${url}/production/3/device/${token}`, {
      method: "POST",
      body: "{}",
    });
    expect(response.status).toBe(200);
  });

  it("refuses anything that is not a push to a device", async () => {
    const { seen, url } = await start(() => [200, ""]);
    for (const [path, method] of [
      ["/sandbox/3/device/not-hex!", "POST"],
      ["/elsewhere/3/device/" + token, "POST"],
      ["/sandbox/3/device/" + token, "GET"],
      ["/sandbox/../admin", "POST"],
    ]) {
      const response = await fetch(url + path, {
        method,
        ...(method === "POST" ? { body: "{}" } : {}),
      });
      expect(response.status).toBe(404);
    }
    expect(seen).toHaveLength(0);
  });

  it("refuses oversized payloads", async () => {
    const { seen, url } = await start(() => [200, ""]);
    const response = await fetch(`${url}/sandbox/3/device/${token}`, {
      method: "POST",
      body: "x".repeat(6000),
    });
    expect(response.status).toBe(413);
    expect(seen).toHaveLength(0);
  });

  it("answers its health check", async () => {
    const { url } = await start(() => [200, ""]);
    expect((await fetch(`${url}/health`)).status).toBe(200);
  });
});
