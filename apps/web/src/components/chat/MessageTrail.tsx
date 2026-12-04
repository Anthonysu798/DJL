// FILE: MessageTrail.tsx
// Purpose: Left-gutter message rail with macOS-Dock-style magnification. The tick
//   nearest the pointer grows longest (Gaussian falloff on its neighbours) and a
//   side tooltip shows that one focused message. Built on DJL's existing scroll
//   engine: `activeStore` carries the current + visible viewport highlights and
//   `onSelect` jumps (shadcn's scrollToMessage). The hot path writes tick width /
//   opacity straight to the DOM inside one coalesced rAF — no React state per move
//   — so it stays smooth and never re-renders the heavy timeline.
// Layer: Chat transcript shell (presentation)
// Depends on: pure magnification math in messageTrail.logic.ts (unit-tested).

import { type MessageId } from "@djl/contracts";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { cn } from "~/lib/utils";
import { DISCLOSURE_CONTENT_MOTION_CLASS } from "~/lib/disclosureMotion";
import { APP_TOOLTIP_SURFACE_CLASS_NAME } from "./composerPickerStyles";
import {
  clampNumber,
  clampTooltipTop,
  computeFocusedIndex,
  computeGaussianWeights,
  computeRestStyles,
  computeTickStyles,
  computeSigma,
  computeTrailGeometry,
  type ActiveTrailStore,
  type MessageTrailItem,
  type TrailGeometry,
} from "./messageTrail.logic";

interface MessageTrailProps {
  items: readonly MessageTrailItem[];
  /** Stable holder for current + visible highlights; only this component re-renders on change. */
  activeStore: ActiveTrailStore;
  onSelect: (messageId: MessageId) => void;
}

// Rail only renders once the centered transcript column (max 46rem) leaves a left
// gutter wide enough for the rail to sit clear of message text. Measured off the
// pane so a docked side panel / the sidebar is accounted for.
const MIN_PANE_WIDTH_PX = 864;
// Fixed rail box. Ticks grow rightward inside it (left-aligned, like the Dock).
const RAIL_WIDTH_PX = 56;
// Cap the scrollable tick viewport a bit below the full pane height so the rail
// reads as a centered band with breathing room; long histories scroll inside it
// (with top/bottom scroll-fade) instead of compressing to a tall solid block.
const RAIL_MAX_HEIGHT_RATIO = 0.8;
// Inset the ticks off the window edge so the rail isn't glued to the far left.
const TICK_LEFT_PAD_PX = 14;
const TICK_HEIGHT_PX = 2;
// Short at rest, long when magnified — a wide base→max gap is what reads as a
// real Dock magnification (left 14 + max 30 = 44px, clears the 56px rail).
const TICK_BASE_W = 6;
const TICK_MAX_W = 30;
// Vertical centre-to-centre gap — kept tight so the ticks read as one close
// stack at rest. The magnified width is independent of this gap (ticks grow
// sideways, not into each other), so tight spacing keeps full magnification.
const TICK_SPACING_PX = 10;
// Resting ticks stay faint; the reading-anchor tick is darker. Opacity is a fixed
// per-state colour — it never follows the cursor as a gradient.
const TICK_REST_OPACITY = 0.2;
const TICK_VISIBLE_OPACITY = 0.52;
const TICK_ANCHOR_OPACITY = 0.9;
// Only the single tick directly under the pointer/keyboard focus goes full black —
// its neighbours just grow in size, they don't darken (no opacity falloff).
const TICK_FOCUS_OPACITY = 1;
const TOOLTIP_ESTIMATED_H_PX = 56;
const TOOLTIP_OFFSET_X_PX = 8;

