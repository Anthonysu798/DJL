// FILE: computerOverlay.ts
// Purpose: Owns the windows that show what an agent does in another app: one transparent,
//          click-through overlay per display the target window spans (DJL's cursor, the focus
//          ring and the window highlight), and the floating preview with Stop. Windows are made
//          on first use and hidden when idle. Nothing here takes focus, keys or the real pointer.
// Layer: Desktop main process

import type {
  AgentComputerEvent,
  AgentComputerSurfaceMessage,
  DesktopComputerOverlayPreferences,
} from "@djl/contracts";

import {
  displaysShowing,
  previewPlacement,
  type DisplayInfo,
  type Rect,
} from "./computerOverlayLayout";

export interface SurfaceWindow {
  send(message: AgentComputerSurfaceMessage): void;
  showInactive(): void;
  hide(): void;
  setBounds(bounds: Rect): void;
  isDestroyed(): boolean;
  destroy(): void;
}

type Thumbnail = { readonly dataUrl: string; readonly width: number; readonly height: number };

export const PREVIEW_SIZE = { width: 320, height: 300 };
/** The overlay fades for 2 s after a batch (in the page), then its windows hide. */
const OVERLAY_HIDE_MS = 2_600;
const PREVIEW_HIDE_MS = 4_000;
/** Thumbnails of the target window only, every 2 s at most, never on the action path. */
const THUMBNAIL_EVERY_MS = 2_000;
/** A batch that goes this long without news is treated as over (its end may have been lost). */
const SAFETY_MS = 150_000;

export class AgentComputerSurfaces {
  private readonly overlays = new Map<number, SurfaceWindow>();
  private preview: SurfaceWindow | undefined;
  /** Batches started and not yet ended, by id. */
  private readonly open = new Map<string, AgentComputerEvent>();
  /** The current batch's events, replayed to a window made partway through it. */
  private batch: AgentComputerEvent[] = [];
  private frame: Rect | null = null;
  private visible = false;
  private windowId: string | null = null;
  /** The batch ended (or was given up on): its late events change nothing. */
  private ended = true;
  private safetyTimer: ReturnType<typeof setTimeout> | undefined;
  private appIcon: string | null = null;
  private thumbnail: Thumbnail | null = null;
  private overlayTimer: ReturnType<typeof setTimeout> | undefined;
  private previewTimer: ReturnType<typeof setTimeout> | undefined;
  private thumbnailTimer: ReturnType<typeof setInterval> | undefined;
  private capturing = false;

  constructor(
    private readonly options: {
      readonly createWindow: (kind: "overlay" | "preview", bounds: Rect) => SurfaceWindow;
      readonly displays: () => readonly DisplayInfo[];
      readonly primary: () => DisplayInfo;
      readonly preferences: () => DesktopComputerOverlayPreferences;
      /** False in background test runs: windows render but never appear on screen. */
      readonly showWindows: boolean;
      /** DJL already has Screen Recording; checking never prompts. */
      readonly screenAccess: () => boolean;
      /** A small picture of the target window, taken by the engine. */
      readonly captureWindow?: (windowId: string) => Promise<Thumbnail | null>;
      readonly appIcon?: (app: { bundleId: string; pid?: number }) => Promise<string | null>;
    },
  ) {}

  handle(event: AgentComputerEvent): void {
    const preferences = this.options.preferences();
    if (event.type === "batch-start") {
      this.armSafety();
      this.open.set(event.batchId, event);
      // Another chat's read never takes the screen from an act that is still running.
      const shown = this.batch[0];
      const read = event.actions.every(
        (action) => action.kind === "observe" || action.kind === "screenshot",
      );
      if (
        read &&
        shown?.type === "batch-start" &&
        this.open.has(shown.batchId) &&
        shown.threadId !== event.threadId &&
        !shown.actions.every((action) => action.kind === "observe" || action.kind === "screenshot")
      )
        return;
      clearTimeout(this.overlayTimer);
      clearTimeout(this.previewTimer);
      const sameWindow = this.windowId !== null && this.windowId === (event.window.id ?? null);
      this.batch = [event];
      this.ended = false;
      this.frame = event.window.frame ?? (sameWindow ? this.frame : null);
      this.visible = sameWindow && this.visible;
      this.windowId = event.window.id ?? null;
      this.thumbnail = null;
      if (preferences.preview) this.showPreview(event);
      else this.hidePreview();
      this.broadcast({ kind: "event", event }, this.syncOverlays(preferences));
      return;
    }
    if (event.type === "batch-end") this.open.delete(event.batchId);
    if (this.ended || event.batchId !== this.batch[0]?.batchId) {
      // A batch kept off screen ended: put everything away once nothing is running.
      if (event.type === "batch-end" && this.ended) this.hideWhenIdle();
      return;
    }
    this.batch.push(event);
    this.armSafety();
    if (event.type === "window") {
      this.visible = event.visible;
      this.frame = event.frame ?? this.frame;
      if (event.frame) this.placePreview();
    }
    // An overlay made now already got the batch so far, this event included.
    const made = event.type === "window" ? this.syncOverlays(preferences) : new Set<number>();
    this.broadcast({ kind: "event", event }, made);
    if (event.type === "batch-end") {
      this.ended = true;
      this.stopThumbnails();
      this.hideWhenIdle();
    }
  }

