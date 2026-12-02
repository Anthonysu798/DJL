// Long enough that a splash dismissed almost at once does not flash on and off.
const MINIMUM_SPLASH_MS = 300;

export function remainingSplashDuration(mountedAt: number): number {
  return Math.max(0, MINIMUM_SPLASH_MS - (performance.now() - mountedAt));
}
