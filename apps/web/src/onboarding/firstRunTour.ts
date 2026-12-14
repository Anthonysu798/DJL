// FILE: firstRunTour.ts
// Purpose: State and step list for the DJL guide: a welcome screen, then a short spotlight
//          tour of today's main surfaces. Replaces the 2026 first-run tour (local AI steps,
//          model guide, settings tour); the new storage key shows the new guide once to everyone.
// Layer: Onboarding logic (pure)

import { Schema } from "effect";

export const FIRST_RUN_TOUR_VERSION = 2;
export const FIRST_RUN_TOUR_STORAGE_KEY = "djl:guide:v2";
export const FIRST_RUN_TOUR_REPLAY_EVENT = "djl:first-run-tour:replay";

export const FirstRunTourStorageSchema = Schema.Struct({
  seenVersion: Schema.Number,
});

export type FirstRunTourStorage = typeof FirstRunTourStorageSchema.Type;

export const INITIAL_FIRST_RUN_TOUR_STORAGE: FirstRunTourStorage = {
  seenVersion: 0,
};

export const FIRST_RUN_TUTORIAL_REPLAY_TARGET = "tutorial-replay";
export const MODEL_PICKER_TARGET = "model-picker";

/**
 * The tour, in order. A step whose element is not on screen (for example the usage bar in a
 * browser) is skipped automatically.
 */
export const FIRST_RUN_TOUR_TARGETS = [
  "composer",
  MODEL_PICKER_TARGET,
  "work-mode",
  "sidebar-nav",
  "usage",
  FIRST_RUN_TUTORIAL_REPLAY_TARGET,
] as const;

export type FirstRunTourTarget = (typeof FIRST_RUN_TOUR_TARGETS)[number];

export function shouldAutoStartFirstRunTour(input: {
  readonly threadsHydrated: boolean;
  readonly seenVersion: number;
  /** The DJL Cloud welcome dialog is open or about to open; the guide waits for it to close. */
  readonly welcomePending: boolean;
}): boolean {
  return (
    input.threadsHydrated && !input.welcomePending && input.seenVersion < FIRST_RUN_TOUR_VERSION
  );
}

export const CLOUD_WELCOME_DISMISSED_STORAGE_KEY = "djl.account.welcome.dismissed";

/**
 * Whether the DJL Cloud welcome dialog opens on launch. DjlAccountEntry opens it on "show"; the
 * guide waits while it is anything but "none". A failed status check never shows it.
 */
export function resolveCloudWelcome(input: {
  readonly electron: boolean;
  readonly dismissed: boolean;
  readonly status: {
    readonly data:
      | { readonly signedIn: boolean; readonly problem?: string | undefined }
      | undefined;
    readonly isError: boolean;
  };
}): "pending" | "show" | "none" {
  if (!input.electron || input.dismissed) return "none";
  const data = input.status.data;
  if (!data) return input.status.isError ? "none" : "pending";
  return data.signedIn && data.problem !== "session_expired" ? "none" : "show";
}

export function markFirstRunTourSeen(storage: FirstRunTourStorage): FirstRunTourStorage {
  return {
    seenVersion: Math.max(storage.seenVersion, FIRST_RUN_TOUR_VERSION),
  };
}

export function requestFirstRunTourReplay(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(FIRST_RUN_TOUR_REPLAY_EVENT));
}
