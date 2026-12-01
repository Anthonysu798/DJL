import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderUsageContext } from "../types.ts";
import { codexUsageFetcher } from "./codex.ts";

const NOW_MS = 1_800_000_000_000;
const TOKEN_URL = "https://auth.openai.com/oauth/token";
const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const USAGE_JSON = {
  plan_type: "pro",
  rate_limit: { primary_window: { used_percent: 12, reset_after_seconds: 600 } },
};

/** A JWT-shaped access token whose `exp` is `expMs` (Codex tokens carry their expiry). */
function jwt(name: string, expMs: number): string {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(expMs / 1000), name })).toString(
    "base64url",
  );
  return `e30.${payload}.sig`;
}

const dirs: string[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function account(tokens: Record<string, unknown>) {
  const dir = await mkdtemp(path.join(tmpdir(), "djl-codex-usage-"));
  dirs.push(dir);
  const file = path.join(dir, "auth.json");
  await writeFile(
    file,
    JSON.stringify({ auth_mode: "chatgpt", last_refresh: "2026-01-01T00:00:00Z", tokens }),
  );
  const ctx: ProviderUsageContext = {
    homeDir: dir,
    env: {},
    platform: "linux",
    nowMs: NOW_MS,
    accountDir: dir,
  };
  return { file, ctx };
}

/** Stubs fetch with the token endpoint's and usage endpoint's answers; records every call. */
function stubFetch(
  answer: (url: string, init: RequestInit) => { status: number; json: unknown },
): Array<{ url: string; init: RequestInit }> {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const { status, json } = answer(url, init);
    return new Response(JSON.stringify(json), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  return calls;
}

const bearer = (init: RequestInit) => (init.headers as Record<string, string>).Authorization;

describe("codex usage keeps an idle account signed in", () => {
  it("renews an expired access token and writes the new tokens back to the account's auth.json", async () => {
    const expired = jwt("old", NOW_MS - 60_000);
    const fresh = jwt("new", NOW_MS + 10 * 24 * 3600_000);
    const { file, ctx } = await account({
      access_token: expired,
      refresh_token: "rt-old",
      id_token: "id-old",
      account_id: "acct-1",
    });
    const calls = stubFetch((url) =>
      url === TOKEN_URL
        ? {
            status: 200,
            json: { access_token: fresh, refresh_token: "rt-new", id_token: "id-new" },
          }
        : { status: 200, json: USAGE_JSON },
    );

    const snapshot = await codexUsageFetcher.fetch(ctx);

    expect(snapshot.status ?? "ok").toBe("ok");
    expect(calls.map((call) => call.url)).toEqual([TOKEN_URL, USAGE_URL]);
    const body = new URLSearchParams(String(calls[0]!.init.body));
    expect(Object.fromEntries(body)).toMatchObject({
      grant_type: "refresh_token",
      refresh_token: "rt-old",
    });
    expect(bearer(calls[1]!.init)).toBe(`Bearer ${fresh}`);
    const saved = JSON.parse(await readFile(file, "utf8"));
    expect(saved.auth_mode).toBe("chatgpt");
    expect(saved.tokens).toEqual({
      access_token: fresh,
      refresh_token: "rt-new",
      id_token: "id-new",
      account_id: "acct-1",
    });
    expect(saved.last_refresh).toBe(new Date(NOW_MS).toISOString());
  });

  it("leaves a login that is still fresh alone", async () => {
    const fresh = jwt("fresh", NOW_MS + 3600_000);
    const { file, ctx } = await account({ access_token: fresh, refresh_token: "rt" });
    const before = await readFile(file, "utf8");
    const calls = stubFetch(() => ({ status: 200, json: USAGE_JSON }));

    await codexUsageFetcher.fetch(ctx);

    expect(calls.map((call) => call.url)).toEqual([USAGE_URL]);
    expect(await readFile(file, "utf8")).toBe(before);
  });

  it("says the account needs a new sign-in when its refresh token is dead, without touching the file", async () => {
    const { file, ctx } = await account({
      access_token: jwt("old", NOW_MS - 60_000),
      refresh_token: "rt-dead",
    });
    const before = await readFile(file, "utf8");
    stubFetch((url) =>
      url === TOKEN_URL
        ? { status: 400, json: { error: { code: "refresh_token_expired" } } }
        : { status: 200, json: USAGE_JSON },
    );

    const snapshot = await codexUsageFetcher.fetch(ctx);

    expect(snapshot.status).toBe("needs-auth");
    expect(await readFile(file, "utf8")).toBe(before);
  });

  it("renews once and retries when the usage endpoint rejects a token that looked fresh", async () => {
    const revoked = jwt("revoked", NOW_MS + 3600_000);
    const fresh = jwt("new", NOW_MS + 10 * 24 * 3600_000);
    const { ctx } = await account({ access_token: revoked, refresh_token: "rt" });
    const calls = stubFetch((url, init) => {
      if (url === TOKEN_URL) return { status: 200, json: { access_token: fresh } };
      return bearer(init) === `Bearer ${fresh}`
        ? { status: 200, json: USAGE_JSON }
        : { status: 401, json: {} };
    });

    const snapshot = await codexUsageFetcher.fetch(ctx);

    expect(snapshot.status ?? "ok").toBe("ok");
    expect(calls.map((call) => call.url)).toEqual([USAGE_URL, TOKEN_URL, USAGE_URL]);
  });
});
