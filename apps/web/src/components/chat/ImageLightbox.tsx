// FILE: ImageLightbox.tsx
// Purpose: The full-window image viewer opened from a chat image (attachments, generated
//          images). The image sits alone on a dimmed, blurred backdrop; its name, position and
//          close button live in a quiet bar along the top, and the arrows ride the middle edges.
// Layer: Web chat presentation component
// Exports: ImageLightbox
// Notes: Keyboard (Escape, arrows) stays with the owner, which already listens for it.

import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import { isElectron } from "~/env";
import {
  DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS,
  DESKTOP_TOP_BAR_WINDOW_CONTROLS_GUTTER_CLASS,
} from "~/hooks/useDesktopTopBarGutter";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "~/lib/icons";
import { cn, isMacPlatform, isWindowsPlatform } from "~/lib/utils";

import type { ExpandedImagePreview } from "./ExpandedImagePreview";

export interface ImageLightboxLabels {
  readonly dialog: string;
  readonly close: string;
  readonly previous: string;
  readonly next: string;
}

const ROUND_BUTTON =
  "inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white/90 " +
  "transition-colors duration-150 hover:bg-white/20 hover:text-white " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

export function ImageLightbox(props: {
  readonly preview: ExpandedImagePreview;
  readonly onClose: () => void;
  readonly onNavigate: (direction: -1 | 1) => void;
  readonly labels: ImageLightboxLabels;
}) {
  const { i18n } = useTranslation();
  const { preview, onClose, onNavigate, labels } = props;
  const item = preview.images[preview.index];
  if (!item) return null;
  const many = preview.images.length > 1;
  const numberFormat = new Intl.NumberFormat(i18n.language);
  // The viewer covers the whole window, title bar included: its bar keeps clear of the window's
  // own buttons (macOS traffic lights at the left, Windows caption buttons at the right).
  const platform = typeof navigator === "undefined" ? "" : navigator.platform;
  const windowControlsGutter = !isElectron
    ? null
    : isMacPlatform(platform)
      ? DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS
      : isWindowsPlatform(platform)
        ? DESKTOP_TOP_BAR_WINDOW_CONTROLS_GUTTER_CLASS
        : null;

  // On the body, above the app's own layers (tab strip, status bar), whatever opened it.
  const viewer = (
    <div
      className="fixed inset-0 z-[1000] flex flex-col bg-black/80 backdrop-blur-md [-webkit-app-region:no-drag] image-lightbox-enter"
      role="dialog"
      aria-modal="true"
      aria-label={labels.dialog}
    >
      {/* Full-window click target behind everything: a click outside the image closes it. */}
      <button
        type="button"
        tabIndex={-1}
        className="absolute inset-0 z-0 cursor-zoom-out"
        aria-label={labels.close}
        onClick={onClose}
      />

      <div
        className={cn(
          "relative z-10 flex h-14 shrink-0 items-center gap-3 px-4 pl-5",
          windowControlsGutter,
        )}
      >
        <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-white/90">
          {item.name}
          {many ? (
            <span className="ml-2 font-normal text-white/55 tabular-nums">
              {numberFormat.format(preview.index + 1)} /{" "}
              {numberFormat.format(preview.images.length)}
            </span>
          ) : null}
        </p>
        <button type="button" className={ROUND_BUTTON} onClick={onClose} aria-label={labels.close}>
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 items-center justify-center px-16 pb-10">
        <img
          key={item.src}
          src={item.src}
          alt={item.name}
          draggable={false}
          className="pointer-events-auto max-h-full max-w-full select-none rounded-xl object-contain shadow-[0_24px_80px_rgba(0,0,0,0.55)] image-lightbox-image-enter"
        />
      </div>

      {many ? (
        <>
          <button
            type="button"
            className={cn(ROUND_BUTTON, "absolute left-4 top-1/2 z-20 size-10 -translate-y-1/2")}
            aria-label={labels.previous}
            onClick={() => onNavigate(-1)}
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <button
            type="button"
            className={cn(ROUND_BUTTON, "absolute right-4 top-1/2 z-20 size-10 -translate-y-1/2")}
            aria-label={labels.next}
            onClick={() => onNavigate(1)}
          >
            <ChevronRightIcon className="size-5" />
          </button>
        </>
      ) : null}
    </div>
  );
  // Rendered without a document (server-side, in tests) it simply stays where it is.
  return typeof document === "undefined" ? viewer : createPortal(viewer, document.body);
}