  /** Once every open batch has ended, fade out and hide. */
  private hideWhenIdle(): void {
    if (this.open.size > 0) return;
    clearTimeout(this.safetyTimer);
    clearTimeout(this.overlayTimer);
    clearTimeout(this.previewTimer);
    this.overlayTimer = setTimeout(() => this.hideOverlays(), OVERLAY_HIDE_MS);
    this.previewTimer = setTimeout(() => this.hidePreview(), PREVIEW_HIDE_MS);
  }

  /** The feed reconnected: whatever was on show may never end, so put it all away now. */
  reset(): void {
    this.ended = true;
    this.batch = [];
    this.open.clear();
    clearTimeout(this.safetyTimer);
    clearTimeout(this.overlayTimer);
    clearTimeout(this.previewTimer);
    this.hideOverlays();
    this.hidePreview();
  }

  private armSafety(): void {
    clearTimeout(this.safetyTimer);
    this.safetyTimer = setTimeout(() => this.reset(), SAFETY_MS);
  }

  dispose(): void {
    clearTimeout(this.safetyTimer);
    clearTimeout(this.overlayTimer);
    clearTimeout(this.previewTimer);
    this.stopThumbnails();
    for (const window of [...this.overlays.values(), this.preview])
      if (window && !window.isDestroyed()) window.destroy();
    this.overlays.clear();
    this.preview = undefined;
  }

  private broadcast(message: AgentComputerSurfaceMessage, skip: ReadonlySet<number>): void {
    for (const [id, window] of this.overlays)
      if (!window.isDestroyed() && !skip.has(id)) window.send(message);
    if (this.preview && !this.preview.isDestroyed()) this.preview.send(message);
  }

  /** Shows an overlay on each display the visible window spans; returns the overlays it made. */
  private syncOverlays(preferences: DesktopComputerOverlayPreferences): Set<number> {
    const made = new Set<number>();
    const showing =
      preferences.cursor && this.visible && this.frame
        ? displaysShowing(this.frame, this.options.displays())
        : [];
    const wanted = new Set(showing.map((display) => display.id));
    for (const [id, window] of this.overlays) if (!wanted.has(id)) window.hide();
    for (const display of showing) {
      let window = this.overlays.get(display.id);
      if (!window || window.isDestroyed()) {
        window = this.options.createWindow("overlay", display.bounds);
        this.overlays.set(display.id, window);
        made.add(display.id);
        window.send({ kind: "display", bounds: display.bounds });
        for (const event of this.batch) window.send({ kind: "event", event });
      } else {
        window.setBounds(display.bounds);
        window.send({ kind: "display", bounds: display.bounds });
      }
      if (this.options.showWindows) window.showInactive();
    }
    return made;
  }

  private hideOverlays(): void {
    for (const window of this.overlays.values()) if (!window.isDestroyed()) window.hide();
  }

  private previewBounds(): Rect {
    return previewPlacement(
      this.frame,
      this.options.displays(),
      this.options.primary(),
      PREVIEW_SIZE,
    );
  }

  /** Keeps the preview off the window being used as the window's place becomes known. */
  private placePreview(): void {
    if (this.preview && !this.preview.isDestroyed()) this.preview.setBounds(this.previewBounds());
  }

  private showPreview(event: Extract<AgentComputerEvent, { type: "batch-start" }>): void {
    const bounds = this.previewBounds();
    if (!this.preview || this.preview.isDestroyed())
      this.preview = this.options.createWindow("preview", bounds);
    else this.preview.setBounds(bounds);
    if (this.options.showWindows) this.preview.showInactive();
    this.appIcon = null;
    this.sendPreview();
    void this.options
      .appIcon?.({
        bundleId: event.app.bundleId,
        ...(event.app.pid !== undefined ? { pid: event.app.pid } : {}),
      })
      .then((icon) => {
        if (this.batch[0] !== event) return;
        this.appIcon = icon;
        this.sendPreview();
      })
      .catch(() => undefined);
    this.startThumbnails();
  }

  private hidePreview(): void {
    this.stopThumbnails();
    if (this.preview && !this.preview.isDestroyed()) this.preview.hide();
  }

  private sendPreview(): void {
    this.preview?.send({
      kind: "preview",
      appIcon: this.appIcon,
      thumbnail: this.thumbnail,
      screenAccess: this.options.screenAccess(),
    });
  }

  private startThumbnails(): void {
    this.stopThumbnails();
    const capture = this.options.captureWindow;
    if (!capture || !this.options.screenAccess() || this.windowId === null) return;
    const windowId = this.windowId;
    const tick = () => {
      if (this.capturing) return;
      this.capturing = true;
      void capture(windowId)
        .then((thumbnail) => {
          if (!thumbnail || this.windowId !== windowId || this.ended) return;
          this.thumbnail = thumbnail;
          this.sendPreview();
        })
        .catch(() => undefined)
        .finally(() => {
          this.capturing = false;
        });
    };
    tick();
    this.thumbnailTimer = setInterval(tick, THUMBNAIL_EVERY_MS);
  }

  private stopThumbnails(): void {
    clearInterval(this.thumbnailTimer);
    this.thumbnailTimer = undefined;
  }
}
