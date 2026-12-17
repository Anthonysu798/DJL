import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ BrowserWindow: class {}, screen: {} }));

import {
  callBarScript,
  parseWidgetAction,
  readCallBar,
  voiceCallBarPage,
  voiceWidgetPage,
} from "./voiceWidget";

const labels = { chat: "Chat", voice: "Voice", call: "Call", drag: "Drag" };

describe("voice widget", () => {
  it("knows only its own three buttons", () => {
    expect(parseWidgetAction("https://djl-widget.invalid/call")).toBe("call");
    expect(parseWidgetAction("https://djl-widget.invalid/rm")).toBeNull();
    expect(parseWidgetAction("https://example.com/call")).toBeNull();
  });

  it("escapes its labels and runs no scripts", () => {
    const page = voiceWidgetPage({ ...labels, chat: `<img onerror="x">` }, false);
    expect(page).not.toContain("<img");
    expect(page).not.toContain("<script");
    expect(page).toContain("default-src 'none'");
  });

  it("lights the Voice button during a call", () => {
    expect(voiceWidgetPage(labels, true)).toContain('class="hot"');
    expect(voiceWidgetPage(labels, false)).not.toContain('class="hot"');
  });
});

describe("the call bar", () => {
  const bar = {
    status: "Listening to you",
    muted: false,
    live: true,
    labels: { open: "Voice Agent", mute: "Mute", unmute: "Unmute", end: "End call" },
  };

  it("knows its own buttons and nothing else", () => {
    expect(parseWidgetAction("https://djl-widget.invalid/mute")).toBe("mute");
    expect(parseWidgetAction("https://djl-widget.invalid/end")).toBe("end");
    expect(parseWidgetAction("https://djl-widget.invalid/open")).toBe("open");
    expect(parseWidgetAction("https://djl-widget.invalid/delete")).toBeNull();
  });

  it("escapes the words it shows and runs no scripts of its own", () => {
    const page = voiceCallBarPage({ ...bar, status: '<img src=x onerror="alert(1)">' });
    expect(page).not.toContain("<img");
    expect(page).not.toContain("<script");
    expect(page).toContain("default-src 'none'");
    expect(page).toContain("Voice Agent");
  });

  it("reads only short strings and booleans from the renderer", () => {
    expect(readCallBar(null)).toBeUndefined();
    const read = readCallBar({
      status: "x".repeat(500),
      muted: "yes",
      live: true,
      labels: { end: 7 },
    });
    expect(read?.status).toHaveLength(60);
    expect(read?.muted).toBe(false);
    expect(read?.labels.end).toBe("");
  });

  it("updates the bar in place with quoted text only", () => {
    const script = callBarScript({ ...bar, status: '"); alert(1); ("' });
    expect(script).toContain(JSON.stringify('"); alert(1); ("'));
  });
});
