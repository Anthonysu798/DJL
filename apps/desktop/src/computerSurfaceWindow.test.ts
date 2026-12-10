import { describe, expect, it } from "vitest";

import {
  appWindows,
  computerSurfaceUrl,
  computerSurfaceWindowOptions,
  markComputerSurfaceWindow,
} from "./computerSurfaceWindow";

const BOUNDS = { x: -1920, y: 0, width: 1920, height: 1080 };

describe("computer-use surface windows", () => {
  it("never take focus, keys or the pointer, and float over full-screen apps", () => {
    for (const kind of ["overlay", "preview"] as const) {
      const options = computerSurfaceWindowOptions(kind, BOUNDS, "/preload.js", false);
      expect(options).toMatchObject({
        ...BOUNDS,
        type: "panel",
        show: false,
        focusable: false,
        frame: false,
        transparent: true,
        hasShadow: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        resizable: false,
        movable: false,
        fullscreenable: false,
        webPreferences: {
          preload: "/preload.js",
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
    }
    // Only the preview takes clicks, on the first click, without activating DJL.
    expect(computerSurfaceWindowOptions("preview", BOUNDS, "/p.js", false).acceptFirstMouse).toBe(
      true,
    );
  });

  it("renders off screen in background test runs", () => {
    expect(
      computerSurfaceWindowOptions("overlay", BOUNDS, "/p.js", true).webPreferences?.offscreen,
    ).toBe(true);
    expect(
      computerSurfaceWindowOptions("overlay", BOUNDS, "/p.js", false).webPreferences?.offscreen,
    ).toBeUndefined();
  });

  it("loads the surface page beside the app's own entry", () => {
    expect(computerSurfaceUrl("overlay", "djl://app/index.html")).toBe(
      "djl://app/computer-surface.html?surface=overlay",
    );
    expect(computerSurfaceUrl("preview", "http://localhost:5733/")).toBe(
      "http://localhost:5733/computer-surface.html?surface=preview",
    );
  });

  it("are never taken for the app's own window", () => {
    const main = { id: 1 };
    const overlay = { id: 2 };
    markComputerSurfaceWindow(overlay.id);
    expect(appWindows([overlay, main])).toEqual([main]);
    expect(appWindows([overlay])).toEqual([]);
  });
});
