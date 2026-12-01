// FILE: providerUsage/credentials.ts
// Purpose: Credential resolution helpers for the usage fetchers — JSON files (read, and atomic
// write-back), macOS Keychain reads (via the `security` CLI), OAuth refresh, JWT expiry decoding,
// and hex/JSON keychain payload decoding. Helpers are defensive and resolve to null/false on failure.

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import nodePath from "node:path";
import { promisify } from "node:util";

const tryParse = (candidate: string): unknown | null => {
  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    return null;
  }
};

const execFileAsync = promisify(execFile);

const KEYCHAIN_TIMEOUT_MS = 5_000;
const DEFAULT_OAUTH_REFRESH_TIMEOUT_MS = 15_000;

export type OAuthRefreshResult =
  | {
      readonly ok: true;
      readonly accessToken: string;
      readonly refreshToken?: string;
      readonly idToken?: string;
      readonly expiresAtMs?: number;
    }
  /** `errorCode` is the endpoint's OAuth error (e.g. `refresh_token_expired`) on a 4xx. */
  | { readonly ok: false; readonly status?: number; readonly errorCode?: string };

export async function readJsonFile(path: string): Promise<unknown | null> {
  try {
    return JSON.parse(await fs.readFile(path, "utf8")) as unknown;
  } catch {
    return null;
  }
}

/** Replace a JSON file in one step (temp file + rename), owner-only, so no reader sees half of it. */
export async function writeJsonFileAtomic(path: string, value: unknown): Promise<void> {
  const tempPath = nodePath.join(
    nodePath.dirname(path),
    `.${nodePath.basename(path)}.tmp-${process.pid}-${randomUUID()}`,
  );
  try {
    await fs.writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx",
    });
    await fs.rename(tempPath, path);
  } catch (cause) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw cause;
  }
}

/** The OAuth error code in a token endpoint's 4xx body: `{error}`, `{error: {code}}` or `{code}`. */
function oauthErrorCode(json: unknown): string | undefined {
  const record = json && typeof json === "object" ? (json as Record<string, unknown>) : null;
  const error = record?.error;
  if (typeof error === "string" && error) return error;
  if (error && typeof error === "object") {
    const nested = error as Record<string, unknown>;
    const code = nested.code ?? nested.error;
    if (typeof code === "string" && code) return code;
  }
  return typeof record?.code === "string" && record.code ? record.code : undefined;
}

const token = (value: unknown) =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;

/**
 * Redeem a refresh token at a provider's token endpoint. Never logs secrets. The caller owns
 * persisting the rotated tokens back to the CLI's store: refresh tokens are single-use.
 */
export async function refreshOAuthAccessToken(input: {
  refreshUrl: string;
  refreshToken: string;
  clientId: string;
  scope?: string;
  /** Token endpoints commonly want form encoding; JSON stays for the ones that don't. */
  bodyFormat?: "json" | "form";
  timeoutMs?: number;
}): Promise<OAuthRefreshResult> {
  const body: Record<string, string> = {
    grant_type: "refresh_token",
    refresh_token: input.refreshToken,
    client_id: input.clientId,
  };
  if (input.scope) {
    body.scope = input.scope;
  }
  const form = input.bodyFormat === "form";

  let response: Response;
  try {
    response = await fetch(input.refreshUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json",
      },
      body: form ? new URLSearchParams(body).toString() : JSON.stringify(body),
      signal: AbortSignal.timeout(input.timeoutMs ?? DEFAULT_OAUTH_REFRESH_TIMEOUT_MS),
    });
  } catch {
    return { ok: false };
  }

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  if (!response.ok) {
    const errorCode = response.status < 500 ? oauthErrorCode(json) : undefined;
    return { ok: false, status: response.status, ...(errorCode ? { errorCode } : {}) };
  }

  const record = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  const accessToken = token(record.access_token);
  if (!accessToken) {
    return { ok: false, status: response.status };
  }
  const refreshToken = token(record.refresh_token);
  const idToken = token(record.id_token);
  const expiresInSeconds =
    typeof record.expires_in === "number" && Number.isFinite(record.expires_in)
      ? record.expires_in
      : undefined;

  return {
    ok: true,
    accessToken,
    ...(refreshToken ? { refreshToken } : {}),
    ...(idToken ? { idToken } : {}),
    ...(expiresInSeconds !== undefined
      ? { expiresAtMs: Date.now() + expiresInSeconds * 1000 }
      : {}),
  };
}

/**
 * Read a generic-password secret from the macOS Keychain. Returns the raw secret string (the
 * caller decodes hex/JSON as needed), or null on any platform other than darwin / on failure.
 * Read-only: we never call `add-generic-password`.
 */
export async function readKeychainPassword(input: {
  service: string;
  account?: string;
  platform: NodeJS.Platform;
}): Promise<string | null> {
  if (input.platform !== "darwin") {
    return null;
  }
  const args = ["find-generic-password", "-s", input.service, "-w"];
  if (input.account) {
    args.push("-a", input.account);
  }
  try {
    const { stdout } = await execFileAsync("security", args, { timeout: KEYCHAIN_TIMEOUT_MS });
    const value = stdout.trim();
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Some CLIs store the JSON credential in the keychain hex-encoded (Claude Code on macOS),
 * others store raw JSON. Try direct JSON first, then hex-decode then parse.
 */
export function decodeKeychainJson(value: string): unknown | null {
  const trimmed = value.trim();

  const direct = tryParse(trimmed);
  if (direct !== null) {
    return direct;
  }

  const hex = trimmed.startsWith("0x") || trimmed.startsWith("0X") ? trimmed.slice(2) : trimmed;
  if (hex.length % 2 === 0 && /^[0-9a-fA-F]+$/u.test(hex)) {
    try {
      return tryParse(Buffer.from(hex, "hex").toString("utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

/** Decode a JWT's `exp` claim into epoch milliseconds, or null when not parseable. */
export function decodeJwtExpMs(jwt: string | undefined): number | null {
  if (!jwt) {
    return null;
  }
  const parts = jwt.split(".");
  const payloadPart = parts[1];
  if (!payloadPart) {
    return null;
  }
  try {
    const base64 = payloadPart.replace(/-/gu, "+").replace(/_/gu, "/");
    const payload = JSON.parse(Buffer.from(base64, "base64").toString("utf8")) as {
      exp?: unknown;
    };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}
