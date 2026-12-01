// FILE: providerUsage/providers/codex.ts
// Purpose: Live Codex (ChatGPT/OpenAI) usage fetcher. Reads the OAuth access token from the
// Codex CLI auth.json (or the macOS keychain) and calls the ChatGPT backend usage endpoint,
// mapping rate-limit windows + credit balance into the shared snapshot shape.
// Reference: openusage plugins/codex/plugin.js; token renewal follows Synara's codex.ts.
//
// Codex has no CLI command that renews a login, so an account no chat uses would expire. A
// login stored in a file (always the case for an extra AI account) is renewed here, with the
// care single-use refresh tokens need: re-read the live auth.json first (the CLI may have
// renewed it already), redeem at most once per fetch, and write the new tokens back to the
// same file, keeping every other field, so the CLI stays signed in. A Keychain login is only
// ever read: redeeming its refresh token without writing it back would sign the CLI out.

import nodePath from "node:path";

import type { ServerProviderUsageLimit, ServerProviderUsageLine } from "@djl/contracts";

import {
  decodeJwtExpMs,
  decodeKeychainJson,
  readJsonFile,
  readKeychainPassword,
  refreshOAuthAccessToken,
  writeJsonFileAtomic,
  type OAuthRefreshResult,
} from "../credentials";
import { fetchJson, isAuthFailureStatus } from "../http";
import {
  asFiniteNumber,
  asRecord,
  asString,
  buildSnapshot,
  clampPercent,
  errorSnapshot,
  formatUsd,
  isoFromUnixSeconds,
  needsAuthSnapshot,
  titleCase,
  unsupportedSnapshot,
} from "../parse";
import type { ProviderUsageContext, ProviderUsageFetcher } from "../types";

const SOURCE = "codex-wham-usage";
const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const REFRESH_URL = "https://auth.openai.com/oauth/token";
// The Codex CLI's public OAuth client id.
const OAUTH_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
const KEYCHAIN_SERVICE = "Codex Auth";
// Renew once the access token is this close to its JWT `exp`, the same slack the CLI uses.
const ACCESS_TOKEN_REFRESH_WINDOW_MS = 5 * 60 * 1000;
// For a token without a readable `exp`: the CLI treats a login as stale after 8 days.
const LAST_REFRESH_MAX_AGE_MS = 8 * 24 * 60 * 60 * 1000;
// The refresh token itself is dead: only a new sign-in helps.
const REFRESH_TOKEN_DEAD_CODES = new Set(["refresh_token_expired", "refresh_token_invalidated"]);
// Someone else (the CLI) redeemed it first: the file should already hold their new tokens.
const REFRESH_TOKEN_REUSED_CODE = "refresh_token_reused";

type CodexAuthSource = { kind: "file"; path: string } | { kind: "keychain" };

interface CodexOAuthState {
  kind: "oauth";
  /** The whole auth.json record, so a write-back keeps every field the CLI stores. */
  record: Record<string, unknown>;
  accessToken: string;
  refreshToken: string | undefined;
  accountId: string | undefined;
  source: CodexAuthSource;
}

type CodexAuth = CodexOAuthState | { kind: "api-key" };

function authFilePaths(ctx: ProviderUsageContext): string[] {
  // An extra account keeps its login only in its own folder (DJL forces file storage there).
  if (ctx.accountDir) return [nodePath.join(ctx.accountDir, "auth.json")];
  const paths: string[] = [];
  if (ctx.env.CODEX_HOME) {
    paths.push(nodePath.join(ctx.env.CODEX_HOME, "auth.json"));
  }
  paths.push(nodePath.join(ctx.homeDir, ".config", "codex", "auth.json"));
  paths.push(nodePath.join(ctx.homeDir, ".codex", "auth.json"));
  return paths;
}

