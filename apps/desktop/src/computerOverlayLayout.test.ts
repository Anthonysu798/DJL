import { describe, expect, it } from "vitest";

import {
  displaysShowing,
  displayHolding,
  normalizeOverlayPreferences,
  previewBounds,
  previewPlacement,
} from "./computerOverlayLayout";

// The person's three displays: one left of the main display (negative x), the main one, and one
// above-right with its own origin. Electron's bounds and accessibility frames are both
// top-left-origin points.
const LEFT = {
  id: 1,
  bounds: { x: -1920, y: 0, width: 1920, height: 1080 },
  workArea: { x: -1920, y: 25, width: 1920, height: 1055 },
};
const MAIN = {
  id: 2,
  bounds: { x: 0, y: 0, width: 1512, height: 982 },
  workArea: { x: 0, y: 38, width: 1512, height: 944 },
};
const TOP = {
  id: 3,
  bounds: { x: 1512, y: -400, width: 2560, height: 1440 },
  workArea: { x: 1512, y: -375, width: 2560, height: 1415 },
};
const DISPLAYS = [LEFT, MAIN, TOP];

describe("computer overlay layout", () => {
  it("draws on every display a window spans, and only those", () => {
    expect(
      displaysShowing({ x: -400, y: 100, width: 800, height: 600 }, DISPLAYS).map((d) => d.id),
    ).toEqual([1, 2]);
    expect(
      displaysShowing({ x: 1600, y: -300, width: 500, height: 400 }, DISPLAYS).map((d) => d.id),
    ).toEqual([3]);
    expect(displaysShowing({ x: 9000, y: 9000, width: 10, height: 10 }, DISPLAYS)).toEqual([]);
  });

  it("puts the preview on the display holding most of the window, bottom-right of its work area", () => {
    expect(displayHolding({ x: -400, y: 100, width: 800, height: 600 }, DISPLAYS, MAIN).id).toBe(1);
    expect(displayHolding(null, DISPLAYS, MAIN).id).toBe(2);
    expect(previewBounds(LEFT, { width: 320, height: 300 })).toEqual({
      x: -1920 + 1920 - 320 - 16,
      y: 25 + 1055 - 300 - 16,
      width: 320,
      height: 300,
    });
  });

  it("keeps both switches on unless the user turned one off", () => {
    expect(normalizeOverlayPreferences(undefined)).toEqual({ cursor: true, preview: true });
    expect(normalizeOverlayPreferences({ cursor: false, preview: "no" })).toEqual({
      cursor: false,
      preview: true,
    });
  });

  it("places the preview where it never covers the window being used", () => {
    const size = { width: 320, height: 300 };
    const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    // A dialog sits in the bottom-right corner, where the preview would go first.
    const dialog = { x: 1100, y: 600, width: 400, height: 360 };
    const placed = previewPlacement(dialog, DISPLAYS, MAIN, size);
    expect(overlaps(placed, dialog)).toBe(false);
    expect(placed).toMatchObject(size);
    // A window filling the main display: the preview goes to another display.
    const full = { x: 0, y: 25, width: 1512, height: 957 };
    const elsewhere = previewPlacement(full, DISPLAYS, MAIN, size);
    expect(overlaps(elsewhere, full)).toBe(false);
    // One display, filled: a slim preview in the corner the window covers least.
    const only = [MAIN];
    const slim = previewPlacement(full, only, MAIN, size);
    expect(slim.height).toBeLessThan(size.height);
    expect(slim.width).toBeLessThanOrEqual(size.width);
    // Nothing known about the window: bottom-right as before.
    expect(previewPlacement(null, DISPLAYS, MAIN, size)).toEqual(previewBounds(MAIN, size));
  });
});
