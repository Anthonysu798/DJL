// FILE: lan-server.js
// Purpose: A direct, relay-free listener for the paired phone on this Wi-Fi or Tailscale network.
// Layer: CLI helper
// Exports: createLanServer, isAllowedLanSource, buildLanRelayUrl, DEFAULT_LAN_PORT
// Depends on: http, ws, crypto, @djl/remote-protocol
//
// Toward the phone it behaves exactly like the DJL relay: the same WebSocket route with the same
// signed phone headers, and the same trusted-session lookup. The phone's end-to-end encryption
// (identity keys pinned by the QR) is unchanged, so plain ws:// on a private network is as safe as
// the relay, which could never read the traffic either.

const http = require("http");
const { createPublicKey, verify } = require("crypto");
const { WebSocketServer } = require("ws");
const {
  buildRelayPhoneConnectTranscript,
  buildTrustedSessionResolveTranscript,
} = require("@djl/remote-protocol");

const DEFAULT_LAN_PORT = 3775;
const MAX_MESSAGE_BYTES = 1_048_576;
const MAX_REQUEST_BODY_BYTES = 16_384;
const HEARTBEAT_INTERVAL_MS = 20_000;
const RESOLVE_CLOCK_SKEW_MS = 90_000;
const FAILURE_WINDOW_MS = 60_000;
const MAX_FAILURES_PER_WINDOW = 20;
const CLOSE_REPLACED = 4001;
const CLOSE_BUSY = 4004;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9._:-]{1,256}$/;
const NONCE_PATTERN = /^[A-Za-z0-9._:-]{8,256}$/;
const BASE64_KEY_PATTERN = /^[A-Za-z0-9+/]{43}=$/;

/** The relay URL a LAN pairing QR carries: the phone appends `/<sessionId>`. */
function buildLanRelayUrl(address, port) {
  const host = String(address || "").trim();
  if (!host) return "";
  const bracketed = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
  return `ws://${bracketed}:${port}/relay`;
}

function parseIPv4(address) {
  const parts = String(address).split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : NaN));
  return bytes.every((byte) => byte >= 0 && byte <= 255) ? bytes : null;
}

/**
 * Only machines on a private network may reach the listener: loopback, home/office LANs,
 * link-local, and Tailscale (100.64.0.0/10, fd7a:115c:a1e0::/48). The public internet may not.
 */
function isAllowedLanSource(remoteAddress) {
  let address = String(remoteAddress || "").toLowerCase();
  if (address.startsWith("::ffff:")) address = address.slice(7);
  const ipv4 = parseIPv4(address);
  if (ipv4) {
    const [a, b] = ipv4;
    return (
      a === 127 ||
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (address === "::1") return true;
  // fc00::/7 (unique local, includes Tailscale) and fe80::/10 (link-local).
  return /^f[cd][0-9a-f]{0,2}:/.test(address) || /^fe[89ab][0-9a-f]?:/.test(address);
}

function base64ToBuffer(value) {
  return Buffer.from(String(value), "base64");
}

function verifyEd25519(publicKeyBase64, transcript, signatureBase64) {
  try {
    const signature = base64ToBuffer(signatureBase64);
    const publicKey = base64ToBuffer(publicKeyBase64);
    if (publicKey.length !== 32 || signature.length !== 64) return false;
    return verify(
      null,
      Buffer.from(transcript),
      createPublicKey({
        key: { crv: "Ed25519", kty: "OKP", x: publicKey.toString("base64url") },
        format: "jwk",
      }),
      signature,
    );
  } catch {
    return false;
  }
}

/** The phone identity proven by the connect headers, or null when they are missing or forged. */
function verifyPhoneConnectHeaders(headers, sessionId) {
  const deviceId = headers["x-phone-device-id"];
  const publicKey = headers["x-phone-identity-public-key"];
  const signature = headers["x-phone-signature"];
  if (
    typeof deviceId !== "string" ||
    !IDENTIFIER_PATTERN.test(deviceId) ||
    typeof publicKey !== "string" ||
    !BASE64_KEY_PATTERN.test(publicKey) ||
    typeof signature !== "string"
  ) {
    return null;
  }
  const transcript = buildRelayPhoneConnectTranscript({
    sessionId,
    phoneDeviceId: deviceId,
    phoneIdentityPublicKey: base64ToBuffer(publicKey),
  });
  return verifyEd25519(publicKey, transcript, signature) ? { deviceId, publicKey } : null;
}

function parseSessionRoute(pathname) {
  const segments = String(pathname || "")
    .split("/")
    .filter(Boolean);
  if (segments.length === 2 && segments[0] === "relay") return segments[1];
  if (segments.length === 1 && segments[0] !== "relay") return segments[0];
  return null;
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function sendError(response, status, code, message) {
  sendJson(response, status, { ok: false, error: { code, message } });
}

function readJsonBody(request) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_REQUEST_BODY_BYTES) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(value && typeof value === "object" && !Array.isArray(value) ? value : null);
      } catch {
        resolve(null);
      }
    });
    request.on("error", () => resolve(null));
  });
}

