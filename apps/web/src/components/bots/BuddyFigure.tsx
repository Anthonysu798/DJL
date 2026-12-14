// FILE: BuddyFigure.tsx
// Purpose: Draws a DJL Buddy. BuddyFigure is the still drawing for lists and pickers; LiveBuddy is
//          the Buddy Lab engine's <djl-buddy>, which follows the pointer and reacts to taps, for
//          the one large buddy on a screen (it shows the still drawing until the engine loads).
// Layer: UI component

import type { BotBuddyId } from "@djl/contracts";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import type { BotPresence } from "~/bots/botPresence";
import { buddySvgMarkup } from "~/bots/buddies";
import { BUDDY_MOTION } from "~/bots/buddyMotion";
import { cn } from "~/lib/utils";

// The kit's idle motion numbers for one buddy, as the variables `.buddy-idle` reads.
function idleMotionStyle(buddy: BotBuddyId): CSSProperties {
  const [x, dy, y, bob, explore, delay] = BUDDY_MOTION[buddy];
  return {
    "--buddy-x": `${x}px`,
    "--buddy-dy": `${dy}px`,
    "--buddy-y": `${y}px`,
    "--buddy-bob": `${bob}s`,
    "--buddy-explore": `${explore}s`,
    "--buddy-delay": `-${delay}s`,
  } as CSSProperties;
}

// States the buddy acts out with its whole body (index.css `[data-buddy-state]`); idle and done
// keep its own idle motion.
const ACTED_STATES: ReadonlySet<BotPresence> = new Set([
  "thinking",
  "working",
  "waiting",
  "blocked",
]);

export function BuddyFigure(props: {
  readonly buddy: BotBuddyId;
  readonly color: string;
  readonly className?: string | undefined;
  /** Plays the kit's gentle idle motion (CSS only; still when motion is reduced). */
  readonly animated?: boolean | undefined;
  /**
   * What the buddy is doing. A busy or stuck buddy acts it out (ponders, works, waves for
   * attention, slumps) even where it would otherwise stand still; a finished one hops once.
   */
  readonly state?: BotPresence | undefined;
}) {
  const markup = useMemo(
    () => buddySvgMarkup(props.buddy, props.color),
    [props.buddy, props.color],
  );
  const state = props.state;
  const moving = props.animated || (state !== undefined && ACTED_STATES.has(state));
  return (
    <span
      aria-hidden
      data-buddy-state={state && state !== "idle" ? state : undefined}
      className={cn("block", moving && "buddy-idle", props.className)}
      style={moving ? idleMotionStyle(props.buddy) : undefined}
      // Bundled kit drawing; only a validated hex color is substituted into it.
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

function playReaction(element: HTMLElement | null, reaction: BuddyReaction | undefined): void {
  (element as (HTMLElement & { react?: (name?: string) => void }) | null)?.react?.(reaction);
}

function engineReady(): boolean {
  return typeof customElements !== "undefined" && customElements.get("djl-buddy") !== undefined;
}

/** A reaction the Buddy Lab engine knows, e.g. "Hop" or "Hearts". */
export type BuddyReaction =
  | "Bounce"
  | "Wiggle"
  | "Spin"
  | "Hop"
  | "Pop"
  | "Tilt"
  | "Peek"
  | "Hearts"
  | "Dizzy"
  | "Stars"
  | "Giggle"
  | "Wink"
  | "Surprise"
  | "Double take";

/**
 * How the live buddy plays each state: the engine personality it idles with (its tempo and
 * habits) and the reaction it gives the moment it enters the state. Idle keeps its own.
 */
const LIVE_STATE: Partial<
  Record<BotPresence, { readonly personality: string; readonly enter: BuddyReaction }>
> = {
  thinking: { personality: "Dreamy", enter: "Tilt" },
  working: { personality: "Bouncy", enter: "Hop" },
  waiting: { personality: "Curious", enter: "Double take" },
  blocked: { personality: "Shy", enter: "Dizzy" },
  done: { personality: "Cheeky", enter: "Stars" },
};

/** A buddy waiting on the person looks up again this often, so it is noticed. */
const WAITING_NUDGE_MS = 9000;

export function LiveBuddy(props: {
  readonly buddy: BotBuddyId;
  readonly color: string;
  readonly className?: string | undefined;
  /**
   * Plays `reaction` each time `reactionKey` changes (not on first show), so a buddy can answer
   * what the person just did: a new look, its name, being created.
   */
  readonly reaction?: BuddyReaction | undefined;
  readonly reactionKey?: string | number | undefined;
  /** What the buddy is doing; it changes mood with it and reacts as it enters a new state. */
  readonly state?: BotPresence | undefined;
}) {
  const [ready, setReady] = useState(engineReady);
  const elementRef = useRef<HTMLElement | null>(null);
  const firstKey = useRef(props.reactionKey);
  const shownState = useRef(props.state);
  const liveState = props.state ? LIVE_STATE[props.state] : undefined;
  useEffect(() => {
    if (ready) return;
    let live = true;
    void import("~/vendor/djl-buddies.js")
      .then(() => {
        if (live) setReady(engineReady());
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready]);
  useEffect(() => {
    if (!ready || props.reactionKey === undefined || props.reactionKey === firstKey.current) return;
    firstKey.current = undefined;
    playReaction(elementRef.current, props.reaction);
  }, [ready, props.reaction, props.reactionKey]);
  // A new state: the engine rebuilds with the state's personality (attribute below), then the
  // buddy reacts once. The first state on screen plays no reaction.
  useEffect(() => {
    if (!ready || props.state === shownState.current) return;
    shownState.current = props.state;
    const enter = props.state ? LIVE_STATE[props.state]?.enter : undefined;
    if (!enter) return;
    const frame = requestAnimationFrame(() => playReaction(elementRef.current, enter));
    return () => cancelAnimationFrame(frame);
  }, [ready, props.state]);
  useEffect(() => {
    if (!ready || props.state !== "waiting") return;
    const timer = window.setInterval(
      () => playReaction(elementRef.current, "Peek"),
      WAITING_NUDGE_MS,
    );
    return () => window.clearInterval(timer);
  }, [ready, props.state]);

  if (!ready || !/^#[0-9A-Fa-f]{6}$/u.test(props.color)) {
    return (
      <BuddyFigure
        buddy={props.buddy}
        color={props.color}
        className={props.className}
        state={props.state}
      />
    );
  }
  return (
    <span className={cn("block", props.className)}>
      <djl-buddy
        ref={elementRef}
        name={props.buddy}
        color={props.color}
        {...(liveState ? { personality: liveState.personality } : {})}
        style={{ display: "block", width: "100%" }}
      />
    </span>
  );
}
