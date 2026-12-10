// FILE: AgentComputerOverlay.tsx
// Purpose: What DJL draws over the app an agent is using, on one display: a tinted border and a
//          "DJL · Computer use · <App>" badge on the window, an accessibility-style focus ring on
//          the element being acted on, and DJL's own cursor gliding to it like a hand would. It
//          is drawn only while the window is on screen, and fades out after the batch.
// Layer: Desktop surface UI (the overlay window is transparent and ignores the mouse)

import type { AgentComputerRect } from "@djl/contracts";
import { useEffect, useRef, useState } from "react";

import { useTranslation } from "~/i18n";
import { ComputerUseIcon } from "~/lib/icons";

import {
  currentTarget,
  toLocal,
  windowFrame,
  type AgentComputerView,
} from "./agentComputerActivity";
import { AGENT_CURSOR_TIP, AgentCursorGlyph } from "./AgentCursorGlyph";
import { glideDurationMs, glidePath, paceGlide, type Point } from "./cursorMotion";

/** DJL's computer-use accent: clear on light and dark windows alike. */
export const AGENT_COMPUTER_ACCENT = "#7c5cff";
const CURSOR_SIZE = 26;
const TIP = {
  x: (AGENT_CURSOR_TIP.x / 24) * CURSOR_SIZE,
  y: (AGENT_CURSOR_TIP.y / 24) * CURSOR_SIZE,
};

