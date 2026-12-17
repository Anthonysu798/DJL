// FILE: callLoop.ts
// Purpose: The small rules of a voice call that are worth testing on their own.

/** While asleep only short clips can be "Hey DJL …"; longer talk is not for DJL. */
export const WAKE_CLIP_MAX_MS = 8_000;
/** After DJL stops talking the room still rings with its voice for a moment. */
export const ECHO_TAIL_MS = 300;

export function shouldSendWhileAsleep(durationMs: number): boolean {
  return durationMs <= WAKE_CLIP_MAX_MS;
}
