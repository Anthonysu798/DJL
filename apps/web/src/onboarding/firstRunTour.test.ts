import { describe, expect, it } from "vitest";

import {
  FIRST_RUN_TOUR_STORAGE_KEY,
  FIRST_RUN_TOUR_TARGETS,
  FIRST_RUN_TOUR_VERSION,
  FIRST_RUN_TUTORIAL_REPLAY_TARGET,
  MODEL_PICKER_TARGET,
  markFirstRunTourSeen,
  resolveCloudWelcome,
  shouldAutoStartFirstRunTour,
} from "./firstRunTour";

describe("first-run tour state", () => {
  it("tours today's surfaces and ends where the guide can be replayed", () => {
    expect(FIRST_RUN_TOUR_TARGETS).toEqual([
      "composer",
      MODEL_PICKER_TARGET,
      "work-mode",
      "sidebar-nav",
      "usage",
      FIRST_RUN_TUTORIAL_REPLAY_TARGET,
    ]);
  });

  it("uses a new storage key so everyone sees the new guide once", () => {
    expect(FIRST_RUN_TOUR_STORAGE_KEY).toBe("djl:guide:v2");
    expect(FIRST_RUN_TOUR_VERSION).toBe(2);
  });

  it("waits for thread hydration before opening an unseen tour", () => {
    expect(
      shouldAutoStartFirstRunTour({
        threadsHydrated: false,
        seenVersion: 0,
        welcomePending: false,
      }),
    ).toBe(false);
    expect(
      shouldAutoStartFirstRunTour({
        threadsHydrated: true,
        seenVersion: 0,
        welcomePending: false,
      }),
    ).toBe(true);
  });

  it("waits while the DJL Cloud welcome dialog is open or about to open", () => {
    expect(
      shouldAutoStartFirstRunTour({
        threadsHydrated: true,
        seenVersion: 0,
        welcomePending: true,
      }),
    ).toBe(false);
  });

  it("does not reopen a completed tour at the current version", () => {
    expect(
      shouldAutoStartFirstRunTour({
        threadsHydrated: true,
        seenVersion: FIRST_RUN_TOUR_VERSION,
        welcomePending: false,
      }),
    ).toBe(false);
  });

  it("marks completion without moving a newer stored version backwards", () => {
    expect(markFirstRunTourSeen({ seenVersion: 0 })).toEqual({
      seenVersion: FIRST_RUN_TOUR_VERSION,
    });
    expect(markFirstRunTourSeen({ seenVersion: FIRST_RUN_TOUR_VERSION + 1 })).toEqual({
      seenVersion: FIRST_RUN_TOUR_VERSION + 1,
    });
  });
});

describe("DJL Cloud welcome dialog", () => {
  const signedOut = { signedIn: false } as const;
  const base = { electron: true, dismissed: false, status: { data: signedOut, isError: false } };

  it("shows on a fresh desktop profile once the account status says signed out", () => {
    expect(resolveCloudWelcome(base)).toBe("show");
  });

  it("is pending while the account status is loading", () => {
    expect(resolveCloudWelcome({ ...base, status: { data: undefined, isError: false } })).toBe(
      "pending",
    );
  });

  it("never shows when the status check fails, so the tour is not held forever", () => {
    expect(resolveCloudWelcome({ ...base, status: { data: undefined, isError: true } })).toBe(
      "none",
    );
  });

  it("never shows once dismissed, when signed in, or outside the desktop app", () => {
    expect(resolveCloudWelcome({ ...base, dismissed: true })).toBe("none");
    expect(
      resolveCloudWelcome({ ...base, status: { data: { signedIn: true }, isError: false } }),
    ).toBe("none");
    expect(resolveCloudWelcome({ ...base, electron: false })).toBe("none");
  });

  it("shows again for an expired session", () => {
    expect(
      resolveCloudWelcome({
        ...base,
        status: { data: { signedIn: true, problem: "session_expired" }, isError: false },
      }),
    ).toBe("show");
  });
});
