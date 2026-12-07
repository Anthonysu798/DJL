import type { AgentComputerEvent, AgentComputerSurfaceMessage } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AgentComputerSurfaces, type SurfaceWindow } from "./computerOverlay";
import type { Rect } from "./computerOverlayLayout";

const LEFT = {
  id: 1,
  bounds: { x: -1920, y: 0, width: 1920, height: 1080 },
  workArea: { x: -1920, y: 25, width: 1920, height: 1055 },
};
const MAIN = {
  id: 2,
  bounds: { x: 0, y: 0, width: 1512, height: 982 },
  workArea: { x: 0, y: 38, width: 1512, height: 944 },
};
const FRAME = { x: -400, y: 100, width: 800, height: 600 };

const start: AgentComputerEvent = {
  type: "batch-start",
  batchId: "b1",
  threadId: "t1" as never,
  app: { name: "Calculator", bundleId: "com.apple.calculator", pid: 42 },
  window: { id: "w-71903", title: "Calculator", frame: FRAME },
  actions: [{ kind: "click", label: "5", target: { x: -380, y: 300, width: 40, height: 40 } }],
};
const shown = (visible: boolean): AgentComputerEvent => ({
  type: "window",
  batchId: "b1",
  visible,
  frame: FRAME,
});
const end: AgentComputerEvent = { type: "batch-end", batchId: "b1", ok: true };
const covers = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

interface FakeWindow extends SurfaceWindow {
  readonly kind: "overlay" | "preview";
  bounds: Rect;
  visible: boolean;
  readonly messages: AgentComputerSurfaceMessage[];
}

function setup(
  options: {
    preferences?: { cursor: boolean; preview: boolean };
    showWindows?: boolean;
    screenAccess?: boolean;
  } = {},
) {
  const windows: FakeWindow[] = [];
  const captures: string[] = [];
  const surfaces = new AgentComputerSurfaces({
    createWindow: (kind, bounds) => {
      const window: FakeWindow = {
        kind,
        bounds,
        visible: false,
        messages: [],
        send: (message) => window.messages.push(message),
        showInactive: () => {
          window.visible = true;
        },
        hide: () => {
          window.visible = false;
        },
        setBounds: (next) => {
          window.bounds = next;
        },
        isDestroyed: () => false,
        destroy: () => undefined,
      };
      windows.push(window);
      return window;
    },
    displays: () => [LEFT, MAIN],
    primary: () => MAIN,
    preferences: () => options.preferences ?? { cursor: true, preview: true },
    showWindows: options.showWindows ?? true,
    screenAccess: () => options.screenAccess ?? false,
    captureWindow: async (windowId) => {
      captures.push(windowId);
      return { dataUrl: "data:image/jpeg;base64,AA==", width: 400, height: 300 };
    },
    appIcon: async () => "data:image/png;base64,AA==",
  });
  const overlays = () => windows.filter((window) => window.kind === "overlay");
  const preview = () => windows.find((window) => window.kind === "preview");
  return { surfaces, windows, overlays, preview, captures };
}

