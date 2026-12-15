// FILE: apns.ts
// Purpose: Sends content-free DJL completion notifications through APNs token authentication.

export interface GenericPushInput {
  readonly threadId: string;
  readonly turnId?: string;
  readonly result: "completed" | "failed" | "attention";
}

/**
 * A service that relays APNs requests over HTTP/2. APNs speaks only HTTP/2,
 * and a self-hosted workerd fetch speaks HTTP/1.1, so the VPS relay binds a
 * small forwarder (`vps/apns-forwarder.mjs`) and posts through it.
 */
export interface ApnsForwarder {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

export interface ApnsConfiguration {
  readonly APNS_TEAM_ID?: string;
  readonly APNS_KEY_ID?: string;
  readonly APNS_BUNDLE_ID?: string;
  readonly APNS_PRIVATE_KEY?: string;
  readonly APNS_FORWARDER?: ApnsForwarder;
}

/** The token-signing settings, all present. */
type ApnsCredentials = Required<Omit<ApnsConfiguration, "APNS_FORWARDER">>;

export interface SendGenericPushInput extends GenericPushInput {
  readonly deviceToken: string;
  readonly environment: "development" | "production";
}

export const buildGenericPushPayload = ({ threadId, turnId, result }: GenericPushInput) =>
  result === "attention"
    ? {
        aps: {
          alert: { title: "An agent needs your answer", body: "Open DJL to reply." },
          sound: "default",
        },
        source: "codex.structuredUserInput",
        threadId,
        ...(turnId ? { turnId } : {}),
      }
    : {
        aps: {
          alert: {
            title: "DJL task finished",
            body: "Open DJL to review the result.",
          },
          sound: "default",
        },
        source: "djl.runCompletion",
        threadId,
        turnId: turnId ?? "",
        result,
      };

export const normalizeDeviceToken = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const normalized = value.replaceAll(/[^a-fA-F0-9]/g, "").toLowerCase();
  return normalized.length >= 6 && normalized.length <= 200 ? normalized : null;
};

const textEncoder = new TextEncoder();

const bytesToBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
};

const jsonToBase64Url = (value: unknown): string =>
  bytesToBase64Url(textEncoder.encode(JSON.stringify(value)));

const importApnsPrivateKey = async (pem: string): Promise<CryptoKey> => {
  const base64 = pem
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replaceAll(/\s/g, "");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8", bytes, { name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
  ]);
};

const createAuthorizationToken = async (
  configuration: ApnsCredentials,
  now = Date.now(),
): Promise<string> => {
  const header = jsonToBase64Url({ alg: "ES256", kid: configuration.APNS_KEY_ID });
  const claims = jsonToBase64Url({
    iss: configuration.APNS_TEAM_ID,
    iat: Math.floor(now / 1_000),
  });
  const signingInput = `${header}.${claims}`;
  const privateKey = await importApnsPrivateKey(configuration.APNS_PRIVATE_KEY);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    textEncoder.encode(signingInput),
  );
  return `${signingInput}.${bytesToBase64Url(new Uint8Array(signature))}`;
};

const requiredConfiguration = (configuration: ApnsConfiguration): ApnsCredentials | null => {
  const APNS_TEAM_ID = configuration.APNS_TEAM_ID?.trim();
  const APNS_KEY_ID = configuration.APNS_KEY_ID?.trim();
  const APNS_BUNDLE_ID = configuration.APNS_BUNDLE_ID?.trim();
  const APNS_PRIVATE_KEY = configuration.APNS_PRIVATE_KEY?.trim();
  return APNS_TEAM_ID && APNS_KEY_ID && APNS_BUNDLE_ID && APNS_PRIVATE_KEY
    ? { APNS_TEAM_ID, APNS_KEY_ID, APNS_BUNDLE_ID, APNS_PRIVATE_KEY }
    : null;
};

export const sendGenericPush = async (
  configuration: ApnsConfiguration,
  input: SendGenericPushInput,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly reason: string }> => {
  const resolved = requiredConfiguration(configuration);
  const deviceToken = normalizeDeviceToken(input.deviceToken);
  if (!resolved) return { ok: false, reason: "apns_not_configured" };
  if (!deviceToken) return { ok: false, reason: "invalid_device_token" };

  const init: RequestInit = {
    method: "POST",
    headers: {
      authorization: `bearer ${await createAuthorizationToken(resolved)}`,
      "apns-topic": resolved.APNS_BUNDLE_ID,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    },
    body: JSON.stringify(buildGenericPushPayload(input)),
  };
  const path = `/3/device/${deviceToken}`;
  const forwarder = configuration.APNS_FORWARDER;
  let response: Response;
  try {
    response = forwarder
      ? await forwarder.fetch(
          `http://apns-forwarder/${input.environment === "development" ? "sandbox" : "production"}${path}`,
          init,
        )
      : await fetch(
          `${input.environment === "development" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com"}${path}`,
          init,
        );
  } catch {
    return { ok: false, reason: forwarder ? "apns_forwarder_unreachable" : "apns_unreachable" };
  }
  if (response.ok) return { ok: true };

  let reason = `apns_http_${response.status}`;
  try {
    const body = (await response.json()) as { reason?: unknown };
    if (typeof body.reason === "string" && body.reason.length <= 160) reason = body.reason;
  } catch {
    // APNs occasionally closes without a JSON error body; retain the bounded status reason.
  }
  return { ok: false, reason };
};
