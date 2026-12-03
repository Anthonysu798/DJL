// FILE: remoteOpenScreen.ts
// Purpose: Turns a paired phone's "open this on your computer" request into a desktop route.

import type { HarnessAccount } from "@djl/contracts";

import { SETTINGS_TARGETS } from "../settingsNavigation";

export const REMOTE_OPEN_SCREEN_PREFIX = "remote-open-screen:";

export type RemoteOpenScreenRequest =
  | { screen: "aiAccountSignIn"; provider: string; accountId: string | null }
  | { screen: "multipostAccounts"; threadId: string }
  // A bot template's plugin, to add and sign in to here.
  | { screen: "plugin"; pluginId: string };

export function parseRemoteOpenScreenAction(action: string): RemoteOpenScreenRequest | null {
  if (!action.startsWith(REMOTE_OPEN_SCREEN_PREFIX)) return null;
  const params = new URLSearchParams(action.slice(REMOTE_OPEN_SCREEN_PREFIX.length));
  const screen = params.get("screen");
  if (screen === "aiAccountSignIn") {
    const provider = params.get("provider");
    if (!provider) return null;
    return { screen, provider, accountId: params.get("accountId") || null };
  }
  if (screen === "multipostAccounts") {
    const threadId = params.get("threadId");
    return threadId ? { screen, threadId } : null;
  }
  if (screen === "plugin") {
    const pluginId = params.get("pluginId");
    return pluginId ? { screen, pluginId } : null;
  }
  return null;
}

export function remoteOpenScreenNavigation(request: RemoteOpenScreenRequest, nonce: string) {
  if (request.screen === "multipostAccounts")
    return {
      to: "/social/$socialThreadId" as const,
      params: { socialThreadId: request.threadId },
      search: { multipostView: "accounts" as const },
    };
  if (request.screen === "plugin")
    return { to: "/plugins/$pluginId" as const, params: { pluginId: request.pluginId } };
  const { provider, accountId } = request;
  // Coding plans take an API key typed on this computer; show where to enter it.
  if (provider.startsWith("codingPlan:"))
    return {
      to: "/settings" as const,
      search: { section: "accounts", target: SETTINGS_TARGETS.modelProviders },
    };
  if (provider === "djlCloud") return { to: "/settings" as const, search: { section: "accounts" } };
  return {
    to: "/settings" as const,
    search: {
      section: "accounts",
      signIn: provider,
      ...(accountId && accountId !== "default" ? { signInAccount: accountId } : {}),
      signInNonce: nonce,
    },
  };
}

export function readRemoteSignInRequest(
  search: Record<string, unknown>,
): { provider: string; accountId: string | null; nonce: string } | null {
  const provider = typeof search.signIn === "string" ? search.signIn : null;
  const nonce = typeof search.signInNonce === "string" ? search.signInNonce : null;
  if (!provider || !nonce) return null;
  const accountId = typeof search.signInAccount === "string" ? search.signInAccount : null;
  return { provider, accountId, nonce };
}

// Nonces already acted on in this window, so going back or reopening settings never restarts one.
const claimedRemoteSignIns = new Set<string>();

/** True the first time a phone sign-in request is seen; false ever after. */
export function claimRemoteSignIn(nonce: string): boolean {
  if (claimedRemoteSignIns.has(nonce)) return false;
  claimedRemoteSignIns.add(nonce);
  return true;
}

/** The settings search without the phone's sign-in request. */
export function withoutRemoteSignIn(search: Record<string, unknown>): Record<string, unknown> {
  const { signIn: _signIn, signInAccount: _account, signInNonce: _nonce, ...rest } = search;
  return rest;
}

export type RemoteSignInBlockedReason = "not-installed" | "disabled" | "incompatible";

/** Why a phone's sign-in request cannot start on this computer, or null when it can. */
export function remoteSignInBlockedReason(
  account: Pick<HarnessAccount, "installed" | "enabled" | "status">,
): RemoteSignInBlockedReason | null {
  if (!account.installed) return "not-installed";
  if (!account.enabled) return "disabled";
  if (account.status === "incompatible") return "incompatible";
  return null;
}
