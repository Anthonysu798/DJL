#!/usr/bin/env node
// FILE: serve-child.js
// Purpose: Phone gateway child for `djl serve`: runs the bridge in the foreground (never the macOS
//          launch agent) and reports pairing and status as one JSON line each on stdout, prefixed
//          with DJL_GATEWAY_EVENT, for the server to parse. Only the short pairing code and its
//          expiry leave this process; the pairing secret and keys stay here.
// Layer: CLI binary
// Depends on: ../src

const { startBridge } = require("../src");

const EVENT_PREFIX = "DJL_GATEWAY_EVENT ";

function emit(event) {
  process.stdout.write(`${EVENT_PREFIX}${JSON.stringify(event)}\n`);
}

function text(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// Optional: DJL's built-in plugins and skills for the phone composer, written by the server.
function readComposerBuiltIns() {
  const file = text(process.env.DJL_SERVE_COMPOSER_BUILT_INS_FILE);
  if (!file) return null;
  try {
    return JSON.parse(require("node:fs").readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

const bridge = startBridge({
  printPairingQr: false,
  composerBuiltIns: readComposerBuiltIns(),
  onPairingSession(session) {
    const payload = session && typeof session === "object" ? session.pairingPayload : null;
    if (!payload || typeof payload.expiresAt !== "number") return;
    emit({
      type: "pairing",
      pairingCode: text(session.pairingCode),
      expiresAt: payload.expiresAt,
      displayName: text(payload.displayName),
    });
  },
  onBridgeStatus(status) {
    if (!status || typeof status !== "object") return;
    const active =
      status.activeDevice && typeof status.activeDevice === "object" ? status.activeDevice : null;
    emit({
      type: "status",
      state: text(status.state),
      connectionStatus: text(status.connectionStatus),
      lastError: text(status.lastError),
      phonePaired: status.phonePaired === true,
      phoneConnected: Boolean(active && text(active.phoneFingerprint)),
      deviceKind: active ? text(active.deviceKind) : null,
    });
  },
});

function shutdown() {
  try {
    bridge.stop();
  } finally {
    setTimeout(() => process.exit(0), 150).unref();
  }
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
