// FILE: FirstRunTour.tsx
// Purpose: The DJL guide. A welcome screen (live agent field beside what DJL does), then a
//          six-step spotlight tour of today's surfaces: composer, model picker, Work or Code,
//          the sidebar sections, the usage bar and the account menu. Opens once for everyone
//          on this version, waits for the DJL Cloud welcome, and replays from the account menu
//          or Settings.
// Layer: Onboarding UI
// Exports: FirstRunTour

import { useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Schema } from "effect";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { isElectron } from "~/env";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { CentralIcon } from "~/lib/central-icons";
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from "~/lib/icons";
import { ensureNativeApi } from "~/nativeApi";
import {
  CLOUD_WELCOME_DISMISSED_STORAGE_KEY,
  FIRST_RUN_TOUR_REPLAY_EVENT,
  FIRST_RUN_TOUR_STORAGE_KEY,
  FIRST_RUN_TOUR_TARGETS,
  FIRST_RUN_TOUR_VERSION,
  FirstRunTourStorageSchema,
  INITIAL_FIRST_RUN_TOUR_STORAGE,
  markFirstRunTourSeen,
  resolveCloudWelcome,
  shouldAutoStartFirstRunTour,
} from "~/onboarding/firstRunTour";
import { useStore } from "~/store";
import { DjlLogo } from "../DjlLogo";
import { CLOUD_ACCOUNT_QUERY_KEY } from "../settings/DjlCloudAccountCard";
import { Button } from "../ui/button";
import { Dialog, DialogDescription, DialogPopup, DialogTitle } from "../ui/dialog";
import { Popover, PopoverDescription, PopoverPopup, PopoverTitle } from "../ui/popover";
import { useSidebar } from "../ui/sidebar";
import { AgentField } from "./AgentField";

const AUTO_START_DELAY_MS = 700;
const TARGET_DISCOVERY_TIMEOUT_MS = 1_500;
const SPOTLIGHT_PADDING_PX = 6;
// Keeps the ring and its halo fully inside the window and the sidebar.
const SPOTLIGHT_EDGE_GAP_PX = 3;
const SPOTLIGHT_MIN_RADIUS_PX = 10;
const SPOTLIGHT_TRANSITION_CLASS_NAME =
  "transition-[top,left,width,height,border-radius] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none";

const WELCOME_FEATURES = [
  { key: "models", icon: "brain" },
  { key: "agents", icon: "agent-network" },
  { key: "files", icon: "file-edit" },
] as const;

type Phase = "welcome" | "tour";

interface SpotlightRect {
  readonly bottom: number;
  readonly left: number;
  readonly radius: number;
  readonly right: number;
  readonly top: number;
}

function targetSelector(target: string): string {
  return `[data-onboarding-target="${target}"]`;
}

function findVisibleTarget(target: string): HTMLElement | null {
  return (
    Array.from(document.querySelectorAll<HTMLElement>(targetSelector(target))).find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }) ?? null
  );
}

// A target can name a smaller visible card inside it (the composer form is full width, its card
// is not), so the highlight hugs what the person actually sees.
function spotlightFrame(target: HTMLElement): HTMLElement {
  return target.querySelector<HTMLElement>("[data-onboarding-frame]") ?? target;
}

// Even padding left and right, and a corner radius that follows the target's own shape. Where
// the target meets the window edge the ring tucks inside it so it stays fully visible.
function measureSpotlight(frame: HTMLElement): SpotlightRect {
  const rect = frame.getBoundingClientRect();
  const fit = (distanceToEdge: number, cap: number) =>
    Math.max(-SPOTLIGHT_EDGE_GAP_PX, Math.min(cap, distanceToEdge - SPOTLIGHT_EDGE_GAP_PX));
  const padX = fit(Math.min(rect.left, window.innerWidth - rect.right), SPOTLIGHT_PADDING_PX);
  const padTop = fit(rect.top, SPOTLIGHT_PADDING_PX);
  const padBottom = fit(window.innerHeight - rect.bottom, SPOTLIGHT_PADDING_PX);
  const ownRadius = Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0;
  const radius = Math.max(
    SPOTLIGHT_MIN_RADIUS_PX,
    Math.min(ownRadius, rect.height / 2) + Math.max(0, Math.min(padX, padTop, padBottom)),
  );
  return {
    top: rect.top - padTop,
    left: rect.left - padX,
    right: rect.right + padX,
    bottom: rect.bottom + padBottom,
    radius,
  };
}

