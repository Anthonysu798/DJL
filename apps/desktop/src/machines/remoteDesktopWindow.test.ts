import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ BrowserWindow: vi.fn(), session: {} }));

import { basicAuthHeader, isAllowedViewerUrl } from "./remoteDesktopWindow";

describe("Take control viewer", () => {
  it("loads only the tunnel's own origin and the blob/data URLs its page makes", () => {
    expect(isAllowedViewerUrl("http://127.0.0.1:53000/", 53000)).toBe(true);
    expect(isAllowedViewerUrl("ws://127.0.0.1:53000/websockify", 53000)).toBe(true);
    expect(isAllowedViewerUrl("blob:http://127.0.0.1:53000/4b1c", 53000)).toBe(true);
    expect(isAllowedViewerUrl("data:image/png;base64,AAAA", 53000)).toBe(true);

    expect(isAllowedViewerUrl("http://127.0.0.1:53001/", 53000)).toBe(false);
    expect(isAllowedViewerUrl("http://localhost:53000/", 53000)).toBe(false);
    expect(isAllowedViewerUrl("https://example.com/", 53000)).toBe(false);
    expect(isAllowedViewerUrl("blob:https://example.com/4b1c", 53000)).toBe(false);
    expect(isAllowedViewerUrl("http://djl:secret@127.0.0.1:53000/", 53000)).toBe(false);
    expect(isAllowedViewerUrl("file:///etc/passwd", 53000)).toBe(false);
    expect(isAllowedViewerUrl("not a url", 53000)).toBe(false);
  });

  it("builds a Basic Authorization header", () => {
    expect(basicAuthHeader("djl", "abc")).toBe(
      `Basic ${Buffer.from("djl:abc").toString("base64")}`,
    );
  });
});