/** The cursor's global position, gliding to each new target; jumps when motion is reduced. */
function useGlidingCursor(target: Point | null, origin: Point | null, reducedMotion: boolean) {
  const [point, setPoint] = useState<Point | null>(null);
  const pointRef = useRef<Point | null>(null);
  const lastGlideAt = useRef(Number.NEGATIVE_INFINITY);
  // Only the first glide starts from the origin.
  const originRef = useRef(origin);
  originRef.current = origin;
  const targetX = target?.x;
  const targetY = target?.y;
  useEffect(() => {
    if (targetX === undefined || targetY === undefined) return;
    const to = { x: targetX, y: targetY };
    const from = pointRef.current ?? originRef.current ?? to;
    const set = (next: Point) => {
      pointRef.current = next;
      setPoint(next);
    };
    if (reducedMotion) {
      set(to);
      return;
    }
    const path = glidePath(from, to);
    const started = performance.now();
    const duration = paceGlide(
      glideDurationMs(Math.hypot(to.x - from.x, to.y - from.y)),
      started - lastGlideAt.current,
    );
    lastGlideAt.current = started;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      set(path(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [targetX, targetY, reducedMotion]);
  return point;
}

export function AgentComputerOverlay({
  view,
  display,
  reducedMotion = false,
  idleMs = 2_000,
}: {
  readonly view: AgentComputerView;
  /** This overlay window's display, in global points. */
  readonly display: AgentComputerRect;
  readonly reducedMotion?: boolean;
  /** How long everything stays after the batch, before it fades. */
  readonly idleMs?: number;
}) {
  const { t } = useTranslation();
  const frame = windowFrame(view);
  const target = currentTarget(view);
  const origin = frame ? { x: frame.x + frame.width / 2, y: frame.y + frame.height / 3 } : null;
  const cursor = useGlidingCursor(target?.point ?? null, origin, reducedMotion);
  const [faded, setFaded] = useState(false);
  useEffect(() => {
    setFaded(false);
    if (view.active || view.endedAt === null) return;
    const timer = setTimeout(() => setFaded(true), idleMs);
    return () => clearTimeout(timer);
  }, [view.active, view.endedAt, view.batchId, idleMs]);

  if (!view.visible || !frame || !view.app) return null;
  const local = (rect: AgentComputerRect) => {
    const at = toLocal(rect, display);
    return {
      position: "absolute" as const,
      boxSizing: "border-box" as const,
      left: at.x,
      top: at.y,
      width: rect.width,
      height: rect.height,
    };
  };
  const action = view.actions[view.current];
  const acting = view.active && target !== null && view.phase !== "done";
  const typing =
    acting && (action?.kind === "type" || action?.kind === "set_value") && view.phase !== "failed";
  const cursorAt = cursor ? toLocal(cursor, display) : null;

  return (
    <div
      data-testid="agent-computer-overlay"
      data-faded={faded ? "true" : "false"}
      data-display={`${display.x},${display.y}`}
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{
        position: "fixed",
        inset: 0,
        opacity: faded ? 0 : 1,
        transition: reducedMotion ? "none" : "opacity 450ms ease",
      }}
    >
      <div
        data-testid="agent-window-highlight"
        className="absolute rounded-[12px]"
        style={{
          ...local(frame),
          border: `3px solid ${AGENT_COMPUTER_ACCENT}`,
          boxShadow: `0 0 0 1px rgb(255 255 255 / 0.55), 0 0 26px 2px rgb(124 92 255 / 0.35)`,
        }}
      >
        <div
          className="absolute top-0 left-3 flex -translate-y-1/2 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] leading-none font-semibold whitespace-nowrap text-white shadow-[0_2px_8px_rgb(0_0_0/0.3)]"
          style={{ background: AGENT_COMPUTER_ACCENT }}
        >
          <ComputerUseIcon aria-hidden="true" className="size-3 text-white" />
          {t("computer:agentSurface.badge", { app: view.app.name })}
        </div>
      </div>
      {acting && target ? (
        <div
          data-testid="agent-focus-ring"
          className="absolute"
          style={{
            ...local({
              x: target.rect.x - 4,
              y: target.rect.y - 4,
              width: target.rect.width + 8,
              height: target.rect.height + 8,
            }),
            borderRadius: Math.min(10, (target.rect.height + 8) / 2),
            border: `3px solid ${AGENT_COMPUTER_ACCENT}`,
            boxShadow: `inset 0 0 0 1px rgb(255 255 255 / 0.85), 0 0 0 4px rgb(124 92 255 / 0.25)`,
            transition: reducedMotion ? "none" : "all 180ms ease-out",
          }}
        />
      ) : null}
      {typing && target ? (
        <div
          data-testid="agent-typing"
          role="status"
          aria-label={t("computer:agentSurface.typingIndicator")}
          className="absolute flex items-center gap-[3px] rounded-full px-2 py-1.5 shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
          style={{
            ...toLocalPoint(
              { x: target.rect.x + target.rect.width + 6, y: target.rect.y - 6 },
              display,
            ),
            background: AGENT_COMPUTER_ACCENT,
          }}
        >
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="size-[5px] rounded-full bg-white"
              style={
                reducedMotion
                  ? undefined
                  : { animation: `djl-agent-typing 900ms ${dot * 150}ms ease-in-out infinite` }
              }
            />
          ))}
        </div>
      ) : null}
      {cursorAt ? (
        <div
          data-testid="agent-cursor"
          data-x={Math.round(cursor!.x)}
          data-y={Math.round(cursor!.y)}
          className="absolute"
          style={{ position: "absolute", left: cursorAt.x - TIP.x, top: cursorAt.y - TIP.y }}
        >
          <AgentCursorGlyph size={CURSOR_SIZE} />
        </div>
      ) : null}
      {cursorAt && view.clicks > 0 && view.phase === "dispatch" ? (
        <span
          key={view.clicks}
          data-testid="agent-click-pulse"
          className="absolute size-9 rounded-full"
          style={{
            position: "absolute",
            boxSizing: "border-box",
            left: cursorAt.x - 18,
            top: cursorAt.y - 18,
            border: `2px solid ${AGENT_COMPUTER_ACCENT}`,
            animation: reducedMotion ? undefined : "djl-agent-pulse 420ms ease-out forwards",
          }}
        />
      ) : null}
      <style>{`@keyframes djl-agent-pulse{from{transform:scale(.4);opacity:.9}to{transform:scale(1.3);opacity:0}}@keyframes djl-agent-typing{0%,80%,100%{opacity:.35;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}`}</style>
    </div>
  );
}

function toLocalPoint(point: Point, display: AgentComputerRect) {
  const at = toLocal(point, display);
  return { position: "absolute" as const, left: at.x, top: at.y };
}