function readCodexAuthRecord(
  record: Record<string, unknown> | null,
  source: CodexAuthSource,
): CodexAuth | "api-key-only" | null {
  if (!record) {
    return null;
  }
  const tokens = asRecord(record.tokens);
  const accessToken = asString(tokens?.access_token);
  if (accessToken) {
    return {
      kind: "oauth",
      record,
      accessToken,
      refreshToken: asString(tokens?.refresh_token),
      accountId: asString(tokens?.account_id),
      source,
    };
  }
  return asString(record.OPENAI_API_KEY) ? "api-key-only" : null;
}

/** Read the login again from the exact place it came from. */
async function reloadCodexAuth(
  ctx: ProviderUsageContext,
  source: CodexAuthSource,
): Promise<CodexOAuthState | null> {
  const record =
    source.kind === "file"
      ? asRecord(await readJsonFile(source.path))
      : asRecord(
          decodeKeychainJson(
            (await readKeychainPassword({ service: KEYCHAIN_SERVICE, platform: ctx.platform })) ??
              "",
          ),
        );
  const parsed = readCodexAuthRecord(record, source);
  return parsed && parsed !== "api-key-only" && parsed.kind === "oauth" ? parsed : null;
}

async function resolveCodexAuth(ctx: ProviderUsageContext): Promise<CodexAuth | null> {
  let sawApiKeyOnly = false;

  for (const path of authFilePaths(ctx)) {
    const parsed = readCodexAuthRecord(asRecord(await readJsonFile(path)), { kind: "file", path });
    if (parsed && parsed !== "api-key-only") {
      return parsed;
    }
    if (parsed === "api-key-only") {
      sawApiKeyOnly = true;
    }
  }

  const keychain = ctx.accountDir
    ? null
    : await readKeychainPassword({ service: KEYCHAIN_SERVICE, platform: ctx.platform });
  if (keychain) {
    const parsed = readCodexAuthRecord(asRecord(decodeKeychainJson(keychain)), {
      kind: "keychain",
    });
    if (parsed && parsed !== "api-key-only") {
      return parsed;
    }
    if (parsed === "api-key-only") {
      sawApiKeyOnly = true;
    }
  }

  return sawApiKeyOnly ? { kind: "api-key" } : null;
}

/** Due for renewal: by the access token's own `exp`, else by `last_refresh` age. */
function codexAuthNeedsRefresh(state: CodexOAuthState, nowMs: number): boolean {
  const expMs = decodeJwtExpMs(state.accessToken);
  if (expMs !== null) {
    return expMs - nowMs <= ACCESS_TOKEN_REFRESH_WINDOW_MS;
  }
  const lastRefresh = asString(state.record.last_refresh);
  const lastRefreshMs = lastRefresh ? Date.parse(lastRefresh) : Number.NaN;
  return Number.isFinite(lastRefreshMs) && nowMs - lastRefreshMs > LAST_REFRESH_MAX_AGE_MS;
}

// One renewal per auth.json at a time in this process, so two usage reads can never redeem the
// same single-use refresh token twice.
const refreshByPath = new Map<string, Promise<unknown>>();
function withRefreshLock<T>(key: string, run: () => Promise<T>): Promise<T> {
  const result = (refreshByPath.get(key) ?? Promise.resolve()).then(run, run);
  const settled = result.then(
    () => undefined,
    () => undefined,
  );
  refreshByPath.set(key, settled);
  void settled.then(() => {
    if (refreshByPath.get(key) === settled) refreshByPath.delete(key);
  });
  return result;
}

/** Use the new tokens, and save them to auth.json so the CLI keeps the login. */
async function persistRotatedCodexAuth(
  state: CodexOAuthState,
  refreshed: Extract<OAuthRefreshResult, { ok: true }>,
  nowMs: number,
): Promise<CodexOAuthState> {
  const tokens: Record<string, unknown> = {
    ...asRecord(state.record.tokens),
    access_token: refreshed.accessToken,
    ...(refreshed.refreshToken ? { refresh_token: refreshed.refreshToken } : {}),
    ...(refreshed.idToken ? { id_token: refreshed.idToken } : {}),
  };
  const record = { ...state.record, tokens, last_refresh: new Date(nowMs).toISOString() };
  if (state.source.kind === "file") {
    // A failed save still lets this read work; the CLI may then need a new sign-in.
    await writeJsonFileAtomic(state.source.path, record).catch(() => undefined);
  }
  return {
    ...state,
    record,
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken ?? state.refreshToken,
  };
}

