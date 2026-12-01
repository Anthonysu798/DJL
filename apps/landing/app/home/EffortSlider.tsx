"use client";

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

// The DJL model panel's effort slider (apps/web/src/components/ui/effort-slider.tsx), redrawn with
// CSS: Faster/Smarter ends, one tick per level with a taller tick under "Recommended", a white
// thumb that snaps to a stop, and a violet glow on the strongest stop (Claude's Ultracode).

export type EffortLevel = { id: string; label: string };

export function EffortSlider({
  levels,
  value,
  onChange,
  recommended,
  ultra,
  headerAction,
  strings,
}: {
  levels: readonly EffortLevel[];
  value: string;
  onChange: (id: string) => void;
  recommended: string;
  /** The level that gets the glow, when the model has one. */
  ultra?: string;
  headerAction?: ReactNode;
  strings: {
    effort: string;
    faster: string;
    smarter: string;
    recommended: string;
    help: string;
    note: string;
  };
}) {
  const last = Math.max(1, levels.length - 1);
  const index = Math.max(
    0,
    levels.findIndex((level) => level.id === value),
  );
  const recommendedIndex = Math.max(
    0,
    levels.findIndex((level) => level.id === recommended),
  );
  const [drag, setDrag] = useState<number | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const noteId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const shown = drag ?? index;
  const lit = ultra !== undefined && levels[shown]?.id === ultra;

  const indexAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return index;
    const ratio = (clientX - rect.left - THUMB / 2) / Math.max(1, rect.width - THUMB);
    return Math.round(Math.min(1, Math.max(0, ratio)) * last);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(indexAt(event.clientX));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag !== null) setDrag(indexAt(event.clientX));
  };
  const onPointerUp = () => {
    if (drag === null) return;
    onChange(levels[drag]!.id);
    setDrag(null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
    };
    let next: number | null = null;
    if (event.key in step) next = Math.min(last, Math.max(0, index + step[event.key]!));
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    onChange(levels[next]!.id);
  };

  return (
    <div className="es">
      <div className="es-head">
        <span className="es-muted">{strings.effort}</span>
        <span className="es-level" data-ultra={lit || undefined} key={levels[shown]?.id}>
          {levels[shown]?.label}
        </span>
        <span className="es-actions">
          {headerAction}
          <button
            type="button"
            className="es-icon"
            aria-label={strings.help}
            aria-expanded={noteOpen}
            aria-controls={noteId}
            onClick={() => setNoteOpen((open) => !open)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.3}
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6.4" />
              <path d="M6.3 6.2a1.8 1.8 0 0 1 3.5.5c0 1.2-1.8 1.5-1.8 2.6" />
              <circle cx="8" cy="11.4" r=".5" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </span>
      </div>
      <p id={noteId} className="es-note" hidden={!noteOpen}>
        {strings.note}
      </p>
      <div className="es-ends" aria-hidden="true">
        <span>{strings.faster}</span>
        <span>{strings.smarter}</span>
      </div>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={strings.effort}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={shown}
        aria-valuetext={levels[shown]?.label}
        className="es-track"
        data-dragging={drag !== null || undefined}
        data-ultra={lit || undefined}
        style={{ ["--es-pos" as string]: shown / last }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <span className="es-trail" aria-hidden="true" />
        {levels.map((level, i) => (
          <span
            key={level.id}
            className="es-tick"
            data-recommended={i === recommendedIndex || undefined}
            style={{ left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${i / last})` }}
          />
        ))}
        <span className="es-thumb" aria-hidden="true" />
      </div>
      <div className="es-caption" aria-hidden="true">
        <span
          style={{
            left: `clamp(34px, calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${recommendedIndex / last}), calc(100% - 34px))`,
          }}
        >
          {strings.recommended}
        </span>
      </div>
    </div>
  );
}

const THUMB = 16;
