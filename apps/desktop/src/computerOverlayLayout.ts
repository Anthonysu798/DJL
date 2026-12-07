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

/** agent-desktop names windows `w-<CGWindowID>`; the number is what screen capture knows. */
export function windowIdNumber(id: string | undefined): number | null {
  const match = id ? /^w-(\d+)$/.exec(id) : null;
  return match ? Number(match[1]) : null;
}

/** Both switches default on; only an explicit `false` turns one off. */
export function normalizeOverlayPreferences(value: unknown): DesktopComputerOverlayPreferences {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { cursor: raw.cursor !== false, preview: raw.preview !== false };
}