type CodexRefreshOutcome =
  | { kind: "updated"; state: CodexOAuthState; redeemed: boolean }
  | { kind: "needs-auth" }
  | { kind: "unavailable" };

/**
 * Bring a stale or rejected login up to date. First take a renewal the CLI already saved (our
 * copy of the refresh token would be "reused"), then redeem it ourselves at most once.
 */
async function refreshCodexAuth(
  ctx: ProviderUsageContext,
  state: CodexOAuthState,
  options: { allowRedeem: boolean },
): Promise<CodexRefreshOutcome> {
  if (state.source.kind === "keychain") {
    const live = await reloadCodexAuth(ctx, state.source);
    return live && live.accessToken !== state.accessToken
      ? { kind: "updated", state: live, redeemed: false }
      : { kind: "unavailable" };
  }

  return withRefreshLock(state.source.path, async () => {
    const live = (await reloadCodexAuth(ctx, state.source)) ?? state;
    if (live.accessToken !== state.accessToken && !codexAuthNeedsRefresh(live, ctx.nowMs)) {
      return { kind: "updated", state: live, redeemed: false };
    }
    if (!options.allowRedeem) {
      return live.accessToken !== state.accessToken
        ? { kind: "updated", state: live, redeemed: false }
        : { kind: "needs-auth" };
    }
    if (!live.refreshToken) {
      return { kind: "needs-auth" };
    }

    const refreshed = await refreshOAuthAccessToken({
      refreshUrl: REFRESH_URL,
      refreshToken: live.refreshToken,
      clientId: OAUTH_CLIENT_ID,
      bodyFormat: "form",
    });
    if (refreshed.ok) {
      return {
        kind: "updated",
        state: await persistRotatedCodexAuth(live, refreshed, ctx.nowMs),
        redeemed: true,
      };
    }
    if (refreshed.errorCode === REFRESH_TOKEN_REUSED_CODE) {
      const rotated = await reloadCodexAuth(ctx, state.source);
      return rotated && rotated.accessToken !== live.accessToken
        ? { kind: "updated", state: rotated, redeemed: false }
        : { kind: "needs-auth" };
    }
    if (refreshed.errorCode && REFRESH_TOKEN_DEAD_CODES.has(refreshed.errorCode)) {
      return { kind: "needs-auth" };
    }
    // Network trouble or a 5xx says nothing about the login itself.
    return { kind: "unavailable" };
  });
}

function resetFromWindow(
  window: Record<string, unknown> | null,
  nowMs: number,
): string | undefined {
  const explicit = isoFromUnixSeconds(window?.reset_at);
  if (explicit) {
    return explicit;
  }
  const after = asFiniteNumber(window?.reset_after_seconds);
  if (after !== undefined && after > 0) {
    return new Date(nowMs + after * 1000).toISOString();
  }
  return undefined;
}

