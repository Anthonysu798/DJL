import type { LegendListRef } from "@legendapp/list/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { watchTranscriptWidth } from "./transcriptResizeAnchor";
import type { MessagesTimelineRow } from "./MessagesTimeline.logic";

// Retain a bounded reading area after the visible rows have painted. A long
// transcript still virtualizes distant rows. Keys survive a history prepend.
const MAX_RESIDENT_ROWS = 72;
const OFFSCREEN_TEXT_BUDGET = 32 * 1024;

export function useTranscriptReadingWindow(
  listRef: RefObject<LegendListRef | null>,
  firstKey: string | undefined,
  lastKey: string | undefined,
) {
  const reading = useRef(false);
  const [band, setBand] = useState({ keys: [] as string[], revision: 0 });
  useEffect(() => {
    const list = listRef.current;
    const node = list?.getScrollableNode();
    if (!list || !(node instanceof HTMLElement)) return;
    let timer: number;
    const retain = () => {
      const view = listRef.current?.getState();
      if (!view || view.start < 0 || view.end < view.start) return;
      const rows: readonly MessagesTimelineRow[] = view.data;
      const next: string[] = [];
      // A large code block already on screen should survive a short reversal,
      // even if it alone exceeds the budget for speculative offscreen rows.
      for (let i = view.start; i <= Math.min(view.end, rows.length - 1); i++)
        next.push(rows[i]!.id);
      let budget = OFFSCREEN_TEXT_BUDGET;
      for (
        let distance = 1;
        next.length < MAX_RESIDENT_ROWS && distance <= MAX_RESIDENT_ROWS;
        distance++
      ) {
        for (const index of [view.start - distance, view.end + distance]) {
          const row = rows[index];
          if (!row || next.length >= MAX_RESIDENT_ROWS) continue;
          const size = row.kind === "message" ? row.message.text.length : 0;
          if (size > budget) continue;
          budget -= size;
          next.push(row.id);
        }
      }
      reading.current = true;
      next.sort();
      setBand((previous) =>
        previous.keys.length === next.length &&
        previous.keys.every((id, index) => id === next[index])
          ? previous
          : { keys: next, revision: previous.revision + 1 },
      );
    };
    // Scroll events can continue during momentum. Only move the retained band
    // once input has settled, including after a resize or history insertion.
    const schedule = () => {
      window.clearTimeout(timer);
      // A quick sidebar pass should only mount the visible tail. Warm ahead
      // sooner when the pointer reaches the transcript or the reader scrolls.
      timer = window.setTimeout(retain, reading.current ? 120 : 500);
    };
    const intent = () => {
      reading.current = true;
      schedule();
    };
    node.addEventListener("pointerenter", intent, { passive: true });
    node.addEventListener("wheel", intent, { passive: true, once: true });
    node.addEventListener("scroll", schedule, { passive: true });
    const stopAnchoring = watchTranscriptWidth(node, schedule);
    schedule();
    return () => {
      window.clearTimeout(timer);
      node.removeEventListener("pointerenter", intent);
      node.removeEventListener("wheel", intent);
      node.removeEventListener("scroll", schedule);
      stopAnchoring();
    };
  }, [listRef, firstKey, lastKey]);
  return band;
}
