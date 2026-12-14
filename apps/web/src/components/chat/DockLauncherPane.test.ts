import { describe, expect, it } from "vitest";

import { resolveLauncherUrl } from "./DockLauncherPane";

describe("resolveLauncherUrl", () => {
  it("keeps full web addresses", () => {
    expect(resolveLauncherUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
  });

  it("adds https to a bare domain and http to a local address", () => {
    expect(resolveLauncherUrl("example.com/docs")).toBe("https://example.com/docs");
    expect(resolveLauncherUrl("localhost:5933")).toBe("http://localhost:5933");
    expect(resolveLauncherUrl("127.0.0.1:3000/x")).toBe("http://127.0.0.1:3000/x");
  });

  it("treats file names and phrases as a file search", () => {
    expect(resolveLauncherUrl("RightDock")).toBeNull();
    expect(resolveLauncherUrl("RightDock.tsx")).toBeNull();
    expect(resolveLauncherUrl("README.md")).toBeNull();
    expect(resolveLauncherUrl("www.example.rs")).toBe("https://www.example.rs");
    expect(resolveLauncherUrl("open the readme")).toBeNull();
    expect(resolveLauncherUrl("")).toBeNull();
  });
});
