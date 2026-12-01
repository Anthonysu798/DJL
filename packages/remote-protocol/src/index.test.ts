import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  buildHandshakeTranscript,
  buildRelayMacRegistrationTranscript,
  buildRelayPhoneConnectTranscript,
  buildTrustedSessionResolveTranscript,
  DJL_PAIRING_QR_VERSION,
  DJL_SECURE_PROTOCOL_VERSION,
  PairingQrPayload,
  buildPairingProofInput,
  splitPairingCodeKeyMaterial,
  SecureControlMessage,
  secureNonce,
} from "./index";

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

describe("DJL remote protocol", () => {
  it("accepts a bounded secure pairing payload", () => {
    const payload = {
      v: DJL_PAIRING_QR_VERSION,
      relay: "wss://relay.djl.app/connect",
      sessionId: "session-123",
      macDeviceId: "mac-1",
      macIdentityPublicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))),
      expiresAt: 1_784_376_000_000,
      displayName: "Toni’s Mac",
      pairingSecret: btoa(String.fromCharCode(...new Uint8Array(32).fill(2))),
    };

    expect(Schema.decodeUnknownSync(PairingQrPayload)(payload)).toEqual(payload);
    expect(() =>
      Schema.decodeUnknownSync(PairingQrPayload)({ ...payload, relay: "ws://relay.djl.app" }),
    ).toThrow();
  });

  it("accepts a plain ws:// relay only on a private or Tailscale network (LAN mode)", () => {
    const payload = {
      v: 2,
      relay: "wss://relay.djl.app/connect",
      sessionId: "session-1",
      macDeviceId: "mac-1",
      macIdentityPublicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))),
      expiresAt: 1_900_000_000_000,
      pairingSecret: btoa(String.fromCharCode(...new Uint8Array(32).fill(2))),
    };
    for (const relay of [
      "ws://192.168.2.29:3775/relay",
      "ws://10.0.0.4:3775/relay",
      "ws://172.20.1.1:3775/relay",
      "ws://100.101.4.7:3775/relay",
      "ws://my-mac.tail1234.ts.net:3775/relay",
      "ws://[fd7a:115c:a1e0::1]:3775/relay",
    ]) {
      expect(Schema.decodeUnknownSync(PairingQrPayload)({ ...payload, relay }).relay).toBe(relay);
    }
    for (const relay of [
      "ws://8.8.8.8:3775/relay",
      "ws://100.128.0.1:3775/relay",
      "ws://172.32.0.1:3775/relay",
      "ws://example.com/relay",
    ]) {
      expect(() => Schema.decodeUnknownSync(PairingQrPayload)({ ...payload, relay })).toThrow();
    }
  });

  it("rejects a pairing payload without the pairing secret", () => {
    expect(() =>
      Schema.decodeUnknownSync(PairingQrPayload)({
        v: DJL_PAIRING_QR_VERSION,
        relay: "wss://relay.djl.app/connect",
        sessionId: "session-123",
        macDeviceId: "mac-1",
        macIdentityPublicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))),
        expiresAt: 1_784_376_000_000,
      }),
    ).toThrow();
  });

  it("splits pairing-code key material into a lookup code and a separate secret", () => {
    const keyMaterial = Uint8Array.from({ length: 64 }, (_, index) => index);
    const { lookupCode, pairingSecret } = splitPairingCodeKeyMaterial(keyMaterial);

    expect(lookupCode).toBe("ABCDEFGHJK");
    expect(Array.from(pairingSecret)).toEqual(Array.from(keyMaterial.slice(32)));
    expect(() => splitPairingCodeKeyMaterial(new Uint8Array(32))).toThrow(RangeError);
  });

  it("domain-separates the two pairing proofs", () => {
    const transcript = new Uint8Array([1, 2, 3]);
    const mac = buildPairingProofInput(transcript, "pairing-proof-mac");
    const phone = buildPairingProofInput(transcript, "pairing-proof-phone");

    expect(toHex(mac)).toBe(
      `010203${"00000011"}${toHex(new TextEncoder().encode("pairing-proof-mac"))}`,
    );
    expect(toHex(phone)).not.toBe(toHex(mac));
  });

  it("rejects unknown secure control messages", () => {
    expect(() =>
      Schema.decodeUnknownSync(SecureControlMessage)({ kind: "disableSecurity" }),
    ).toThrow();
  });

  it("keeps the handshake transcript byte-for-byte compatible", () => {
    const transcript = buildHandshakeTranscript({
      sessionId: "session-123",
      protocolVersion: DJL_SECURE_PROTOCOL_VERSION,
      handshakeMode: "qr_bootstrap",
      keyEpoch: 7,
      macDeviceId: "mac-1",
      phoneDeviceId: "phone-1",
      macIdentityPublicKey: new Uint8Array(32).fill(1),
      phoneIdentityPublicKey: new Uint8Array(32).fill(2),
      macEphemeralPublicKey: new Uint8Array(32).fill(3),
      phoneEphemeralPublicKey: new Uint8Array(32).fill(4),
      clientNonce: new Uint8Array(16).fill(5),
      serverNonce: new Uint8Array(16).fill(6),
      expiresAtForTranscript: 1_784_376_000_000,
    });

    expect(toHex(transcript)).toBe(
      "0000000b646a6c2d653265652d76310000000b73657373696f6e2d3132330000000132" +
        "0000000c71725f626f6f7473747261700000000137000000056d61632d310000000770" +
        "686f6e652d310000002001010101010101010101010101010101010101010101010101" +
        "010101010101010000002002020202020202020202020202020202020202020202020202" +
        "020202020202020000002003030303030303030303030303030303030303030303030303" +
        "030303030303030000002004040404040404040404040404040404040404040404040404" +
        "040404040404040000001005050505050505050505050505050505000000100606060606" +
        "06060606060606060606060000000d31373834333736303030303030",
    );
  });

  it("domain-separates the trusted reconnect lookup transcript", () => {
    expect(
      toHex(
        buildTrustedSessionResolveTranscript({
          macDeviceId: "mac-1",
          phoneDeviceId: "phone-1",
          phoneIdentityPublicKey: new Uint8Array(32).fill(7),
          nonce: "nonce-1",
          timestamp: 1_784_376_000_000,
        }),
      ),
    ).toBe(
      "0000001e646a6c2d747275737465642d73657373696f6e2d7265736f6c76652d7631" +
        "000000056d61632d310000000770686f6e652d3100000020070707070707070707070707" +
        "0707070707070707070707070707070707070707000000076e6f6e63652d310000000d" +
        "31373834333736303030303030",
    );
  });

  it("domain-separates the relay registration and phone connect transcripts", () => {
    const key = new Uint8Array(32).fill(7);
    const hexKey = `00000020${"07".repeat(32)}`;
    const hexSession = `0000000b${toHex(new TextEncoder().encode("session-123"))}`;

    expect(
      toHex(
        buildRelayMacRegistrationTranscript({
          sessionId: "session-123",
          macDeviceId: "mac-1",
          macIdentityPublicKey: key,
        }),
      ),
    ).toBe(
      `0000001d${toHex(new TextEncoder().encode("djl-relay-mac-registration-v1"))}` +
        `${hexSession}00000005${toHex(new TextEncoder().encode("mac-1"))}${hexKey}`,
    );
    expect(
      toHex(
        buildRelayPhoneConnectTranscript({
          sessionId: "session-123",
          phoneDeviceId: "mac-1",
          phoneIdentityPublicKey: key,
        }),
      ),
    ).toBe(
      `0000001a${toHex(new TextEncoder().encode("djl-relay-phone-connect-v1"))}` +
        `${hexSession}00000005${toHex(new TextEncoder().encode("mac-1"))}${hexKey}`,
    );
  });

  it("derives direction-separated monotonic AES-GCM nonces", () => {
    expect(toHex(secureNonce("mac", 42))).toBe("01000000000000000000002a");
    expect(toHex(secureNonce("iphone", 42))).toBe("02000000000000000000002a");
    expect(() => secureNonce("mac", -1)).toThrow();
  });
});