function createLanServer({
  host = "0.0.0.0",
  port = DEFAULT_LAN_PORT,
  getSessionId,
  getDeviceState,
  getDisplayName,
  onPhoneSocket,
  now = Date.now,
}) {
  const failures = new Map();
  const usedNonces = [];
  let currentPhone = null;
  let heartbeatTimer = null;

  function recordFailure(address) {
    const time = now();
    const entry = failures.get(address);
    if (!entry || time - entry.since > FAILURE_WINDOW_MS) {
      failures.set(address, { since: time, count: 1 });
      return;
    }
    entry.count += 1;
  }

  function isThrottled(address) {
    const entry = failures.get(address);
    if (!entry) return false;
    if (now() - entry.since > FAILURE_WINDOW_MS) {
      failures.delete(address);
      return false;
    }
    return entry.count >= MAX_FAILURES_PER_WINDOW;
  }

  function trustedPhone() {
    const entry = Object.entries(getDeviceState()?.trustedPhones || {})[0];
    return entry ? { deviceId: entry[0], publicKey: entry[1] } : null;
  }

  // Same checks and answer as the relay's /v1/trusted/session/resolve: only the trusted phone,
  // signing a fresh nonce, learns this run's session id.
  async function resolveTrustedSession(request, response, address) {
    const body = await readJsonBody(request);
    const deviceState = getDeviceState();
    const trusted = trustedPhone();
    const fail = (status, code) => {
      recordFailure(address);
      sendError(response, status, code, "The trusted reconnect request was rejected.");
    };
    if (
      !body ||
      typeof body.macDeviceId !== "string" ||
      !IDENTIFIER_PATTERN.test(body.macDeviceId) ||
      typeof body.phoneDeviceId !== "string" ||
      !IDENTIFIER_PATTERN.test(body.phoneDeviceId) ||
      typeof body.nonce !== "string" ||
      !NONCE_PATTERN.test(body.nonce) ||
      !Number.isSafeInteger(body.timestamp) ||
      typeof body.signature !== "string"
    ) {
      return fail(400, "invalid_request");
    }
    if (body.macDeviceId !== deviceState?.macDeviceId) {
      return fail(404, "mac_offline");
    }
    if (Math.abs(now() - body.timestamp) > RESOLVE_CLOCK_SKEW_MS) {
      return fail(401, "resolve_request_expired");
    }
    if (usedNonces.includes(body.nonce)) {
      return fail(403, "resolve_request_replayed");
    }
    if (
      !trusted ||
      body.phoneDeviceId !== trusted.deviceId ||
      body.phoneIdentityPublicKey !== trusted.publicKey
    ) {
      return fail(403, "phone_not_trusted");
    }
    const transcript = buildTrustedSessionResolveTranscript({
      macDeviceId: body.macDeviceId,
      phoneDeviceId: body.phoneDeviceId,
      phoneIdentityPublicKey: base64ToBuffer(body.phoneIdentityPublicKey),
      nonce: body.nonce,
      timestamp: body.timestamp,
    });
    if (!verifyEd25519(body.phoneIdentityPublicKey, transcript, body.signature)) {
      return fail(403, "invalid_signature");
    }
    usedNonces.push(body.nonce);
    if (usedNonces.length > 64) usedNonces.shift();
    sendJson(response, 200, {
      ok: true,
      macDeviceId: deviceState.macDeviceId,
      macIdentityPublicKey: deviceState.macIdentityPublicKey,
      displayName: getDisplayName(),
      sessionId: getSessionId(),
    });
  }

  const server = http.createServer((request, response) => {
    const address = request.socket.remoteAddress;
    if (!isAllowedLanSource(address) || isThrottled(address)) {
      request.socket.destroy();
      return;
    }
    const { pathname } = new URL(request.url || "/", "http://lan.invalid");
    const route = pathname.replace(/^\/relay(?=\/v1\/)/, "");
    if (request.method === "POST" && route === "/v1/trusted/session/resolve") {
      void resolveTrustedSession(request, response, address);
      return;
    }
    sendError(response, 404, "not_found", "Route not found.");
  });
  server.maxConnections = 64;

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  function rejectUpgrade(socket, status, address) {
    recordFailure(address);
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  }

  server.on("upgrade", (request, socket, head) => {
    const address = request.socket.remoteAddress;
    if (!isAllowedLanSource(address) || isThrottled(address)) {
      socket.destroy();
      return;
    }
    const { pathname } = new URL(request.url || "/", "http://lan.invalid");
    const sessionId = parseSessionRoute(pathname);
    if (!sessionId || sessionId !== getSessionId()) {
      return rejectUpgrade(socket, "404 Not Found", address);
    }
    if (String(request.headers["x-role"] || "").toLowerCase() !== "iphone") {
      return rejectUpgrade(socket, "400 Bad Request", address);
    }
    const identity = verifyPhoneConnectHeaders(request.headers, sessionId);
    if (!identity) {
      return rejectUpgrade(socket, "401 Unauthorized", address);
    }
    const trusted = trustedPhone();
    const isTrusted =
      trusted !== null &&
      identity.deviceId === trusted.deviceId &&
      identity.publicKey === trusted.publicKey;
    // As on the relay, only the trusted phone may take over from a live trusted connection.
    if (
      !isTrusted &&
      currentPhone &&
      currentPhone.readyState === currentPhone.OPEN &&
      currentPhone.djlTrusted
    ) {
      wss.handleUpgrade(request, socket, head, (phoneSocket) => {
        phoneSocket.close(CLOSE_BUSY, "Another phone is connected");
      });
      return;
    }
    wss.handleUpgrade(request, socket, head, (phoneSocket) => {
      const previous = currentPhone;
      currentPhone = phoneSocket;
      if (previous && previous.readyState === previous.OPEN) {
        previous.close(CLOSE_REPLACED, "Replaced by a newer phone connection");
      }
      phoneSocket.djlTrusted = isTrusted;
      phoneSocket.isAlive = true;
      phoneSocket.on("pong", () => {
        phoneSocket.isAlive = true;
      });
      phoneSocket.on("close", () => {
        if (currentPhone === phoneSocket) currentPhone = null;
      });
      phoneSocket.on("error", () => {});
      onPhoneSocket(phoneSocket, { trusted: isTrusted, address });
      // The phone waits for this before its handshake, exactly as through the relay.
      phoneSocket.send(JSON.stringify({ kind: "hostPresence", online: true, at: now() }));
    });
  });

  function startHeartbeat() {
    heartbeatTimer = setInterval(() => {
      for (const client of wss.clients) {
        if (!client.isAlive) {
          client.terminate();
          continue;
        }
        client.isAlive = false;
        try {
          client.ping();
        } catch {
          client.terminate();
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
    heartbeatTimer.unref?.();
  }

  function listen() {
    return new Promise((resolve, reject) => {
      const onError = (error) => {
        server.off("listening", onListening);
        reject(error);
      };
      const onListening = () => {
        server.off("error", onError);
        startHeartbeat();
        resolve(server.address().port);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, host);
    });
  }

  function close() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    for (const client of wss.clients) client.terminate();
    wss.close();
    server.close();
  }

  return { listen, close };
}

module.exports = {
  DEFAULT_LAN_PORT,
  buildLanRelayUrl,
  createLanServer,
  isAllowedLanSource,
};
