// FILE: computerOverlayLayout.ts
// Purpose: Where DJL's computer-use overlay and floating preview go across the user's displays.
//          Electron display bounds and macOS accessibility frames are both global points with a
//          top-left origin on the main display, so displays left of or above it have negative
//          origins and no conversion is needed between them.

import type { DesktopComputerOverlayPreferences } from "@djl/contracts";

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface DisplayInfo {
  readonly id: number;
  readonly bounds: Rect;
  readonly workArea: Rect;
}

function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** The displays a window shows on: each gets its own overlay window. */
export function displaysShowing<T extends DisplayInfo>(frame: Rect, displays: readonly T[]): T[] {
  return displays.filter((display) => overlap(frame, display.bounds) > 0);
}

/** The display holding most of the window, or the fallback when it is unknown or off screen. */
export function displayHolding<T extends DisplayInfo>(
  frame: Rect | null,
  displays: readonly T[],
  fallback: T,
): T {
  let best = fallback;
  let bestArea = 0;
  if (frame)
    for (const display of displays) {
      const area = overlap(frame, display.bounds);
      if (area > bestArea) {
        best = display;
        bestArea = area;
      }
    }
  return best;
}

const PREVIEW_MARGIN = 16;

/** The preview's place: the bottom-right corner of the display's work area. */
export function previewBounds(
  display: DisplayInfo,
  size: { readonly width: number; readonly height: number },
): Rect {
  const area = display.workArea;
  return {
    x: area.x + area.width - size.width - PREVIEW_MARGIN,
    y: area.y + area.height - size.height - PREVIEW_MARGIN,
    width: size.width,
    height: size.height,
  };
}

/** The preview's height when no corner is free of the window: just the app, step and Stop. */
const SLIM_PREVIEW_HEIGHT = 96;

function corners(display: DisplayInfo, size: { readonly width: number; readonly height: number }) {
  const area = display.workArea;
  const left = area.x + PREVIEW_MARGIN;
  const right = area.x + area.width - size.width - PREVIEW_MARGIN;
  const top = area.y + PREVIEW_MARGIN;
  const bottom = area.y + area.height - size.height - PREVIEW_MARGIN;
  const { width, height } = size;
  return [
    { x: right, y: bottom, width, height },
    { x: left, y: bottom, width, height },
    { x: right, y: top, width, height },
    { x: left, y: top, width, height },
  ];
}

/**
 * Where the preview goes: a corner that leaves the window being used uncovered, so it never sits
 * over the button the agent is about to press. The window's own display first, then the others;
 * when every corner overlaps it, a slim preview in the corner it covers least.
 */
export function previewPlacement(
  frame: Rect | null,
  displays: readonly DisplayInfo[],
  fallback: DisplayInfo,
  size: { readonly width: number; readonly height: number },
): Rect {
  if (!frame) return previewBounds(fallback, size);
  const home = displayHolding(frame, displays, fallback);
  for (const display of [home, ...displays.filter((each) => each.id !== home.id)])
    for (const corner of corners(display, size)) if (overlap(corner, frame) === 0) return corner;
  return corners(home, { width: size.width, height: SLIM_PREVIEW_HEIGHT }).reduce((best, corner) =>
    overlap(corner, frame) < overlap(best, frame) ? corner : best,
  );
}

/** Both switches default on; only an explicit `false` turns one off. */
export function normalizeOverlayPreferences(value: unknown): DesktopComputerOverlayPreferences {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { cursor: raw.cursor !== false, preview: raw.preview !== false };
}