export function parseCodexUsage(input: {
  json: unknown;
  headers?: Record<string, string>;
  nowMs: number;
}) {
  const root = asRecord(input.json);
  const headers = input.headers ?? {};
  const rateLimit = asRecord(root?.rate_limit);
  const limits: ServerProviderUsageLimit[] = [];
  const usageLines: ServerProviderUsageLine[] = [];

  const pushWindow = (
    label: string,
    windowValue: unknown,
    headerName: string,
    fallbackDurationMins: number,
  ): void => {
    const window = asRecord(windowValue);
    if (!window) {
      return;
    }
    const usedPercent =
      clampPercent(asFiniteNumber(headers[headerName])) ??
      clampPercent(asFiniteNumber(window.used_percent));
    const resetsAt = resetFromWindow(window, input.nowMs);
    const windowSeconds = asFiniteNumber(window.limit_window_seconds);
    const windowDurationMins =
      windowSeconds !== undefined ? Math.round(windowSeconds / 60) : fallbackDurationMins;
    if (usedPercent === undefined && !resetsAt) {
      return;
    }
    limits.push({
      window: label,
      ...(usedPercent !== undefined ? { usedPercent } : {}),
      ...(resetsAt ? { resetsAt } : {}),
      windowDurationMins,
    });
  };

  pushWindow("5h", rateLimit?.primary_window, "x-codex-primary-used-percent", 300);
  pushWindow("Weekly", rateLimit?.secondary_window, "x-codex-secondary-used-percent", 10_080);

  const credits = asRecord(root?.credits);
  const balance =
    asFiniteNumber(headers["x-codex-credits-balance"]) ?? asFiniteNumber(credits?.balance);
  if (balance !== undefined && (credits?.has_credits !== false || balance > 0)) {
    usageLines.push({ label: "Credits", value: `${formatUsd(balance)} remaining` });
  }

  const planType = asString(root?.plan_type);
  return buildSnapshot({
    provider: "codex",
    nowMs: input.nowMs,
    status: "ok",
    source: SOURCE,
    limits,
    usageLines,
    ...(planType ? { planName: titleCase(planType) } : {}),
  });
}

export const codexUsageFetcher: ProviderUsageFetcher = {
  provider: "codex",
  async fetch(ctx) {
    const auth = await resolveCodexAuth(ctx);
    if (!auth) {
      return needsAuthSnapshot("codex", ctx.nowMs, SOURCE);
    }
    if (auth.kind === "api-key") {
      return unsupportedSnapshot(
        "codex",
        ctx.nowMs,
        SOURCE,
        "Codex API-key auth has no usage endpoint. Sign in with ChatGPT to see usage.",
      );
    }

    let state = auth;
    // At most one redemption per read: a second one can only burn tokens, not fix anything.
    let allowRedeem = true;
    if (codexAuthNeedsRefresh(state, ctx.nowMs)) {
      const outcome = await refreshCodexAuth(ctx, state, { allowRedeem });
      if (outcome.kind === "needs-auth") {
        return needsAuthSnapshot("codex", ctx.nowMs, SOURCE);
      }
      if (outcome.kind === "updated") {
        allowRedeem = !outcome.redeemed;
        state = outcome.state;
      }
    }

    try {
      let result = await fetchCodexUsage(state);
      if (isAuthFailureStatus(result.status)) {
        // The stored expiry can lag reality (revocation, clock skew): renew and retry once.
        const outcome = await refreshCodexAuth(ctx, state, { allowRedeem });
        if (outcome.kind === "updated" && outcome.state.accessToken !== state.accessToken) {
          state = outcome.state;
          result = await fetchCodexUsage(state);
        }
      }
      if (isAuthFailureStatus(result.status)) {
        return needsAuthSnapshot("codex", ctx.nowMs, SOURCE);
      }
      if (!result.ok) {
        return errorSnapshot(
          "codex",
          ctx.nowMs,
          SOURCE,
          `Codex usage request failed (${result.status}).`,
        );
      }
      return parseCodexUsage({
        json: result.json,
        headers: Object.fromEntries(result.headers),
        nowMs: ctx.nowMs,
      });
    } catch {
      return errorSnapshot("codex", ctx.nowMs, SOURCE, "Could not reach the Codex usage endpoint.");
    }
  },
};

function fetchCodexUsage(state: CodexOAuthState) {
  return fetchJson({
    url: USAGE_URL,
    headers: {
      Authorization: `Bearer ${state.accessToken}`,
      Accept: "application/json",
      "User-Agent": "DJL",
      ...(state.accountId ? { "ChatGPT-Account-Id": state.accountId } : {}),
    },
  });
}
