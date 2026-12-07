// FILE: agentComputerActivity.ts
// Purpose: What the cursor overlay and floating preview show, folded from the server's agent
//          computer events, plus the coordinate math both need. All points are global screen
//          points with a top-left origin, which macOS accessibility frames and Electron's display
//          bounds share; displays left of or above the main one have negative origins.

import type {
  AgentComputerAction,
  AgentComputerEvent,
  AgentComputerRect,
  AgentComputerWindow,
} from "@djl/contracts";

import type { Point } from "./cursorMotion";

export interface AgentComputerView {
  readonly batchId: string | null;
  readonly threadId: string | null;
  readonly app: { readonly name: string; readonly bundleId: string } | null;
  readonly window: AgentComputerWindow;
  /** Where the window is now, when the server said; targets move with it. */
  readonly windowNow: AgentComputerRect | null;
  /** The window is on screen on the active Space: only then is anything drawn over it. */
  readonly visible: boolean;
  readonly actions: readonly AgentComputerAction[];
  /** The action in progress; -1 before the first one starts. */
  readonly current: number;
  readonly phase: "start" | "dispatch" | "done" | "failed" | null;
  /** Counts deliveries, so each one plays a click pulse. */
  readonly clicks: number;
  readonly active: boolean;
  readonly ok: boolean | null;
  readonly endedAt: number | null;
}

export const EMPTY_AGENT_COMPUTER_VIEW: AgentComputerView = {
  batchId: null,
  threadId: null,
  app: null,
  window: {},
  windowNow: null,
  visible: false,
  actions: [],
  current: -1,
  phase: null,
  clicks: 0,
  active: false,
  ok: null,
  endedAt: null,
};

export function reduceAgentComputer(
  view: AgentComputerView,
  event: AgentComputerEvent,
  now: number,
): AgentComputerView {
  if (event.type === "batch-start") {
    const sameWindow = view.window.id !== undefined && view.window.id === event.window.id;
    return {
      ...EMPTY_AGENT_COMPUTER_VIEW,
      batchId: event.batchId,
      threadId: event.threadId,
      app: { name: event.app.name, bundleId: event.app.bundleId },
      window: event.window,
      // A new batch in the same window keeps what is known about where it is.
      windowNow: sameWindow ? view.windowNow : null,
      visible: sameWindow && view.visible,
      actions: event.actions,
      clicks: view.clicks,
      active: true,
    };
  }
  if (event.batchId !== view.batchId) return view;
  switch (event.type) {
    case "window":
      return { ...view, visible: event.visible, windowNow: event.frame ?? view.windowNow };
    case "action":
      return {
        ...view,
        current: event.index,
        phase: event.phase,
        clicks: event.phase === "dispatch" ? view.clicks + 1 : view.clicks,
      };
    case "batch-end":
      return { ...view, active: false, ok: event.ok, endedAt: now };
  }
}

/** The window's frame now: where the server last saw it, else where the observation put it. */
export function windowFrame(view: AgentComputerView): AgentComputerRect | null {
  return view.windowNow ?? view.window.frame ?? null;
}

/** The current action's element, moved with its window, and the point the cursor goes to. */
export function currentTarget(
  view: AgentComputerView,
): { readonly rect: AgentComputerRect; readonly point: Point } | null {
  const target = view.actions[view.current]?.target;
  if (!target) return null;
  const observed = view.window.frame;
  const dx = observed && view.windowNow ? view.windowNow.x - observed.x : 0;
  const dy = observed && view.windowNow ? view.windowNow.y - observed.y : 0;
  const rect = { x: target.x + dx, y: target.y + dy, width: target.width, height: target.height };
  return { rect, point: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } };
}

export type StepKey =
  | "clicking"
  | "clickingUnnamed"
  | "settingValue"
  | "settingValueUnnamed"
  | "typing"
  | "pressing"
  | "scrolling"
  | "selecting"
  | "selectingUnnamed"
  | "focusing"
  | "focusingUnnamed"
  | "launching"
  | "waiting"
  | "observing"
  | "screenshot";

/** The step in progress as a translation key under `agentSurface.steps` and its values. */
export function stepKey(view: AgentComputerView): {
  readonly key: StepKey;
  readonly values: Record<string, string | number>;
} | null {
  const action = view.actions[Math.max(view.current, 0)];
  if (!action) return null;
  const label = action.label?.trim();
  const named = (key: StepKey, unnamed: StepKey) =>
    label ? { key, values: { label } } : { key: unnamed, values: {} };
  switch (action.kind) {
    case "click":
      return named("clicking", "clickingUnnamed");
    case "set_value":
      return named("settingValue", "settingValueUnnamed");
    case "type":
      return { key: "typing", values: { count: action.chars ?? 0 } };
    case "press":
      return { key: "pressing", values: { key: action.key ?? "" } };
    case "scroll":
      return { key: "scrolling", values: {} };
    case "select":
      return named("selecting", "selectingUnnamed");
    case "focus":
      return named("focusing", "focusingUnnamed");
    case "launch":
      return { key: "launching", values: { app: view.app?.name ?? "" } };
    case "wait":
      return { key: "waiting", values: {} };
    case "observe":
      return { key: "observing", values: {} };
    case "screenshot":
      return { key: "screenshot", values: {} };
  }
}

/** A global point in a display's own coordinates. */
export function toLocal(point: Point, display: AgentComputerRect): Point {
  return { x: point.x - display.x, y: point.y - display.y };
}

/** A global point on a thumbnail of the window, or null when it is outside the window. */
export function thumbnailPoint(
  point: Point,
  frame: AgentComputerRect,
  thumbnail: { readonly width: number; readonly height: number },
): Point | null {
  if (
    point.x < frame.x ||
    point.y < frame.y ||
    point.x > frame.x + frame.width ||
    point.y > frame.y + frame.height ||
    frame.width <= 0 ||
    frame.height <= 0
  )
    return null;
  return {
    x: ((point.x - frame.x) / frame.width) * thumbnail.width,
    y: ((point.y - frame.y) / frame.height) * thumbnail.height,
  };
}
