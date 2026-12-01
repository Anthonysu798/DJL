// FILE: startupTimeline.ts
// Purpose: Records when each startup stage first happened, relative to process creation.
// Layer: Desktop startup utility
// Exports: createStartupTimeline, parseRendererStartupMark, STARTUP_MARK_CHANNEL

export const STARTUP_MARK_CHANNEL = "desktop:startup-mark";

const MAX_MARKS = 48;
const RENDERER_MARK_NAME = /^[a-z][a-z0-9-]{0,47}$/;

export interface StartupMark {
  readonly name: string;
  /** Milliseconds since the desktop process was created. */
  readonly ms: number;
}

export function createStartupTimeline(originEpochMs: number) {
  const marks: StartupMark[] = [];
  return {
    originEpochMs,
    /** Only the first occurrence counts: restarts and reopened windows are not startup. */
    mark(name: string, atEpochMs: number = Date.now()): StartupMark | null {
      if (marks.length >= MAX_MARKS || marks.some((mark) => mark.name === name)) return null;
      const mark = { name, ms: Math.round(atEpochMs - originEpochMs) };
      marks.push(mark);
      return mark;
    },
    marks: (): readonly StartupMark[] => marks,
  };
}

/** Renderer input is untrusted: accept only a plain stage name and a finite timestamp. */
export function parseRendererStartupMark(
  name: unknown,
  atEpochMs: unknown,
): { name: string; atEpochMs: number } | null {
  if (typeof name !== "string" || !RENDERER_MARK_NAME.test(name)) return null;
  if (typeof atEpochMs !== "number" || !Number.isFinite(atEpochMs)) return null;
  return { name, atEpochMs };
}
