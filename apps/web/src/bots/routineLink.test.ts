import { afterEach, describe, expect, it, vi } from "vitest";

import { routineLinkUrl } from "./routineLink";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("routineLinkUrl", () => {
  it("points at the server the app talks to, without the app's own token", () => {
    vi.stubGlobal("window", {
      location: { origin: "djl://app" },
      desktopBridge: { getWsUrl: () => "ws://127.0.0.1:3773/?token=startup-secret" },
    });
    expect(routineLinkUrl("/hooks/automation/abc")).toBe(
      "http://127.0.0.1:3773/hooks/automation/abc",
    );
  });

  it("uses the page's origin in web mode", () => {
    vi.stubGlobal("window", { location: { origin: "https://djl.example.test" } });
    expect(routineLinkUrl("/hooks/automation/abc")).toBe(
      "https://djl.example.test/hooks/automation/abc",
    );
  });
});
