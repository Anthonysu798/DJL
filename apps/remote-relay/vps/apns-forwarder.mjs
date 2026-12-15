// FILE: apns-forwarder.mjs
// Purpose: Lets the self-hosted relay reach APNs. APNs speaks only HTTP/2 and a workerd fetch
// speaks HTTP/1.1, so the relay posts here over the private compose network (service binding
// APNS_FORWARDER) and this forwards the same request to Apple over HTTP/2.
// Accepts only POST /{sandbox|production}/3/device/<hex token>, Apple's push headers and a small
// JSON body. Never logs tokens, headers or payloads.
import http from "node:http";
import http2 from "node:http2";

const HOSTS = {
  sandbox: "https://api.sandbox.push.apple.com",
  production: "https://api.push.apple.com",
};
const ROUTE = /^\/(sandbox|production)\/3\/device\/([0-9a-f]{6,200})$/;
const FORWARDED_HEADERS = [
  "authorization",
  "apns-topic",
  "apns-push-type",
  "apns-priority",
  "apns-expiration",
  "apns-collapse-id",
  "apns-id",
  "content-type",
];
const MAX_BODY = 5120;
const TIMEOUT_MS = 10_000;

const reply = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body === undefined ? "" : JSON.stringify(body));
};

export function createApnsForwarder({ connect = http2.connect, hosts = HOSTS } = {}) {
  const sessions = new Map();
  const session = (environment) => {
    const open = sessions.get(environment);
    if (open && !open.closed && !open.destroyed) return open;
    const next = connect(hosts[environment]);
    const drop = () => {
      if (sessions.get(environment) === next) sessions.delete(environment);
    };
    next.on("close", drop);
    next.on("goaway", drop);
    next.on("error", drop);
    sessions.set(environment, next);
    return next;
  };

  const handler = (req, res) => {
    if (req.method === "GET" && req.url === "/health") return reply(res, 200, { ok: true });
    const route = req.method === "POST" ? ROUTE.exec(req.url ?? "") : null;
    if (!route) return reply(res, 404, { reason: "not_found" });
    const [, environment, token] = route;
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reply(res, 413, { reason: "payload_too_large" });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (res.headersSent) return;
      const headers = { ":method": "POST", ":path": `/3/device/${token}` };
      for (const name of FORWARDED_HEADERS) {
        const value = req.headers[name];
        if (typeof value === "string") headers[name] = value;
      }
      let upstream;
      try {
        upstream = session(environment).request(headers);
      } catch {
        return reply(res, 502, { reason: "apns_unreachable" });
      }
      upstream.setTimeout(TIMEOUT_MS, () => upstream.close(http2.constants.NGHTTP2_CANCEL));
      let status = 502;
      const body = [];
      upstream.on("response", (h) => (status = Number(h[":status"]) || 502));
      upstream.on("data", (chunk) => body.push(chunk));
      upstream.on("end", () => {
        if (res.headersSent) return;
        res.writeHead(status, { "content-type": "application/json" });
        res.end(Buffer.concat(body).subarray(0, 1024));
      });
      upstream.on("error", () => {
        if (!res.headersSent) reply(res, 502, { reason: "apns_unreachable" });
      });
      upstream.on("close", () => {
        if (!res.headersSent) reply(res, 504, { reason: "apns_timeout" });
      });
      upstream.end(Buffer.concat(chunks));
    });
  };

  return {
    handler,
    close: () => {
      for (const s of sessions.values()) s.close();
      sessions.clear();
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.APNS_FORWARDER_PORT ?? 8790);
  const forwarder = createApnsForwarder();
  const server = http.createServer(forwarder.handler);
  server.listen(port, "0.0.0.0");
  const stop = () => {
    forwarder.close();
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