export function MessageTrail({ items, activeStore, onSelect }: MessageTrailProps) {
  const { t } = useTranslation("chat");
  const rootRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipMessageRef = useRef<HTMLDivElement | null>(null);
  const tooltipResponseRef = useRef<HTMLDivElement | null>(null);
  const tickRefs = useRef(new Map<number, HTMLButtonElement>());
  const [firstTick, setFirstTick] = useState(0);
  const [viewportTicks, setViewportTicks] = useState(0);
  const tooltipId = useId();

  const [hasGutter, setHasGutter] = useState(false);
  const [rovingIndex, setRovingIndex] = useState(0);

  // Reading-position highlights — fed by the timeline via a stable store so only
  // this rail re-renders when they change.
  const trailSnapshot = useSyncExternalStore(
    activeStore.subscribe,
    activeStore.get,
    activeStore.get,
  );
  const anchorIndex = useMemo(
    () => items.findIndex((item) => item.id === trailSnapshot.currentId),
    [items, trailSnapshot.currentId],
  );
  const visibleIndexes = useMemo(() => {
    if (trailSnapshot.visibleIds.length === 0) {
      return [];
    }
    const visibleIds = new Set(trailSnapshot.visibleIds);
    const indexes: number[] = [];
    items.forEach((item, index) => {
      if (visibleIds.has(item.id)) {
        indexes.push(index);
      }
    });
    return indexes;
  }, [items, trailSnapshot.visibleIds]);
  const visibleIndexSet = useMemo(() => new Set(visibleIndexes), [visibleIndexes]);

  const visible = hasGutter && items.length > 1;

  // Tick layout depends only on the message count (fixed spacing, natural content
  // height) — never on the measured viewport — so the capped/scrolling viewport
  // can't feed its height back into the layout (no ResizeObserver loop).
  const geometry = useMemo(
    () => computeTrailGeometry({ count: items.length, spacingPx: TICK_SPACING_PX }),
    [items.length],
  );

  // --- Hot-path refs (read inside rAF; never trigger renders) ---------------
  const rafIdRef = useRef<number | null>(null);
  // Raw viewport-relative pointer Y at the last move; content Y is derived per
  // frame by adding the live scrollTop, so magnification follows rail scrolling.
  const latestPointerClientYRef = useRef<number | null>(null);
  const focusOverrideIndexRef = useRef<number | null>(null);
  const geometryRef = useRef<TrailGeometry | null>(geometry);
  geometryRef.current = geometry;
  const viewportTopRef = useRef(0);
  const tooltipIndexRef = useRef(-1);
  const reducedMotionRef = useRef(false);
  // Mirror render values into refs so the rAF/handlers stay stable and current.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const anchorIndexRef = useRef(anchorIndex);
  anchorIndexRef.current = anchorIndex;
  const visibleIndexesRef = useRef(visibleIndexes);
  visibleIndexesRef.current = visibleIndexes;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const hideTooltip = useCallback(() => {
    tooltipIndexRef.current = -1;
    const tip = tooltipRef.current;
    if (tip) {
      tip.style.visibility = "hidden";
    }
  }, []);

  const showTooltip = useCallback((index: number, geometry: TrailGeometry) => {
    const tip = tooltipRef.current;
    const item = itemsRef.current[index];
    if (!tip || !item) {
      return;
    }
    if (tooltipIndexRef.current !== index) {
      tooltipIndexRef.current = index;
      const messageEl = tooltipMessageRef.current;
      const responseEl = tooltipResponseRef.current;
      if (messageEl) {
        messageEl.textContent = item.preview;
      }
      if (responseEl) {
        responseEl.textContent = item.responsePreview;
        // Collapse the gray reply line entirely when the turn has no reply yet.
        responseEl.style.display = item.responsePreview ? "" : "none";
      }
    }
    // Ticks live in scrolling content space; the tooltip is a non-scrolling sibling,
    // so map the tick's centre into the viewport (minus scrollTop) and offset by where
    // the centred viewport sits inside the full-height rail (viewport.offsetTop).
    const viewport = viewportRef.current;
    const viewportHeight = viewport?.clientHeight ?? 0;
    const tooltipHeight = tip.offsetHeight || TOOLTIP_ESTIMATED_H_PX;
    const centerY = geometry.centerYs[index] ?? viewportHeight / 2;
    const visibleY = centerY - (viewport?.scrollTop ?? 0);
    const offsetTop = viewport?.offsetTop ?? 0;
    tip.style.top = `${offsetTop + clampTooltipTop(visibleY, tooltipHeight, viewportHeight)}px`;
    tip.style.visibility = "visible";
  }, []);

  const paintTicks = useCallback((pointerY: number | null, focusedIndex: number) => {
    const geometry = geometryRef.current;
    const ticks = [...tickRefs.current.entries()];
    const anchor = ticks.findIndex(([index]) => index === anchorIndexRef.current);
    const styles =
      pointerY !== null && geometry?.spacing && !reducedMotionRef.current
        ? computeTickStyles(
            computeGaussianWeights(
              ticks.map(([i]) => geometry.centerYs[i]!),
              pointerY,
              computeSigma(geometry.spacing),
            ),
            anchor,
            TICK_BASE_W,
            TICK_MAX_W,
            TICK_REST_OPACITY,
            TICK_ANCHOR_OPACITY,
          )
        : computeRestStyles(
            ticks.length,
            anchor,
            TICK_BASE_W,
            TICK_REST_OPACITY,
            TICK_ANCHOR_OPACITY,
          );
    for (const [slot, [index, element]] of ticks.entries()) {
      const style = styles[slot]!;
      if (index === focusedIndex) {
        style.opacity = TICK_FOCUS_OPACITY;
        if (reducedMotionRef.current || !geometry?.spacing) style.width = TICK_MAX_W;
      } else if (visibleIndexesRef.current.includes(index)) {
        style.opacity = Math.max(style.opacity, TICK_VISIBLE_OPACITY);
      }
      element.style.width = `${style.width}px`;
      element.style.opacity = String(style.opacity);
    }
  }, []);

  const applyRest = useCallback(() => {
    paintTicks(null, -1);
    hideTooltip();
  }, [paintTicks, hideTooltip]);

  // --- The magnification frame (single coalesced rAF) ------------------------
  const renderFrame = useCallback(() => {
    rafIdRef.current = null;
    const geometry = geometryRef.current;
    if (!geometry || !visibleRef.current) {
      return;
    }
    const count = itemsRef.current.length;
    if (count === 0) {
      return;
    }
    // Pointer wins over keyboard focus when both are present. The stored pointer Y
    // is viewport-relative; add the live scrollTop to land in tick content space.
    let activeY: number | null = null;
    const rawPointerY = latestPointerClientYRef.current;
    if (rawPointerY !== null) {
      activeY = rawPointerY + (viewportRef.current?.scrollTop ?? 0);
    } else if (focusOverrideIndexRef.current !== null) {
      activeY = geometry.centerYs[focusOverrideIndexRef.current] ?? null;
    }
    if (activeY === null) {
      applyRest();
      return;
    }
    const focusedIndex = computeFocusedIndex(activeY, geometry);
    paintTicks(activeY, focusedIndex);
    showTooltip(focusedIndex, geometry);
  }, [applyRest, paintTicks, showTooltip]);

  const scheduleFrame = useCallback(() => {
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
    }
  }, [renderFrame]);

  const cancelFrame = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  // --- Gutter visibility: rail only shows when the pane is wide enough --------
  // Width-only ResizeObserver; the tick layout is count-driven (see `geometry`),
  // so observing size never feeds back into the layout.
  useEffect(() => {
    const root = rootRef.current;
    const pane = root?.parentElement;
    if (!pane || typeof ResizeObserver === "undefined") {
      return;
    }
    let pendingRaf: number | null = null;
    const measure = () => {
      pendingRaf = null;
      setHasGutter(pane.clientWidth >= MIN_PANE_WIDTH_PX);
      setViewportTicks(Math.ceil((pane.clientHeight * RAIL_MAX_HEIGHT_RATIO) / TICK_SPACING_PX));
    };
    const schedule = () => {
      if (pendingRaf === null) {
        pendingRaf = requestAnimationFrame(measure);
      }
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(pane);
    return () => {
      if (pendingRaf !== null) {
        cancelAnimationFrame(pendingRaf);
      }
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (visible) scheduleFrame();
  }, [anchorIndex, firstTick, geometry, scheduleFrame, viewportTicks, visible, visibleIndexes]);

  // Read the motion preference once (continuous width morphing is motion).
  useEffect(() => {
    reducedMotionRef.current =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;
  }, []);

  // Going inert (narrow pane / N<=1): stop the loop and clear transient state.
  useEffect(() => {
    if (!visible) {
      cancelFrame();
      latestPointerClientYRef.current = null;
      focusOverrideIndexRef.current = null;
      hideTooltip();
    }
  }, [visible, cancelFrame, hideTooltip]);

  // Unmount: MessageTrail outlives thread switches (the timeline is keyed), so a
  // stray in-flight frame must be cancelled.
  useEffect(() => cancelFrame, [cancelFrame]);

  // --- Pointer handlers (mouse / pen only; touch must not hijack scroll) -----
  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch" || !visibleRef.current) {
        return;
      }
      latestPointerClientYRef.current = event.clientY - viewportTopRef.current;
      scheduleFrame();
    },
    [scheduleFrame],
  );

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch" || !visibleRef.current) {
        return;
      }
      const rect = viewportRef.current?.getBoundingClientRect();
      if (rect) {
        viewportTopRef.current = rect.top;
      }
      latestPointerClientYRef.current = event.clientY - viewportTopRef.current;
      scheduleFrame();
    },
    [scheduleFrame],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") {
        return;
      }
      latestPointerClientYRef.current = null;
      cancelFrame();
      // A keyboard-focused tick keeps its magnification; otherwise go to rest.
      if (focusOverrideIndexRef.current !== null) {
        scheduleFrame();
      } else {
        applyRest();
      }
    },
    [applyRest, cancelFrame, scheduleFrame],
  );

  // Rail scrolling under a stationary pointer changes which tick is focused, so
  // keep the magnification + tooltip in sync while the pointer/keyboard is engaged.
  const handleScroll = useCallback(() => {
    setFirstTick(Math.floor((viewportRef.current?.scrollTop ?? 0) / TICK_SPACING_PX));
    if (latestPointerClientYRef.current !== null || focusOverrideIndexRef.current !== null) {
      scheduleFrame();
    }
  }, [scheduleFrame]);

  // Big hit-area: clicking anywhere on the rail jumps to the nearest tick.
  const handleClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const geometryValue = geometryRef.current;
    const viewport = viewportRef.current;
    if (!geometryValue || !viewport) {
      return;
    }
    const contentY = event.clientY - viewport.getBoundingClientRect().top + viewport.scrollTop;
    const index = computeFocusedIndex(contentY, geometryValue);
    const item = itemsRef.current[index];
    if (item) {
      onSelectRef.current(item.id);
    }
  }, []);

  // --- Keyboard: one tab stop (roving), arrows move, Enter jumps -------------
  const focusTick = useCallback((index: number) => {
    if (tickRefs.current.has(index)) setRovingIndex(index);
    else flushSync(() => setRovingIndex(index));
    tickRefs.current.get(index)?.focus();
  }, []);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const count = itemsRef.current.length;
      if (count === 0) {
        return;
      }
      const current = clampNumber(rovingIndex, 0, count - 1);
      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          focusTick(Math.min(count - 1, current + 1));
          break;
        case "ArrowUp":
          event.preventDefault();
          focusTick(Math.max(0, current - 1));
          break;
        case "Home":
          event.preventDefault();
          focusTick(0);
          break;
        case "End":
          event.preventDefault();
          focusTick(count - 1);
          break;
        case "Enter":
        case " ": {
          event.preventDefault();
          const item = itemsRef.current[current];
          if (item) {
            onSelectRef.current(item.id);
          }
          break;
        }
        case "Escape":
          tickRefs.current.get(current)?.blur();
          break;
        default:
          break;
      }
    },
    [focusTick, rovingIndex],
  );

  const handleTickFocus = useCallback(
    (index: number) => {
      focusOverrideIndexRef.current = index;
      const geometry = geometryRef.current;
      if (geometry) {
        showTooltip(index, geometry); // synchronous for screen readers
      }
      scheduleFrame();
    },
    [scheduleFrame, showTooltip],
  );

  const handleRailBlur = useCallback(
    (event: ReactFocusEvent<HTMLElement>) => {
      const root = rootRef.current;
      if (root && event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) {
        return; // focus moved between ticks — still inside the rail
      }
      focusOverrideIndexRef.current = null;
      if (latestPointerClientYRef.current === null) {
        applyRest();
      }
    },
    [applyRest],
  );

  const tabStop = clampNumber(rovingIndex, 0, Math.max(0, items.length - 1));

  // Absolute positions retain the full scroll range. Keep the roving tab stop
  // mounted so keyboard Home/End and screen reader focus survive windowing.
  const start = Math.max(0, Math.min(firstTick, items.length - viewportTicks) - 8);
  const end = Math.min(items.length, start + viewportTicks + 16);
  const indices = visible ? Array.from({ length: end - start }, (_, i) => start + i) : [];
  if (visible && (tabStop < start || tabStop >= end)) indices.push(tabStop);

  return (
    <nav
      ref={rootRef}
      aria-label={t("transcript.messageNavigation")}
      aria-hidden={!visible}
      onKeyDown={handleKeyDown}
      onBlur={handleRailBlur}
      className={cn(
        "absolute inset-y-0 left-0 z-20 hidden flex-col justify-center sm:flex",
        DISCLOSURE_CONTENT_MOTION_CLASS,
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      style={{ width: RAIL_WIDTH_PX }}
    >
      {/* Capped, centered, scrollable viewport. `scroll-fade-y` masks the top/bottom
          edges only while there is overflow to scroll (auto-off when it all fits). */}
      <div
        ref={viewportRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onScroll={handleScroll}
        onClick={handleClick}
        className={cn(
          "scroll-fade-y relative w-full overflow-y-auto overscroll-contain [contain:layout] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          visible ? "pointer-events-auto" : "pointer-events-none",
        )}
        style={{ maxHeight: `${RAIL_MAX_HEIGHT_RATIO * 100}%` }}
      >
        <div ref={trackRef} className="relative w-full" style={{ height: geometry?.contentHeight }}>
          {indices.map((index) => {
            const item = items[index]!;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  if (el) tickRefs.current.set(index, el);
                  else tickRefs.current.delete(index);
                }}
                type="button"
                tabIndex={visible && index === tabStop ? 0 : -1}
                aria-label={t("transcript.messagePreview", {
                  number: item.ordinal,
                  preview: item.preview.slice(0, 60),
                })}
                aria-describedby={tooltipId}
                aria-current={index === anchorIndex ? "location" : undefined}
                onFocus={() => handleTickFocus(index)}
                className="absolute rounded-full transition-[width,opacity] duration-[90ms] ease-out outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border)] motion-reduce:transition-none"
                style={{
                  left: TICK_LEFT_PAD_PX,
                  height: TICK_HEIGHT_PX,
                  width: TICK_BASE_W,
                  opacity:
                    index === anchorIndex
                      ? TICK_ANCHOR_OPACITY
                      : visibleIndexSet.has(index)
                        ? TICK_VISIBLE_OPACITY
                        : TICK_REST_OPACITY,
                  backgroundColor: "var(--color-text-foreground)",
                  top: (geometry?.centerYs[index] ?? 0) - TICK_HEIGHT_PX / 2,
                }}
              />
            );
          })}
        </div>
      </div>
      <div
        ref={tooltipRef}
        role="tooltip"
        id={tooltipId}
        className={cn(
          APP_TOOLTIP_SURFACE_CLASS_NAME,
          "pointer-events-none invisible absolute z-30 w-64 -translate-y-1/2 rounded-xl p-2",
        )}
        style={{ left: RAIL_WIDTH_PX + TOOLTIP_OFFSET_X_PX, top: 0 }}
      >
        {/* The sent message: dark, max two lines (matches the projects/threads card title). */}
        <div
          ref={tooltipMessageRef}
          className="line-clamp-2 text-xs leading-snug font-medium text-foreground"
        />
        {/* The turn's first reply: muted gray, max three lines. */}
        <div
          ref={tooltipResponseRef}
          className="mt-1 line-clamp-3 text-xs leading-snug text-muted-foreground"
        />
      </div>
    </nav>
  );
}
