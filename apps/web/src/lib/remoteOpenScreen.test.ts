import { describe, expect, it } from "vitest";

import { SETTINGS_TARGETS } from "../settingsNavigation";
import {
  claimRemoteSignIn,
  parseRemoteOpenScreenAction,
  readRemoteSignInRequest,
  remoteOpenScreenNavigation,
  remoteSignInBlockedReason,
  withoutRemoteSignIn,
} from "./remoteOpenScreen";

describe("remote open screen", () => {
  it("parses an AI account sign-in and a MultiPost request", () => {
    expect(
      parseRemoteOpenScreenAction(
        "remote-open-screen:screen=aiAccountSignIn&provider=codex&accountId=work",
      ),
    ).toEqual({ screen: "aiAccountSignIn", provider: "codex", accountId: "work" });
    expect(
      parseRemoteOpenScreenAction("remote-open-screen:screen=multipostAccounts&threadId=t-1"),
    ).toEqual({ screen: "multipostAccounts", threadId: "t-1" });
    expect(
      parseRemoteOpenScreenAction("remote-open-screen:screen=plugin&pluginId=semrush"),
    ).toEqual({ screen: "plugin", pluginId: "semrush" });
  });

  it("rejects other actions and incomplete requests", () => {
    expect(parseRemoteOpenScreenAction("open-settings")).toBeNull();
    expect(parseRemoteOpenScreenAction("remote-open-screen:screen=x")).toBeNull();
    expect(parseRemoteOpenScreenAction("remote-open-screen:screen=multipostAccounts")).toBeNull();
    expect(parseRemoteOpenScreenAction("remote-open-screen:screen=aiAccountSignIn")).toBeNull();
    expect(parseRemoteOpenScreenAction("remote-open-screen:screen=plugin")).toBeNull();
  });

  it("routes CLI accounts, harnesses, coding plans, DJL Cloud and MultiPost", () => {
    expect(
      remoteOpenScreenNavigation(
        { screen: "aiAccountSignIn", provider: "codex", accountId: "work" },
        "n1",
      ),
    ).toEqual({
      to: "/settings",
      search: { section: "accounts", signIn: "codex", signInAccount: "work", signInNonce: "n1" },
    });
    for (const accountId of [null, "default"])
      expect(
        remoteOpenScreenNavigation(
          { screen: "aiAccountSignIn", provider: "cursor", accountId },
          "n2",
        ),
      ).toEqual({
        to: "/settings",
        search: { section: "accounts", signIn: "cursor", signInNonce: "n2" },
      });
    expect(
      remoteOpenScreenNavigation(
        { screen: "aiAccountSignIn", provider: "codingPlan:glm", accountId: null },
        "n3",
      ),
    ).toEqual({
      to: "/settings",
      search: { section: "accounts", target: SETTINGS_TARGETS.modelProviders },
    });
    expect(
      remoteOpenScreenNavigation(
        { screen: "aiAccountSignIn", provider: "djlCloud", accountId: null },
        "n4",
      ),
    ).toEqual({ to: "/settings", search: { section: "accounts" } });
    expect(
      remoteOpenScreenNavigation({ screen: "multipostAccounts", threadId: "t-1" }, "n5"),
    ).toEqual({
      to: "/social/$socialThreadId",
      params: { socialThreadId: "t-1" },
      search: { multipostView: "accounts" },
    });
    expect(remoteOpenScreenNavigation({ screen: "plugin", pluginId: "semrush" }, "n6")).toEqual({
      to: "/plugins/$pluginId",
      params: { pluginId: "semrush" },
    });
  });

  it("reads a sign-in request from the settings search only with provider and nonce", () => {
    expect(
      readRemoteSignInRequest({ signIn: "codex", signInAccount: "work", signInNonce: "n" }),
    ).toEqual({ provider: "codex", accountId: "work", nonce: "n" });
    expect(readRemoteSignInRequest({ signIn: "cursor", signInNonce: "n" })).toEqual({
      provider: "cursor",
      accountId: null,
      nonce: "n",
    });
    expect(readRemoteSignInRequest({ signIn: "cursor" })).toBeNull();
    expect(readRemoteSignInRequest({ signInNonce: "n" })).toBeNull();
    expect(readRemoteSignInRequest({ section: "accounts" })).toBeNull();
  });

  it("starts each phone sign-in once, even after the settings page opens again", () => {
    expect(claimRemoteSignIn("n-1")).toBe(true);
    expect(claimRemoteSignIn("n-1")).toBe(false);
    expect(claimRemoteSignIn("n-2")).toBe(true);
  });

  it("drops the phone's sign-in from the address and keeps the rest", () => {
    expect(
      withoutRemoteSignIn({
        section: "accounts",
        signIn: "codex",
        signInAccount: "work",
        signInNonce: "n",
      }),
    ).toEqual({ section: "accounts" });
  });

  it("says why a phone sign-in cannot start on this computer", () => {
    const account = { installed: true, enabled: true, status: "required" } as const;
    expect(remoteSignInBlockedReason(account)).toBeNull();
    expect(remoteSignInBlockedReason({ ...account, status: "ready" })).toBeNull();
    expect(remoteSignInBlockedReason({ ...account, installed: false, status: "missing" })).toBe(
      "not-installed",
    );
    // A tool that is missing and turned off needs installing first.
    expect(remoteSignInBlockedReason({ installed: false, enabled: false, status: "missing" })).toBe(
      "not-installed",
    );
    expect(remoteSignInBlockedReason({ ...account, enabled: false, status: "disabled" })).toBe(
      "disabled",
    );
    expect(remoteSignInBlockedReason({ ...account, status: "incompatible" })).toBe("incompatible");
  });
});
