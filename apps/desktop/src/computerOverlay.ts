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
  displayHolding,
  displaysShowing,
  previewBounds,
  windowIdNumber,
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
/** Thumbnails come at most twice a second, never on the action path. */
const THUMBNAIL_EVERY_MS = 500;

export class AgentComputerSurfaces {
  private readonly overlays = new Map<number, SurfaceWindow>();
  private preview: SurfaceWindow | undefined;
  /** The current batch's events, replayed to a window made partway through it. */
  private batch: AgentComputerEvent[] = [];
  private frame: Rect | null = null;
  private visible = false;
  private windowNumber: number | null = null;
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
      readonly captureWindow?: (windowNumber: number) => Promise<Thumbnail | null>;
      readonly appIcon?: (app: { bundleId: string; pid?: number }) => Promise<string | null>;
    },
  ) {}

  handle(event: AgentComputerEvent): void {
    const preferences = this.options.preferences();
    if (event.type === "batch-start") {
      clearTimeout(this.overlayTimer);
      clearTimeout(this.previewTimer);
      const sameWindow =
        this.windowNumber !== null && this.windowNumber === windowIdNumber(event.window.id);
      this.batch = [event];
      this.frame = event.window.frame ?? (sameWindow ? this.frame : null);
      this.visible = sameWindow && this.visible;
      this.windowNumber = windowIdNumber(event.window.id);
      this.thumbnail = null;
      if (preferences.preview) this.showPreview(event);
      else this.hidePreview();
      this.broadcast({ kind: "event", event }, this.syncOverlays(preferences));
      return;
    }
    if (event.batchId !== this.batch[0]?.batchId) return;
    this.batch.push(event);
    if (event.type === "window") {
      this.visible = event.visible;
      this.frame = event.frame ?? this.frame;
    }
    // An overlay made now already got the batch so far, this event included.
    const made = event.type === "window" ? this.syncOverlays(preferences) : new Set<number>();
    this.broadcast({ kind: "event", event }, made);
    if (event.type === "batch-end") {
      this.stopThumbnails();
      this.overlayTimer = setTimeout(() => this.hideOverlays(), OVERLAY_HIDE_MS);
      this.previewTimer = setTimeout(() => this.hidePreview(), PREVIEW_HIDE_MS);
    }
  }

  dispose(): void {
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

  private showPreview(event: Extract<AgentComputerEvent, { type: "batch-start" }>): void {
    const displays = this.options.displays();
    const bounds = previewBounds(
      displayHolding(this.frame, displays, this.options.primary()),
      PREVIEW_SIZE,
    );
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
    if (!capture || !this.options.screenAccess() || this.windowNumber === null) return;
    const windowNumber = this.windowNumber;
    const tick = () => {
      if (this.capturing) return;
      this.capturing = true;
      void capture(windowNumber)
        .then((thumbnail) => {
          if (!thumbnail || this.windowNumber !== windowNumber) return;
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
