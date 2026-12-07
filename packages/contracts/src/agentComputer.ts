// FILE: agentComputer.ts
// Purpose: The agent-desktop engine's live activity feed, status and Stop, for DJL's own cursor
//          overlay, floating preview and Settings. Typed text crosses only as a length.

import { Schema } from "effect";

import { NonNegativeInt, ThreadId } from "./baseSchemas";

export const AGENT_COMPUTER_WS_METHODS = {
  subscribe: "computer.agent.subscribe",
  getStatus: "computer.agent.getStatus",
  stop: "computer.agent.stop",
  thumbnail: "computer.agent.thumbnail",
} as const;

const Label = Schema.String.check(Schema.isMaxLength(120));

/** Global screen points, top-left origin (macOS accessibility and Electron agree on this). */
export const AgentComputerRect = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});
export type AgentComputerRect = typeof AgentComputerRect.Type;

export const AgentComputerActionKind = Schema.Literals([
  "click",
  "set_value",
  "type",
  "press",
  "scroll",
  "select",
  "focus",
  "launch",
  "wait",
  "observe",
  "screenshot",
]);
export type AgentComputerActionKind = typeof AgentComputerActionKind.Type;

export const AgentComputerAction = Schema.Struct({
  kind: AgentComputerActionKind,
  /** The acted element's frame from the observation the action names. */
  target: Schema.optional(AgentComputerRect),
  /** The element's visible label, such as a button title. Never a field's value. */
  label: Schema.optional(Label),
  /** How many characters were typed or set: the text itself never leaves the server. */
  chars: Schema.optional(NonNegativeInt),
  key: Schema.optional(Schema.String.check(Schema.isMaxLength(40))),
});
export type AgentComputerAction = typeof AgentComputerAction.Type;

export const AgentComputerWindow = Schema.Struct({
  id: Schema.optional(Schema.String.check(Schema.isMaxLength(64))),
  title: Schema.optional(Label),
  frame: Schema.optional(AgentComputerRect),
});
export type AgentComputerWindow = typeof AgentComputerWindow.Type;

const BatchId = Schema.String.check(Schema.isMaxLength(64));

export const AgentComputerEvent = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("batch-start"),
    batchId: BatchId,
    threadId: ThreadId,
    app: Schema.Struct({
      name: Label,
      bundleId: Schema.String.check(Schema.isMaxLength(255)),
      pid: Schema.optional(Schema.Int),
    }),
    window: AgentComputerWindow,
    actions: Schema.Array(AgentComputerAction).check(Schema.isMaxLength(25)),
  }),
  /** Where the target window is now, and whether it is on screen on the active Space. */
  Schema.Struct({
    type: Schema.Literal("window"),
    batchId: BatchId,
    visible: Schema.Boolean,
    frame: Schema.optional(AgentComputerRect),
  }),
  Schema.Struct({
    type: Schema.Literal("action"),
    batchId: BatchId,
    index: NonNegativeInt,
    /** `dispatch` is the moment the engine delivers the action: when the click lands. */
    phase: Schema.Literals(["start", "dispatch", "done", "failed"]),
  }),
  Schema.Struct({
    type: Schema.Literal("batch-end"),
    batchId: BatchId,
    ok: Schema.Boolean,
  }),
]);
export type AgentComputerEvent = typeof AgentComputerEvent.Type;

export const AgentComputerSubscribeInput = Schema.Struct({
  /** The subscriber draws the cursor on screen, so actions may wait a moment for it to arrive. */
  cursor: Schema.Boolean,
});
export type AgentComputerSubscribeInput = typeof AgentComputerSubscribeInput.Type;

export const AgentComputerStatus = Schema.Struct({
  engine: Schema.Literals(["agent-desktop", "cua", "legacy"]),
  installed: Schema.Boolean,
  running: Schema.Boolean,
  version: Schema.NullOr(Schema.String.check(Schema.isMaxLength(64))),
});
export type AgentComputerStatus = typeof AgentComputerStatus.Type;

export const AgentComputerStopInput = Schema.Struct({
  /** One chat; all chats using the computer when absent. */
  threadId: Schema.optional(ThreadId),
});
export type AgentComputerStopInput = typeof AgentComputerStopInput.Type;

export const AgentComputerStopResult = Schema.Struct({
  stopped: Schema.Array(ThreadId),
});
export type AgentComputerStopResult = typeof AgentComputerStopResult.Type;

export const AgentComputerThumbnailInput = Schema.Struct({
  /** The window of the batch on show; any other window is refused. */
  windowId: Schema.String.check(Schema.isMaxLength(64)),
});
export type AgentComputerThumbnailInput = typeof AgentComputerThumbnailInput.Type;

export const AgentComputerThumbnail = Schema.NullOr(
  Schema.Struct({
    dataUrl: Schema.String.check(Schema.isMaxLength(2_000_000)),
    width: NonNegativeInt,
    height: NonNegativeInt,
  }),
);
export type AgentComputerThumbnail = typeof AgentComputerThumbnail.Type;

/**
 * A computer tool call in the chat's own words, worked out on the server from what the chat
 * observed: "Click “5” in Calculator", "Type 42 characters in Word". Never the typed text.
 */
export const AgentComputerToolLabel = Schema.Struct({
  tool: Schema.Literals(["apps", "observe", "act", "screenshot"]),
  app: Schema.optional(Label),
  first: Schema.optional(AgentComputerAction),
  /** How many actions the call holds. */
  count: Schema.optional(NonNegativeInt),
});
export type AgentComputerToolLabel = typeof AgentComputerToolLabel.Type;

/** What DJL's desktop app may do for computer use, from the user's macOS privacy settings. */
export interface DesktopComputerPermissions {
  readonly accessibility: boolean;
  readonly screenRecording: boolean;
}

/** The cursor overlay's and floating preview's switches, mirrored to the desktop app. */
export interface DesktopComputerOverlayPreferences {
  readonly cursor: boolean;
  readonly preview: boolean;
}

/** What the desktop app sends its cursor overlay and floating preview windows. */
export type AgentComputerSurfaceMessage =
  | { readonly kind: "event"; readonly event: AgentComputerEvent }
  /** The overlay window's display, in global points. */
  | { readonly kind: "display"; readonly bounds: AgentComputerRect }
  | {
      readonly kind: "preview";
      readonly appIcon: string | null;
      /** A JPEG of the target window, only when DJL already has Screen Recording access. */
      readonly thumbnail: {
        readonly dataUrl: string;
        readonly width: number;
        readonly height: number;
      } | null;
      readonly screenAccess: boolean;
    };

/** The bridge the overlay and preview windows get from their preload; nothing else. */
export interface AgentComputerSurfaceBridge {
  onMessage(listener: (message: AgentComputerSurfaceMessage) => void): () => void;
  ready(): void;
  /** The preview's Stop: the same Stop as the chat's. */
  stop(threadId: string): void;
  openScreenRecordingSettings(): void;
}
