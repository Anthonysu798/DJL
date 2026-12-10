// FILE: AgentComputerPreview.tsx
// Purpose: The floating preview of the app an agent is using: its icon and name, the step in
//          plain words with progress, a live thumbnail with DJL's cursor where the agent acts
//          (only when DJL already has Screen Recording), or an outline of the window otherwise,
//          and Stop. It accepts clicks without taking focus from the user's app.
// Layer: Desktop surface UI

import { useTranslation } from "~/i18n";
import { Button } from "~/components/ui/button";
import { ComputerUseIcon, StopFilledIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";

import {
  currentTarget,
  stepKey,
  thumbnailPoint,
  windowFrame,
  type AgentComputerView,
} from "./agentComputerActivity";
import { AGENT_COMPUTER_ACCENT } from "./AgentComputerOverlay";
import { AGENT_CURSOR_TIP, AgentCursorGlyph } from "./AgentCursorGlyph";

const PREVIEW_CURSOR = 18;
/** The room the preview window leaves for the window's picture. */
const THUMBNAIL_BOX = { width: 296, height: 168 };

function fitThumbnail(thumbnail: { readonly width: number; readonly height: number }) {
  const scale = Math.min(
    THUMBNAIL_BOX.width / Math.max(thumbnail.width, 1),
    THUMBNAIL_BOX.height / Math.max(thumbnail.height, 1),
  );
  return { width: thumbnail.width * scale, height: thumbnail.height * scale };
}
/** Where the thumbnail's cursor sits, in percent of the window, so it needs no measuring. */
function cursorPercent(view: AgentComputerView) {
  const frame = windowFrame(view);
  const target = currentTarget(view);
  if (!frame || !target) return null;
  return thumbnailPoint(target.point, frame, { width: 100, height: 100 });
}

export function AgentComputerPreview({
  view,
  appIcon,
  thumbnail,
  screenAccess,
  stopping = false,
  onStop,
  onTurnOnPreview,
}: {
  readonly view: AgentComputerView;
  readonly appIcon: string | null;
  readonly thumbnail: {
    readonly dataUrl: string;
    readonly width: number;
    readonly height: number;
  } | null;
  readonly screenAccess: boolean;
  readonly stopping?: boolean;
  readonly onStop: (threadId: string) => void;
  readonly onTurnOnPreview: () => void;
}) {
  const { t } = useTranslation();
  if (!view.app) return null;
  const step = stepKey(view);
  const total = view.actions.length;
  const current = Math.min(Math.max(view.current, 0) + 1, total);
  const status = view.active
    ? step
      ? t(`computer:agentSurface.steps.${step.key}`, step.values)
      : t("computer:agentSurface.starting")
    : view.ok === false
      ? t("computer:agentSurface.failed")
      : t("computer:agentSurface.done");
  const cursor = cursorPercent(view);
  const frame = windowFrame(view);
  const live = screenAccess && thumbnail !== null;
  // Six steps fit: slide them so the current one stays in view.
  const first = Math.max(0, Math.min(view.current - 2, total - 6));

  return (
    <section
      aria-label={t("computer:agentSurface.previewLabel")}
      className="flex h-full w-full flex-col gap-2.5 overflow-hidden rounded-[14px] border border-black/10 bg-[var(--color-background-elevated-primary,#fff)] p-3 text-foreground shadow-[0_10px_30px_rgb(0_0_0/0.22)] dark:border-white/10"
    >
      <header className="flex items-center gap-2">
        {appIcon ? (
          <img src={appIcon} alt="" className="size-6 shrink-0 rounded-[6px]" />
        ) : (
          <ComputerUseIcon aria-hidden="true" className="size-5 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] leading-tight font-semibold">{view.app.name}</p>
          <p
            className="truncate text-[12px] leading-tight text-muted-foreground"
            aria-live="polite"
          >
            {status}
          </p>
        </div>
        {view.active && view.threadId ? (
          <Button
            size="sm"
            variant="destructive"
            disabled={stopping}
            onClick={() => onStop(view.threadId!)}
          >
            <StopFilledIcon aria-hidden="true" className="size-3.5" />
            {stopping ? t("computer:agentSurface.stopping") : t("computer:agentSurface.stop")}
          </Button>
        ) : null}
      </header>
      {total > 1 ? (
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${(current / total) * 100}%`,
                background: AGENT_COMPUTER_ACCENT,
              }}
            />
          </div>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {t("computer:agentSurface.progress", { current, total })}
          </span>
        </div>
      ) : null}
      {live ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <div
            data-testid="agent-preview-thumbnail"
            className="relative shrink-0 overflow-hidden rounded-[8px] bg-black/5"
            style={fitThumbnail(thumbnail)}
          >
            <img src={thumbnail.dataUrl} alt="" className="block size-full" />
            {cursor ? <ThumbnailCursor box={fitThumbnail(thumbnail)} cursor={cursor} /> : null}
          </div>
        </div>
      ) : (
        <div
          data-testid="agent-preview-schematic"
          className="flex min-h-0 flex-1 flex-col gap-2 rounded-[8px] border border-dashed border-black/12 p-2.5 dark:border-white/12"
        >
          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <span className="size-2 rounded-full bg-black/15 dark:bg-white/20" />
            <span className="truncate">{view.window.title ?? view.app.name}</span>
          </div>
          <ol className="flex min-h-0 flex-col gap-1 overflow-hidden text-[12px]">
            {view.actions.slice(first, first + 6).map((action, offset) => {
              const index = first + offset;
              return (
                <li
                  // Steps are fixed for the batch, so their order is their identity.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={index}
                  className={cn(
                    "truncate",
                    index === view.current
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {index + 1}. {action.label ?? action.key ?? action.kind}
                </li>
              );
            })}
          </ol>
          {frame === null || !screenAccess ? (
            <div className="mt-auto flex flex-col gap-0.5">
              <p className="text-[11px] text-muted-foreground">
                {t("computer:agentSurface.previewNeedsAccess")}
              </p>
              <button
                type="button"
                className="self-start text-[12px] font-medium underline-offset-2 hover:underline"
                style={{ color: AGENT_COMPUTER_ACCENT }}
                onClick={onTurnOnPreview}
              >
                {t("computer:agentSurface.turnOnPreview")}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** The thumbnail's cursor, at the acted element's centre mapped onto the window's picture. */
function ThumbnailCursor({
  box,
  cursor,
}: {
  readonly box: { readonly width: number; readonly height: number };
  readonly cursor: { readonly x: number; readonly y: number };
}) {
  const x = (cursor.x / 100) * box.width;
  const y = (cursor.y / 100) * box.height;
  return (
    <div
      data-testid="agent-preview-cursor"
      data-x={x}
      data-y={y}
      className="absolute transition-[left,top] duration-300 ease-out"
      style={{
        left: x - (AGENT_CURSOR_TIP.x / 24) * PREVIEW_CURSOR,
        top: y - (AGENT_CURSOR_TIP.y / 24) * PREVIEW_CURSOR,
      }}
    >
      <AgentCursorGlyph size={PREVIEW_CURSOR} />
    </div>
  );
}
