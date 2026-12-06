import { describe, expect, it } from "vitest";

import {
  FIRST_RUN_TOUR_VERSION,
  FIRST_RUN_CORE_TOUR_TARGETS,
  FIRST_RUN_LOCAL_AI_TARGETS,
  FIRST_RUN_TOUR_TARGETS,
  FIRST_RUN_TUTORIAL_REPLAY_TARGET,
  SETTINGS_TOUR_VERSION,
  MODEL_GUIDE_TARGET,
  MODEL_GUIDE_VERSION,
  markFirstRunTourSeen,
  markModelGuideSeen,
  markSettingsTourSeen,
  resolveFirstRunTourTargets,
  shouldAutoStartFirstRunTour,
  shouldAutoStartModelGuide,
  shouldAutoStartSettingsTour,
  resolveCloudWelcome,
} from "./firstRunTour";

describe("first-run tour state", () => {
  it("includes the local AI champion walkthrough before Settings", () => {
    expect(FIRST_RUN_LOCAL_AI_TARGETS).toEqual([
      "local-ai-purpose",
      "local-ai-device",
      "local-ai-prepare",
    ]);
    expect(FIRST_RUN_TOUR_TARGETS).toEqual([
      FIRST_RUN_CORE_TOUR_TARGETS[0],
      FIRST_RUN_CORE_TOUR_TARGETS[1],
      ...FIRST_RUN_LOCAL_AI_TARGETS,
      FIRST_RUN_CORE_TOUR_TARGETS[2],
      FIRST_RUN_CORE_TOUR_TARGETS[3],
    ]);
    expect(FIRST_RUN_CORE_TOUR_TARGETS).toEqual([
      "work-mode",
      "project-mode",
      "settings",
      FIRST_RUN_TUTORIAL_REPLAY_TARGET,
    ]);
  });

  it("appends the desktop model guide as the final first-run step", () => {
    expect(
      resolveFirstRunTourTargets({ includeLocalAiSteps: true, includeModelGuide: true }).at(-1),
    ).toBe(MODEL_GUIDE_TARGET);
    expect(
      resolveFirstRunTourTargets({ includeLocalAiSteps: false, includeModelGuide: false }),
    ).toEqual(FIRST_RUN_CORE_TOUR_TARGETS);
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

describe("model guide state", () => {
  it("uses a separate composer target and waits until the basic tour is complete", () => {
    expect(MODEL_GUIDE_TARGET).toBe("model-guide");
    expect(
      shouldAutoStartModelGuide({
        firstRunSeenVersion: 0,
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoStartModelGuide({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(true);
  });

  it("does not reopen the current guide and never moves a newer version backwards", () => {
    expect(
      shouldAutoStartModelGuide({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        seenVersion: MODEL_GUIDE_VERSION,
        threadsHydrated: true,
      }),
    ).toBe(false);
    expect(markModelGuideSeen({ seenVersion: 0 })).toEqual({
      seenVersion: MODEL_GUIDE_VERSION,
    });
    expect(markModelGuideSeen({ seenVersion: MODEL_GUIDE_VERSION + 1 })).toEqual({
      seenVersion: MODEL_GUIDE_VERSION + 1,
    });
  });
});

describe("settings tour state", () => {
  it("starts only after the basic tour is seen and Settings is open", () => {
    expect(
      shouldAutoStartSettingsTour({
        firstRunSeenVersion: 0,
        pathname: "/settings",
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoStartSettingsTour({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        pathname: "/",
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoStartSettingsTour({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        pathname: "/settings",
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(true);
  });

  it("leaves a link to a specific section alone", () => {
    // Remote, Manage usage and other links open /settings?section=…; the tour would replace that
    // section with its own first step.
    expect(
      shouldAutoStartSettingsTour({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        pathname: "/settings",
        section: "remote",
        seenVersion: 0,
        threadsHydrated: true,
      }),
    ).toBe(false);
  });

  it("does not reopen after it has been seen", () => {
    expect(
      shouldAutoStartSettingsTour({
        firstRunSeenVersion: FIRST_RUN_TOUR_VERSION,
        pathname: "/settings",
        seenVersion: SETTINGS_TOUR_VERSION,
        threadsHydrated: true,
      }),
    ).toBe(false);
  });

  it("marks settings completion without moving a newer version backwards", () => {
    expect(markSettingsTourSeen({ seenVersion: 0 })).toEqual({
      seenVersion: SETTINGS_TOUR_VERSION,
    });
    expect(markSettingsTourSeen({ seenVersion: SETTINGS_TOUR_VERSION + 1 })).toEqual({
      seenVersion: SETTINGS_TOUR_VERSION + 1,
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