describe("computer-use overlay and preview windows", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows the preview bottom-right of the display holding the window, then hides it when idle", async () => {
    const { surfaces, preview } = setup();
    surfaces.handle(start);
    expect(preview()?.visible).toBe(true);
    // The window is mostly on the left display.
    expect(preview()?.bounds).toMatchObject({ x: -1920 + 1920 - 320 - 16 });
    await vi.advanceTimersByTimeAsync(0);
    expect(preview()?.messages).toContainEqual({ kind: "event", event: start });
    expect(preview()?.messages).toContainEqual(
      expect.objectContaining({ kind: "preview", appIcon: "data:image/png;base64,AA==" }),
    );
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(preview()?.visible).toBe(false);
  });

  it("draws on each display the visible window spans, and nowhere when it is not on screen", () => {
    const { surfaces, overlays } = setup();
    surfaces.handle(start);
    expect(overlays()).toHaveLength(0);
    surfaces.handle(shown(true));
    expect(overlays().map((window) => window.bounds)).toEqual([LEFT.bounds, MAIN.bounds]);
    expect(overlays().every((window) => window.visible)).toBe(true);
    // A late overlay gets its display and the batch so far.
    expect(overlays()[0]!.messages.slice(0, 3)).toEqual([
      { kind: "display", bounds: LEFT.bounds },
      { kind: "event", event: start },
      { kind: "event", event: shown(true) },
    ]);
    surfaces.handle(shown(false));
    expect(overlays().some((window) => window.visible)).toBe(false);
  });

  it("hides the overlay a moment after the batch, once it has faded", async () => {
    const { surfaces, overlays } = setup();
    surfaces.handle(start);
    surfaces.handle(shown(true));
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(overlays()[0]!.visible).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(overlays()[0]!.visible).toBe(false);
  });

  it("respects the user's switches", () => {
    const { surfaces, windows } = setup({ preferences: { cursor: false, preview: false } });
    surfaces.handle(start);
    surfaces.handle(shown(true));
    expect(windows).toEqual([]);
  });

  it("never puts a window on screen in a background test run, but still renders into it", () => {
    const { surfaces, windows } = setup({ showWindows: false });
    surfaces.handle(start);
    surfaces.handle(shown(true));
    expect(windows.length).toBeGreaterThan(1);
    expect(windows.some((window) => window.visible)).toBe(false);
    expect(windows.every((window) => window.messages.length > 0)).toBe(true);
  });

  it("captures thumbnails of the target window only, with Screen Recording already on, every 2 s at most", async () => {
    const without = setup();
    without.surfaces.handle(start);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(without.captures).toEqual([]);

    const { surfaces, captures, preview } = setup({ screenAccess: true });
    surfaces.handle(start);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(captures.every((id) => id === "w-71903")).toBe(true);
    expect(captures.length).toBeGreaterThan(1);
    expect(captures.length).toBeLessThanOrEqual(3);
    expect(preview()?.messages).toContainEqual(
      expect.objectContaining({
        kind: "preview",
        screenAccess: true,
        thumbnail: expect.anything(),
      }),
    );
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(3_000);
    const after = captures.length;
    await vi.advanceTimersByTimeAsync(3_000);
    expect(captures.length).toBe(after);
  });

  it("hides everything when a batch never ends, so nothing sticks on screen", async () => {
    const { surfaces, overlays, preview, captures } = setup({ screenAccess: true });
    surfaces.handle(start);
    surfaces.handle(shown(true));
    await vi.advanceTimersByTimeAsync(200_000);
    expect(preview()?.visible).toBe(false);
    expect(overlays().some((window) => window.visible)).toBe(false);
    const after = captures.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(captures.length).toBe(after);
  });

  it("starts clean after the feed reconnects", async () => {
    const { surfaces, overlays, preview } = setup();
    surfaces.handle(start);
    surfaces.handle(shown(true));
    surfaces.reset();
    expect(preview()?.visible).toBe(false);
    expect(overlays().some((window) => window.visible)).toBe(false);
    // Late events of the lost batch change nothing.
    surfaces.handle(shown(true));
    expect(overlays().some((window) => window.visible)).toBe(false);
  });

  it("ignores where the window is once the batch has ended", async () => {
    const { surfaces, overlays } = setup();
    surfaces.handle(start);
    surfaces.handle(shown(true));
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(overlays().some((window) => window.visible)).toBe(false);
    surfaces.handle(shown(true));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(overlays().some((window) => window.visible)).toBe(false);
  });

  it("keeps the preview off the window being used, also when the window turns up later", () => {
    const { surfaces, preview } = setup();
    // The window sits where the preview would go first: the bottom-right of the main display.
    const corner = { x: 1150, y: 500, width: 460, height: 552 };
    surfaces.handle({ ...start, window: { id: "w-1", frame: corner } });
    expect(covers(preview()!.bounds, corner)).toBe(false);
    // Known only from a later window event.
    const late = setup();
    late.surfaces.handle({ ...start, window: { id: "w-1" } });
    late.surfaces.handle({ type: "window", batchId: "b1", visible: true, frame: corner });
    expect(covers(late.preview()!.bounds, corner)).toBe(false);
  });

  it("keeps a running act on show while another chat reads an app", async () => {
    const { surfaces, preview, overlays } = setup();
    surfaces.handle(start);
    surfaces.handle(shown(true));
    const read: AgentComputerEvent = {
      ...start,
      batchId: "b2",
      threadId: "t2" as never,
      window: { id: "w-9" },
      actions: [{ kind: "observe" }],
    };
    surfaces.handle(read);
    surfaces.handle({ type: "batch-end", batchId: "b2", ok: true });
    await vi.advanceTimersByTimeAsync(5_000);
    // The act is still running: its preview, Stop and overlay stay, and its events still arrive.
    expect(preview()?.visible).toBe(true);
    expect(overlays().every((window) => window.visible)).toBe(true);
    const step: AgentComputerEvent = { type: "action", batchId: "b1", index: 0, phase: "start" };
    surfaces.handle(step);
    expect(preview()?.messages).toContainEqual({ kind: "event", event: step });
    // The other chat's read never replaced it on screen.
    expect(preview()?.messages).not.toContainEqual({ kind: "event", event: read });
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(preview()?.visible).toBe(false);
  });

  it("hides only once every open batch has ended", async () => {
    const { surfaces, preview } = setup();
    surfaces.handle(start);
    const second: AgentComputerEvent = { ...start, batchId: "b2", threadId: "t2" as never };
    surfaces.handle(second);
    surfaces.handle({ type: "batch-end", batchId: "b2", ok: true });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(preview()?.visible).toBe(true);
    surfaces.handle(end);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(preview()?.visible).toBe(false);
  });
});
