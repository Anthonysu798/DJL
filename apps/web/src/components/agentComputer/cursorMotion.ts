// FILE: cursorMotion.ts
// Purpose: How DJL's agent cursor moves between targets: a gently curved path, eased in and out,
//          that runs a few points past the target and settles back, like a hand on a trackpad.

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Longer moves take longer, from 200 ms for a nudge to 600 ms across a screen. */
export function glideDurationMs(distance: number): number {
  return Math.round(Math.min(600, Math.max(200, 200 + distance * 0.4)));
}

/**
 * A glide shortened to keep up when actions come fast: at most 80% of the time since the last
 * one started, and never under 120 ms.
 */
export function paceGlide(durationMs: number, sinceLastMs: number): number {
  if (!Number.isFinite(sinceLastMs)) return durationMs;
  return Math.round(Math.max(120, Math.min(durationMs, sinceLastMs * 0.8)));
}

/** The share of the glide spent reaching the overshoot point; the rest settles back. */
const OVERSHOOT_AT = 0.82;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);

/** The cursor's position at time t (0 to 1) of a glide from `from` to `to`. */
export function glidePath(from: Point, to: Point): (t: number) => Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.5) return () => ({ x: to.x, y: to.y });
  const ux = dx / distance;
  const uy = dy / distance;
  const overshoot = Math.min(8, distance * 0.025);
  const past = { x: to.x + ux * overshoot, y: to.y + uy * overshoot };
  // A hand's path bows to one side of the straight line.
  const bend = distance * 0.12;
  const control = { x: (from.x + past.x) / 2 - uy * bend, y: (from.y + past.y) / 2 + ux * bend };
  return (t) => {
    if (t <= 0) return { x: from.x, y: from.y };
    if (t >= 1) return { x: to.x, y: to.y };
    if (t < OVERSHOOT_AT) {
      const e = easeInOutCubic(t / OVERSHOOT_AT);
      const a = (1 - e) * (1 - e);
      const b = 2 * (1 - e) * e;
      const c = e * e;
      return {
        x: a * from.x + b * control.x + c * past.x,
        y: a * from.y + b * control.y + c * past.y,
      };
    }
    const s = easeOutQuad((t - OVERSHOOT_AT) / (1 - OVERSHOOT_AT));
    return { x: past.x + (to.x - past.x) * s, y: past.y + (to.y - past.y) * s };
  };
}