function focusComposer() {
  const composer = findVisibleTarget("composer");
  composer?.querySelector<HTMLElement>('[contenteditable="true"], textarea')?.focus();
}

export function FirstRunTour() {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const threadsHydrated = useStore((state) => state.threadsHydrated);
  const { isMobile, setOpen, setOpenMobile } = useSidebar();
  const [storage, setStorage] = useLocalStorage(
    FIRST_RUN_TOUR_STORAGE_KEY,
    INITIAL_FIRST_RUN_TOUR_STORAGE,
    FirstRunTourStorageSchema,
  );
  // The guide waits for the DJL Cloud welcome dialog, so the two never stack.
  const [welcomeDismissed] = useLocalStorage(
    CLOUD_WELCOME_DISMISSED_STORAGE_KEY,
    false,
    Schema.Boolean,
  );
  const cloudStatus = useQuery({
    queryKey: CLOUD_ACCOUNT_QUERY_KEY,
    queryFn: () => ensureNativeApi().cloud.getStatus(),
    staleTime: 15_000,
    enabled: isElectron && !welcomeDismissed && storage.seenVersion < FIRST_RUN_TOUR_VERSION,
  });
  const welcomePending =
    resolveCloudWelcome({
      electron: isElectron,
      dismissed: welcomeDismissed,
      status: cloudStatus,
    }) !== "none";

  const [phase, setPhase] = useState<Phase | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const autoStartScheduledRef = useRef(false);

  const stepTarget = FIRST_RUN_TOUR_TARGETS[stepIndex] ?? null;
  const isLastStep = stepIndex === FIRST_RUN_TOUR_TARGETS.length - 1;
  const total = FIRST_RUN_TOUR_TARGETS.length;

  const finish = useCallback(
    (options?: { focusComposer?: boolean }) => {
      setStorage((current) => markFirstRunTourSeen(current));
      setPhase(null);
      setTargetElement(null);
      setSpotlightRect(null);
      if (options?.focusComposer) window.setTimeout(focusComposer, 0);
    },
    [setStorage],
  );

  const openWelcome = useCallback(() => {
    autoStartScheduledRef.current = true;
    setStepIndex(0);
    setTargetElement(null);
    setSpotlightRect(null);
    setPhase("welcome");
  }, []);

  const startTour = useCallback(() => {
    setStepIndex(0);
    setTargetElement(null);
    setSpotlightRect(null);
    setOpen(true);
    if (isMobile) setOpenMobile(true);
    // The composer and the Work or Code switch live on the home screen.
    if (pathname !== "/") {
      void navigate({ to: "/" }).then(() => setPhase("tour"));
      return;
    }
    setPhase("tour");
  }, [isMobile, navigate, pathname, setOpen, setOpenMobile]);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0) return;
      if (index >= total) {
        finish({ focusComposer: true });
        return;
      }
      setTargetElement(null);
      setStepIndex(index);
    },
    [finish, total],
  );

  useEffect(() => {
    window.addEventListener(FIRST_RUN_TOUR_REPLAY_EVENT, openWelcome);
    return () => window.removeEventListener(FIRST_RUN_TOUR_REPLAY_EVENT, openWelcome);
  }, [openWelcome]);

  useEffect(() => {
    if (
      phase !== null ||
      autoStartScheduledRef.current ||
      !shouldAutoStartFirstRunTour({
        threadsHydrated,
        seenVersion: storage.seenVersion,
        welcomePending,
      })
    ) {
      return;
    }
    autoStartScheduledRef.current = true;
    let started = false;
    const timeout = window.setTimeout(() => {
      started = true;
      openWelcome();
    }, AUTO_START_DELAY_MS);
    return () => {
      window.clearTimeout(timeout);
      if (!started) autoStartScheduledRef.current = false;
    };
  }, [openWelcome, phase, storage.seenVersion, threadsHydrated, welcomePending]);

  // Find this step's element; a step whose element never shows up is skipped.
  useLayoutEffect(() => {
    if (phase !== "tour" || !stepTarget) return;
    let found = false;
    let observer: MutationObserver | null = null;
    const findTarget = () => {
      if (found) return;
      const next = findVisibleTarget(stepTarget);
      if (!next) return;
      found = true;
      observer?.disconnect();
      setTargetElement(next);
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    findTarget();
    if (!found) {
      observer = new MutationObserver(findTarget);
      observer.observe(document.body, { childList: true, subtree: true });
    }
    const timeout = window.setTimeout(() => {
      if (!found) goTo(stepIndex + 1);
    }, TARGET_DISCOVERY_TIMEOUT_MS);
    return () => {
      observer?.disconnect();
      window.clearTimeout(timeout);
    };
  }, [goTo, phase, stepIndex, stepTarget]);

  useLayoutEffect(() => {
    if (!targetElement) {
      setSpotlightRect(null);
      return;
    }
    const frame = spotlightFrame(targetElement);
    const update = () => setSpotlightRect(measureSpotlight(frame));
    update();
    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(frame);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [targetElement]);

  useEffect(() => {
    if (phase !== "tour") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(stepIndex + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(stepIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finish, goTo, phase, stepIndex]);

  if (phase === "welcome") {
    return (
      <Dialog open onOpenChange={(open) => !open && finish()}>
        <DialogPopup
          showCloseButton={false}
          bottomStickOnMobile={false}
          aria-label={t("onboarding.ariaLabel")}
          className="max-w-[56rem] overflow-hidden rounded-[22px] p-0 sm:grid sm:grid-cols-[1.05fr_1fr]"
        >
          <div className="relative min-h-44 overflow-hidden sm:min-h-[30rem]">
            <AgentField />
            {/* Keeps the caption readable over the smoke. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[var(--color-background)] to-transparent opacity-80"
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6">
              <span className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
                <DjlLogo className="size-6" />
                DJL
              </span>
              <p className="hidden max-w-[17rem] text-[13px] leading-5 text-[var(--color-text-foreground-secondary)] sm:block">
                {t("onboarding.welcome.caption")}
              </p>
            </div>
          </div>

          <div className="flex flex-col p-7 sm:p-9">
            <DialogTitle className="text-[28px] font-semibold leading-tight tracking-[-0.035em]">
              {t("onboarding.welcome.title")}
            </DialogTitle>
            <DialogDescription className="mt-2 text-[15px] leading-6 text-muted-foreground">
              {t("onboarding.welcome.subtitle")}
            </DialogDescription>

            <ul className="mt-7 space-y-4">
              {WELCOME_FEATURES.map((feature) => (
                <li key={feature.key} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklab,var(--codex-base-accent)_12%,transparent)] text-[var(--codex-base-accent)]">
                    <CentralIcon name={feature.icon} className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium leading-5">
                      {t(`onboarding.welcome.features.${feature.key}.title`)}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">
                      {t(`onboarding.welcome.features.${feature.key}.body`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-auto flex items-center gap-2 pt-8">
              <Button size="lg" className="gap-1.5" onClick={startTour} autoFocus>
                {t("onboarding.welcome.start")}
                <ArrowRightIcon className="size-4" />
              </Button>
              <Button size="lg" variant="ghost" onClick={() => finish()}>
                {t("onboarding.welcome.skip")}
              </Button>
            </div>
          </div>
        </DialogPopup>
      </Dialog>
    );
  }

  if (phase !== "tour" || !stepTarget || !targetElement || !spotlightRect) return null;

  const { top, left, right, bottom, radius } = spotlightRect;
  // z-[46] sits above the status bar (45) and below popovers (50).
  // Clear panels keep clicks off the rest of the app; the ring's own shadow does the dimming,
  // so the cut-out has the same rounded corners as the ring.
  const blockerClassName = `fixed z-[46] ${SPOTLIGHT_TRANSITION_CLASS_NAME}`;
  const cardSide =
    isMobile || stepTarget === "usage"
      ? "top"
      : stepTarget === "sidebar-nav" || stepTarget === "tutorial-replay"
        ? "right"
        : "bottom";

  return (
    <>
      <div aria-hidden className={`${blockerClassName} inset-x-0 top-0`} style={{ height: top }} />
      <div
        aria-hidden
        className={`${blockerClassName} inset-x-0 bottom-0`}
        style={{ top: bottom }}
      />
      <div
        aria-hidden
        className={`${blockerClassName} left-0`}
        style={{ top, width: left, height: bottom - top }}
      />
      <div
        aria-hidden
        className={`${blockerClassName} right-0`}
        style={{ top, left: right, height: bottom - top }}
      />
      <div
        aria-hidden
        data-onboarding-spotlight=""
        className={`pointer-events-none fixed z-[46] [--tour-dim:rgb(17_17_20/0.34)] dark:[--tour-dim:rgb(0_0_0/0.62)] shadow-[0_0_0_1.5px_var(--codex-base-accent),0_0_0_5px_color-mix(in_oklab,var(--codex-base-accent)_16%,transparent),0_0_0_100vmax_var(--tour-dim)] ${SPOTLIGHT_TRANSITION_CLASS_NAME}`}
        style={{ top, left, width: right - left, height: bottom - top, borderRadius: radius }}
      />

      <Popover open modal onOpenChange={(open) => !open && finish()}>
        <PopoverPopup
          anchor={spotlightFrame(targetElement)}
          side={cardSide}
          align="center"
          sideOffset={18}
          className="w-[min(21rem,calc(100vw-2rem))] rounded-[18px] border border-border bg-popover shadow-[0_12px_32px_-8px_rgb(0_0_0/0.22)] motion-reduce:transition-none"
        >
          <div aria-label={t("onboarding.ariaLabel")} className="px-1 pt-0.5">
            <div className="flex items-center gap-3">
              <div
                aria-hidden
                className="h-1 flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--codex-base-accent)_14%,transparent)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--codex-base-accent)] transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${((stepIndex + 1) / total) * 100}%` }}
                />
              </div>
              <span className="text-[12px] font-medium tabular-nums text-muted-foreground">
                {t("onboarding.progress", { current: stepIndex + 1, total })}
              </span>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={t("onboarding.close")}
                className="-mr-1.5 text-muted-foreground"
                onClick={() => finish()}
              >
                <XIcon className="size-3.5" />
              </Button>
            </div>
            <PopoverTitle className="mt-3 text-[16px] font-semibold leading-6 tracking-[-0.01em]">
              {t(`onboarding.steps.${stepTarget}.title`)}
            </PopoverTitle>
            <PopoverDescription className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
              {t(`onboarding.steps.${stepTarget}.description`)}
            </PopoverDescription>
            {/* Same footer on every step: Back (or the keys hint on the first step) and Next. */}
            <div className="mt-5 flex h-8 items-center justify-between gap-3">
              {stepIndex > 0 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="-ml-2 gap-1.5 text-muted-foreground"
                  onClick={() => goTo(stepIndex - 1)}
                >
                  <ArrowLeftIcon className="size-3.5" />
                  {t("onboarding.back")}
                </Button>
              ) : (
                <span className="hidden text-[12px] text-muted-foreground sm:block">
                  {t("onboarding.keysHint")}
                </span>
              )}
              <Button
                size="sm"
                className="ml-auto gap-1.5"
                autoFocus
                onClick={() => goTo(stepIndex + 1)}
              >
                {t(isLastStep ? "onboarding.finish" : "onboarding.next")}
                {isLastStep ? null : <ArrowRightIcon className="size-3.5" />}
              </Button>
            </div>
          </div>
        </PopoverPopup>
      </Popover>
    </>
  );
}
