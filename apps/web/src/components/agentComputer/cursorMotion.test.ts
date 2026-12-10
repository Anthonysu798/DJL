import { describe, expect, it } from "vitest";

import { glideDurationMs, glidePath, paceGlide } from "./cursorMotion";

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("agent cursor motion", () => {
  it("takes longer for longer moves, between 200 and 600 ms", () => {
    expect(glideDurationMs(0)).toBe(200);
    expect(glideDurationMs(40)).toBeGreaterThanOrEqual(200);
    expect(glideDurationMs(300)).toBeGreaterThan(glideDurationMs(100));
    expect(glideDurationMs(5_000)).toBe(600);
  });

  it("starts at the old point and settles exactly on the target", () => {
    const from = { x: -1500, y: 300 };
    const to = { x: -1100, y: 520 };
    const path = glidePath(from, to);
    expect(path(0)).toEqual(from);
    expect(path(1)).toEqual(to);
  });

  it("curves like a hand, not a straight line", () => {
    const from = { x: 0, y: 0 };
    const to = { x: 400, y: 0 };
    const mid = glidePath(from, to)(0.5);
    expect(Math.abs(mid.y)).toBeGreaterThan(8);
  });

  it("eases in and out: slow at both ends, fast in the middle", () => {
    const from = { x: 0, y: 0 };
    const to = { x: 400, y: 0 };
    const path = glidePath(from, to);
    const early = distance(path(0), path(0.1));
    const middle = distance(path(0.45), path(0.55));
    expect(middle).toBeGreaterThan(early * 2);
  });

  it("overshoots a little, then settles back", () => {
    const from = { x: 0, y: 0 };
    const to = { x: 400, y: 0 };
    const path = glidePath(from, to);
    const furthest = Math.max(...Array.from({ length: 101 }, (_, step) => path(step / 100).x));
    expect(furthest).toBeGreaterThan(400);
    expect(furthest).toBeLessThan(412);
  });

  it("stays put when it is already there", () => {
    const at = { x: 10, y: 20 };
    expect(glidePath(at, at)(0.5)).toEqual(at);
  });

  it("glides faster when the actions come fast, so the cursor keeps up", () => {
    expect(paceGlide(600, Number.POSITIVE_INFINITY)).toBe(600);
    expect(paceGlide(600, 200)).toBeLessThanOrEqual(160);
    expect(paceGlide(600, 50)).toBe(120);
    expect(paceGlide(200, 1_000)).toBe(200);
  });
});
