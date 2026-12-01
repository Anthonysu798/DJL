// FILE: lan-server.test.js
// Purpose: Verifies the relay-free LAN listener admits only the signed phone, on a private network.

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, randomUUID, sign } = require("crypto");
const WebSocket = require("ws");
const {
  buildRelayPhoneConnectTranscript,
  buildTrustedSessionResolveTranscript,
} = require("@djl/remote-protocol");

const { buildLanRelayUrl, createLanServer, isAllowedLanSource } = require("../src/lan-server");

function createPhone() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const raw = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url");
  return { deviceId: randomUUID(), publicKey: raw.toString("base64"), privateKey };
}

function connectHeaders(phone, sessionId) {
  const transcript = buildRelayPhoneConnectTranscript({
    sessionId,
    phoneDeviceId: phone.deviceId,
    phoneIdentityPublicKey: Buffer.from(phone.publicKey, "base64"),
  });
  return {
    "x-role": "iphone",
    "x-phone-device-id": phone.deviceId,
    "x-phone-identity-public-key": phone.publicKey,
    "x-phone-signature": sign(null, Buffer.from(transcript), phone.privateKey).toString("base64"),
  };
}

async function startServer({ trusted } = {}) {
  const sessionId = randomUUID();
  const deviceState = {
    macDeviceId: "mac-device-id",
    macIdentityPublicKey: Buffer.alloc(32, 7).toString("base64"),
    trustedPhones: trusted ? { [trusted.deviceId]: trusted.publicKey } : {},
  };
  const accepted = [];
  const server = createLanServer({
    host: "127.0.0.1",
    port: 0,
    getSessionId: () => sessionId,
    getDeviceState: () => deviceState,
    getDisplayName: () => "Test Mac",
    onPhoneSocket(socket, info) {
      accepted.push(info);
      socket.on("message", (data) => socket.send(`echo:${data}`));
    },
  });
  const port = await server.listen();
  return { server, port, sessionId, deviceState, accepted };
}

function open(url, headers) {
  return new Promise((resolve) => {
    const socket = new WebSocket(url, { headers });
    const messages = [];
    socket.on("message", (data) => messages.push(String(data)));
    socket.once("open", () => resolve({ socket, messages, status: 101 }));
    socket.once("unexpected-response", (_request, response) =>
      resolve({ socket, messages, status: response.statusCode }),
    );
    socket.once("error", () => {});
  });
}

function nextClose(socket) {
  return new Promise((resolve) => socket.once("close", (code) => resolve(code)));
}

