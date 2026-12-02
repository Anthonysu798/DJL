import { expect, it, vi } from "vitest";
import { createMicrophoneAccessCache } from "./microphoneAccess";

it("asks the system once for a burst of checks, then again after five seconds", () => {
  let now = 1_000;
  const readGranted = vi.fn(() => false);
  const access = createMicrophoneAccessCache(readGranted, () => now);

  expect(access.isGranted()).toBe(false);
  now += 4_999;
  expect(access.isGranted()).toBe(false);
  expect(readGranted).toHaveBeenCalledTimes(1);

  readGranted.mockReturnValue(true);
  now += 1;
  expect(access.isGranted()).toBe(true);
  expect(readGranted).toHaveBeenCalledTimes(2);
});

it("uses an answer the app has just learned without asking the system again", () => {
  const readGranted = vi.fn(() => false);
  const access = createMicrophoneAccessCache(readGranted, () => 0);

  expect(access.isGranted()).toBe(false);
  access.set(true);
  expect(access.isGranted()).toBe(true);
  expect(readGranted).toHaveBeenCalledTimes(1);
});
