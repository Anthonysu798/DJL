import { afterEach, describe, expect, it, vi } from "vitest";

import { noteSocketBridgeWsUrl, resolveWsHttpUrl } from "./wsHttpUrl";

describe("resolveWsHttpUrl", () => {
  afterEach(() => {
    noteSocketBridgeWsUrl(null);
    vi.unstubAllGlobals();
  });

  it("follows the URL the socket connected with, without asking the bridge again", () => {
    const getWsUrl = vi.fn(() => "ws://127.0.0.1:1111/?token=old");
    vi.stubGlobal("window", { desktopBridge: { getWsUrl }, location: { origin: "djl://app" } });

    noteSocketBridgeWsUrl("ws://127.0.0.1:3990/?token=box");
    expect(resolveWsHttpUrl("/api/project-favicon?cwd=%2Fa")).toBe(
      "http://127.0.0.1:3990/api/project-favicon?cwd=%2Fa&token=box",
    );
    expect(getWsUrl).not.toHaveBeenCalled();
  });

  it("asks the bridge before any socket has connected", () => {
    const getWsUrl = vi.fn(() => "ws://127.0.0.1:1111/?token=local");
    vi.stubGlobal("window", { desktopBridge: { getWsUrl }, location: { origin: "djl://app" } });

    expect(resolveWsHttpUrl("/x")).toBe("http://127.0.0.1:1111/x?token=local");
    expect(getWsUrl).toHaveBeenCalledOnce();
  });
});