async function waitFor(check) {
  for (let attempt = 0; attempt < 50 && !check(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

test("buildLanRelayUrl gives the relay route the phone appends its session to", () => {
  assert.equal(buildLanRelayUrl("192.168.2.29", 3775), "ws://192.168.2.29:3775/relay");
  assert.equal(buildLanRelayUrl("100.101.4.7", 3775), "ws://100.101.4.7:3775/relay");
  assert.equal(buildLanRelayUrl("fd7a:115c:a1e0::1", 3775), "ws://[fd7a:115c:a1e0::1]:3775/relay");
  assert.equal(buildLanRelayUrl("", 3775), "");
});

test("isAllowedLanSource admits private networks and Tailscale, never the public internet", () => {
  for (const address of [
    "127.0.0.1",
    "::1",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.1",
    "192.168.2.29",
    "::ffff:192.168.2.29",
    "169.254.1.1",
    "100.64.0.1",
    "100.127.255.254",
    "fd7a:115c:a1e0::1",
    "fe80::1",
  ]) {
    assert.equal(isAllowedLanSource(address), true, address);
  }
  for (const address of [
    "8.8.8.8",
    "::ffff:8.8.8.8",
    "172.15.0.1",
    "172.32.0.1",
    "100.63.255.255",
    "100.128.0.1",
    "2001:4860:4860::8888",
    "",
  ]) {
    assert.equal(isAllowedLanSource(address), false, address);
  }
});

test("a signed phone connects, hears the host is online, and reaches the gateway", async () => {
  const phone = createPhone();
  const { server, port, sessionId, accepted } = await startServer({ trusted: phone });
  try {
    const { socket, messages, status } = await open(
      `ws://127.0.0.1:${port}/relay/${sessionId}`,
      connectHeaders(phone, sessionId),
    );
    assert.equal(status, 101);
    await waitFor(() => messages.length > 0);
    assert.equal(JSON.parse(messages[0]).kind, "hostPresence");
    assert.equal(JSON.parse(messages[0]).online, true);
    assert.deepEqual(
      accepted.map((info) => info.trusted),
      [true],
    );
    socket.send("hello");
    await waitFor(() => messages.length > 1);
    assert.equal(messages[1], "echo:hello");
    socket.close();
  } finally {
    server.close();
  }
});

test("the wrong session, a missing role, or a forged signature is refused", async () => {
  const phone = createPhone();
  const stranger = createPhone();
  const { server, port, sessionId, accepted } = await startServer({ trusted: phone });
  try {
    const wrongSession = await open(
      `ws://127.0.0.1:${port}/relay/${randomUUID()}`,
      connectHeaders(phone, sessionId),
    );
    assert.equal(wrongSession.status, 404);

    const { "x-role": _role, ...noRole } = connectHeaders(phone, sessionId);
    const missingRole = await open(`ws://127.0.0.1:${port}/relay/${sessionId}`, noRole);
    assert.equal(missingRole.status, 400);

    const forged = {
      ...connectHeaders(phone, sessionId),
      "x-phone-signature": connectHeaders(stranger, sessionId)["x-phone-signature"],
    };
    const badSignature = await open(`ws://127.0.0.1:${port}/relay/${sessionId}`, forged);
    assert.equal(badSignature.status, 401);
    assert.equal(accepted.length, 0);
  } finally {
    server.close();
  }
});

test("only the trusted phone can take over from the trusted phone's live socket", async () => {
  const phone = createPhone();
  const stranger = createPhone();
  const { server, port, sessionId } = await startServer({ trusted: phone });
  const url = `ws://127.0.0.1:${port}/relay/${sessionId}`;
  try {
    const first = await open(url, connectHeaders(phone, sessionId));
    assert.equal(first.status, 101);

    const intruder = await open(url, connectHeaders(stranger, sessionId));
    assert.equal(await nextClose(intruder.socket), 4004);
    assert.equal(first.socket.readyState, WebSocket.OPEN);

    const firstClosed = nextClose(first.socket);
    const second = await open(url, connectHeaders(phone, sessionId));
    assert.equal(second.status, 101);
    assert.equal(await firstClosed, 4001);
    second.socket.close();
  } finally {
    server.close();
  }
});

test("a new phone can pair while no trusted phone is connected", async () => {
  const { server, port, sessionId, accepted } = await startServer();
  try {
    const phone = createPhone();
    const { socket, status } = await open(
      `ws://127.0.0.1:${port}/relay/${sessionId}`,
      connectHeaders(phone, sessionId),
    );
    assert.equal(status, 101);
    await waitFor(() => accepted.length > 0);
    assert.equal(accepted[0].trusted, false);
    socket.close();
  } finally {
    server.close();
  }
});

test("trusted session resolve answers only a fresh request signed by the trusted phone", async () => {
  const phone = createPhone();
  const stranger = createPhone();
  const { server, port, sessionId, deviceState } = await startServer({ trusted: phone });
  const resolve = async (signer, overrides = {}) => {
    const body = {
      macDeviceId: deviceState.macDeviceId,
      phoneDeviceId: signer.deviceId,
      phoneIdentityPublicKey: signer.publicKey,
      nonce: randomUUID(),
      timestamp: Date.now(),
      ...overrides,
    };
    const transcript = buildTrustedSessionResolveTranscript({
      macDeviceId: body.macDeviceId,
      phoneDeviceId: body.phoneDeviceId,
      phoneIdentityPublicKey: Buffer.from(body.phoneIdentityPublicKey, "base64"),
      nonce: body.nonce,
      timestamp: body.timestamp,
    });
    body.signature = sign(null, Buffer.from(transcript), signer.privateKey).toString("base64");
    const response = await fetch(`http://127.0.0.1:${port}/v1/trusted/session/resolve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: response.status, json: await response.json(), body };
  };
  try {
    const ok = await resolve(phone);
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.json, {
      ok: true,
      macDeviceId: deviceState.macDeviceId,
      macIdentityPublicKey: deviceState.macIdentityPublicKey,
      displayName: "Test Mac",
      sessionId,
    });

    const replay = await resolve(phone, { nonce: ok.body.nonce });
    assert.equal(replay.status, 403);
    assert.equal(replay.json.error.code, "resolve_request_replayed");

    const untrusted = await resolve(stranger);
    assert.equal(untrusted.status, 403);
    assert.equal(untrusted.json.error.code, "phone_not_trusted");

    const stale = await resolve(phone, { timestamp: Date.now() - 10 * 60_000 });
    assert.equal(stale.status, 401);
  } finally {
    server.close();
  }
});
