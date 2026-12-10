// FILE: computerUse.ts
// Purpose: DJL's computer-use tools on the pinned agent-desktop engine. Four small MCP tools that
//          work in the background only, behind DJL's safety layer: one approval per app per chat,
//          apps that are never allowed, one acting chat at a time, Stop, and a timed audit log.

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import path from "node:path";

import type {
  AgentComputerAction,
  AgentComputerEvent,
  AgentComputerRect,
  AgentComputerThumbnail,
  AgentComputerToolLabel,
  ThreadId,
} from "@djl/contracts";
import sharp from "sharp";

import type { ComputerAuditEntry } from "../computer/computerAuditLog.ts";
import {
  ComputerEngineError,
  type AgentDesktopEnvelope,
  type AgentDesktopError,
} from "./agentDesktopClient.ts";

export type ComputerEngineKind = "agent-desktop" | "cua" | "legacy";

/** agent-desktop is the default on macOS. The old engines stay selectable for one release. */
export function computerUseEngine(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): ComputerEngineKind {
  if (env.DJL_COMPUTER_ENGINE === "cua") return "cua";
  if (env.DJL_COMPUTER_ENGINE === "legacy" || platform !== "darwin") return "legacy";
  return "agent-desktop";
}

const tool = (
  name: string,
  title: string,
  description: string,
  properties: Record<string, unknown>,
  classification: "read" | "external",
  required: string[] = [],
) => ({
  name,
  description,
  inputSchema: {
    type: "object",
    properties,
    ...(required.length ? { required } : {}),
    additionalProperties: false,
  } as Record<string, unknown>,
  annotations: {
    title,
    readOnlyHint: classification === "read",
    destructiveHint: classification === "external",
    idempotentHint: classification === "read",
    openWorldHint: true,
  },
  _meta: { "djl/tool-classification": classification },
});

const APP = { type: "string", description: "App name or bundle id" };
const WINDOW = { type: "string", description: "Window id from computer_apps" };
const SNAPSHOT = { type: "string", description: "Snapshot id from the last observation" };
const ACTIONS = [
  "click",
  "set_value",
  "type",
  "press",
  "scroll",
  "select",
  "focus",
  "launch",
  "wait",
] as const;
type ActionName = (typeof ACTIONS)[number];

export const COMPUTER_USE_TOOLS = [
  tool(
    "computer_apps",
    "List apps",
    "List open apps; windows are listed for apps this chat may use. Blocked apps (terminals, System Settings, password managers, DJL) can't be used.",
    {},
    "read",
  ),
  tool(
    "computer_observe",
    "Observe an app",
    "Read an app window as compact accessibility text. Elements you can act on end in [eN]. Dense app: skeleton:true, then root:eN to drill in. Works in the background; the first use of an app in a chat asks the user once.",
    {
      app: APP,
      window: WINDOW,
      snapshot: SNAPSHOT,
      root: { type: "string" },
      skeleton: { type: "boolean" },
      ask_again: {
        type: "boolean",
        description: "Ask again after a decline; only if the user asked",
      },
    },
    "read",
  ),
  tool(
    "computer_act",
    "Act in an app",
    "Run actions in order on one app in the background; stops at the first failure and returns a fresh observation. Each result has delivery (not_delivered, delivered_unverified, delivered_verified) and retry (safe, unsafe): repeat only when retry is safe. Prefer set_value for text fields; type focuses the element in its app and sends keys; press sends one key such as return (no ⌘ shortcuts). launch must be the only action in its call. Chromium and Electron web content can't be driven here: use browser tools.",
    {
      snapshot: SNAPSHOT,
      app: { type: "string", description: "Target app when no snapshot; launch needs a bundle id" },
      actions: {
        type: "array",
        minItems: 1,
        maxItems: 20,
        items: {
          type: "object",
          properties: {
            do: { type: "string", enum: ACTIONS },
            ref: { type: "string" },
            text: { type: "string" },
            key: { type: "string" },
            direction: { type: "string", enum: ["up", "down", "left", "right"] },
            amount: { type: "integer" },
            ms: { type: "integer" },
          },
          required: ["do"],
          additionalProperties: false,
        },
      },
      observe: { type: "boolean", description: "Default true" },
    },
    "external",
    ["actions"],
  ),
  tool(
    "computer_screenshot",
    "Screenshot a window",
    "Screenshot one app window, at most 1280x720. Only for canvas-like apps or visual checks; prefer computer_observe.",
    { app: APP, window: WINDOW },
    "read",
  ),
];
export const COMPUTER_USE_TOOL_NAMES: ReadonlySet<string> = new Set(
  COMPUTER_USE_TOOLS.map((entry) => entry.name),
);

export const COMPUTER_USE_INSTRUCTIONS =
  "Use DJL's computer tools for the app the user asked about. computer_apps lists apps and windows; computer_observe reads a window as text with refs; computer_act runs a batch of actions on those refs and returns a fresh observation; computer_screenshot is only for visual checks. Everything runs in the background: never ask the user to bring an app forward. Verify the result in the returned observation before saying a task is done. Retry an action only when its retry is safe. Ask before sending, buying, deleting or publishing anything.";

// Terminals, settings, password managers and DJL itself are never driven or read.
const BLOCKED_NAMES = [
  "terminal",
  "iterm",
  "iterm2",
  "warp",
  "ghostty",
  "kitty",
  "alacritty",
  "wezterm",
  "hyper",
  "tabby",
  "system settings",
  "system preferences",
  "keychain access",
  "passwords",
  "1password",
  "bitwarden",
  "dashlane",
  "lastpass",
  "securityagent",
  "script editor",
  "automator",
  "shortcuts",
  "usernotificationcenter",
  "coreservicesuiagent",
  "localauthenticationuiagent",
  "loginwindow",
  // Hosts of other apps' tiles, notifications and controls.
  "dock",
  "notification center",
  "control center",
  "menubaragent",
  "systemuiserver",
  "spotlight",
  "universalaccessauthwarn",
  "coreautha",
  // More terminals, password managers and script runners.
  "securecrt",
  "zoc",
  "prompt",
  "rio",
  "macterm",
  "keepassxc",
  "strongbox",
  "macpass",
  "enpass",
  "hammerspoon",
  "keyboard maestro",
  "keyboard maestro engine",
  "script debugger",
  // Other DJL builds.
  "electron",
  "djl",
];
const BLOCKED_BUNDLE_PREFIXES = [
  "com.apple.terminal",
  "com.googlecode.iterm2",
  "dev.warp.",
  "com.mitchellh.ghostty",
  "net.kovidgoyal.kitty",
  "org.alacritty",
  "com.github.wez.wezterm",
  "co.zeit.hyper",
  "org.tabby",
  "com.apple.systempreferences",
  "com.apple.settings",
  "com.apple.keychainaccess",
  "com.apple.passwords",
  "com.apple.securityagent",
  "com.1password.",
  "com.agilebits.onepassword",
  "com.bitwarden.",
  "com.dashlane.",
  "com.lastpass.",
  "com.apple.scripteditor",
  "com.apple.automator",
  "com.apple.shortcuts",
  "com.apple.usernotificationcenter",
  "com.apple.coreservicesuiagent",
  "com.apple.localauthentication.uiagent",
  "com.apple.loginwindow",
  "com.apple.dock",
  "com.apple.notificationcenterui",
  "com.apple.controlcenter",
  "com.apple.menubaragent",
  "com.apple.systemuiserver",
  "com.apple.spotlight",
  "com.apple.accessibility.universalaccessauthwarn",
  // Verified against each app's Info.plist, source or Homebrew cask. Prompt (Panic) has no
  // verifiable id, so it is blocked by name only.
  "com.vandyke.securecrt",
  "com.emtec.zoc",
  "com.raphaelamorim.rio",
  "net.macterm.macterm",
  "org.keepassxc.",
  "org.keepassx.",
  "com.markmcguill.strongbox",
  "com.hicknhacksoftware.macpass",
  "in.sinew.enpass",
  "org.hammerspoon.",
  "com.stairways.keyboardmaestro",
  "com.latenightsw.scriptdebugger",
  "app.djl.desktop",
  "com.djl.qa.",
  "com.github.electron",
];

/**
 * An app identifier in the loosest form agent-desktop matches with, and then some: compatibility
 * forms (full-width letters), invisible characters (zero-width spaces, soft hyphens) and accents
 * are all folded away, so no spelling of a blocked app reads as another app.
 */
export function foldAppId(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** A folded app name: a path or bundle file name counts as the app it names. */
function foldAppName(raw: string): string {
  const folded = foldAppId(raw).replace(/\/+$/, "");
  return folded
    .slice(folded.lastIndexOf("/") + 1)
    .replace(/\.app$/, "")
    .trim();
}

/**
 * Earlier DJL builds shipped under a retired name, which the brand check keeps out of the source.
 * They can run shell commands, so they stay blocked: these are SHA-256 digests of that folded name
 * and of its bundle id, matched like BLOCKED_NAMES and BLOCKED_BUNDLE_PREFIXES.
 */
const RETIRED_BUILD_NAME_DIGEST =
  "53ac35dacc1ff870bca0486df809330f07c5976b5dd03e7b50194f1efa032d0d";
const RETIRED_BUILD_BUNDLE_PREFIX_DIGEST =
  "8dabc893fbc303eaf3da075b917bfc484e0497a44bb16a7b420819841783ac0a";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function isRetiredBuild(value: string): boolean {
  const edition = /^(.+?) ?[(\d]/.exec(value)?.[1];
  if (sha256(value) === RETIRED_BUILD_NAME_DIGEST) return true;
  if (edition !== undefined && sha256(edition) === RETIRED_BUILD_NAME_DIGEST) return true;
  for (let end = 1; end <= value.length; end++)
    if (sha256(value.slice(0, end)) === RETIRED_BUILD_BUNDLE_PREFIX_DIGEST) return true;
  return false;
}

const blockedIdentifier = (value: string) =>
  value !== "" &&
  // "1Password 7" and "DJL (Dev)" are editions of a blocked app; "DJL Notes" is another app.
  (BLOCKED_NAMES.some(
    (blocked) => value === blocked || new RegExp(`^${blocked} ?[(\\d]`).test(value),
  ) ||
    BLOCKED_BUNDLE_PREFIXES.some((prefix) => value.startsWith(prefix)) ||
    isRetiredBuild(value));

export function isBlockedApp(app: { readonly name?: string; readonly bundleId?: string }): boolean {
  return (
    blockedIdentifier(foldAppName(app.name ?? "")) ||
    blockedIdentifier(foldAppId(app.bundleId ?? ""))
  );
}

/** A bundle id DJL may hand to the launcher: plain ASCII reverse-DNS, nothing to fold. */
const CLEAN_BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
/** The modifiers a key may carry: shift, control and option, on either side. ⌘ and the rest reach
 * menus and system shortcuts, which DJL leaves to the accessibility tree. */
const ALLOWED_MODIFIER = /^[lr]?(shift|ctrl|control|alt|option|opt)$/;
const SYSTEM_KEY = /^[lr]?(cmd|command|meta|super|win|windows|fn|globe|hyper)$/;

/**
 * A key as agent-desktop reads it (whitespace removed, lowercased, split on "+", with an optional
 * l/r side on each modifier), plus folding away invisible and compatibility characters. Returns
 * the key to send, or nothing when it carries anything but shift, control or option.
 */
export function parseKey(raw: string): string | undefined {
  const compact = raw
    .normalize("NFKC")
    .replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    .replace(/\s+/g, "");
  const parts = compact.toLowerCase().split("+");
  const key = parts.at(-1);
  if (!key || compact.includes("⌘") || SYSTEM_KEY.test(key)) return undefined;
  if (parts.slice(0, -1).some((part) => !ALLOWED_MODIFIER.test(part))) return undefined;
  return compact;
}

/**
 * Apps agents may look at but never act in. Finder opens and runs files (scripts, installers,
 * apps), and no label or key filter can tell them all apart, so file work goes through the
 * agent's own file tools.
 */
const READ_ONLY_BUNDLE_IDS: ReadonlySet<string> = new Set(["com.apple.finder"]);

export interface ComputerEngine {
  call(
    tool: string,
    args: Record<string, unknown>,
    options?: { readonly signal?: AbortSignal; readonly timeoutMs?: number },
  ): Promise<AgentDesktopEnvelope>;
}

/** Where DJL's cursor overlay and floating preview learn what the agent is doing. */
export interface ComputerActivitySink {
  publish(event: AgentComputerEvent): void;
  /** Someone shows the activity, so it is worth finding out where the target window is. */
  watching(): boolean;
  /** The cursor is drawn on screen, so pointer actions wait a moment for it to arrive. */
  cursorShown(): boolean;
}

/** One batch command as the engine runs it: started, delivered (dispatch) or ended. */
export type BatchStep = (index: number, event: "start" | "dispatch" | "end", ok?: boolean) => void;
export interface EngineTrace {
  /** Reports the next batch's commands as they run; the returned function stops following. */
  follow(onStep: BatchStep): () => void;
  /** Empties the engine's progress file when no batch is followed, so it never fills up. */
  clear(): void;
}

export interface ComputerUseScope {
  readonly threadId: string;
  /** Ask the user once whether this chat may use the app; "cancelled" when no one answered. */
  readonly approve: (
    app: { readonly name: string; readonly bundleId: string; readonly readOnly?: boolean },
    signal: AbortSignal,
  ) => Promise<boolean | "cancelled">;
}

export type ComputerUseContent =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "image"; readonly data: string; readonly mimeType: string };
export interface ComputerUseResult {
  readonly content: ComputerUseContent[];
  readonly isError: boolean;
  // Lets the result pass as an MCP tool result.
  readonly [key: string]: unknown;
}

interface AppEntry {
  readonly name: string;
  readonly bundleId?: string;
  readonly pid?: number;
  /** agent-desktop's id for this one run of the process, so a reused pid is a new app. */
  readonly instance?: string;
  readonly foreground: boolean;
}
/** An admitted app: DJL only ever names it to the engine by its bundle id. */
interface Admitted extends AppEntry {
  readonly bundleId: string;
}
interface SnapshotOwner {
  readonly id: string;
  readonly threadId: string;
  readonly app: Admitted;
  readonly windowId?: string;
  readonly windowTitle?: string;
  readonly windowFrame?: AgentComputerRect;
  /** The observation named its window, so the app has several. */
  readonly byWindow?: boolean;
}
interface Action {
  readonly do: ActionName;
  readonly ref?: string;
  readonly text?: string;
  readonly key?: string;
  readonly direction?: string;
  readonly amount?: number;
  readonly ms?: number;
}
/** What an observation said about one element: where it is and what it can take. */
interface ElementInfo {
  readonly frame?: AgentComputerRect;
  readonly label?: string;
  readonly role?: string;
  readonly states?: readonly string[];
  readonly actions?: readonly string[];
}
interface Placement {
  readonly at: number;
  readonly windowId?: string;
  readonly visible: boolean;
  readonly frame?: AgentComputerRect;
}
interface Outcome {
  readonly delivery: string;
  readonly retry: string;
  readonly error?: { readonly code: string; readonly message: string };
  readonly engineMs?: number;
}

class Refusal extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const PERMISSION_MESSAGE =
  "macOS has not given DJL the permission this needs: Accessibility to read and act on apps, Screen Recording for screenshots. Ask the user to turn DJL on in System Settings > Privacy & Security; DJL cannot change this itself.";
const WEB_APP_MESSAGE =
  "is a Chromium or Electron app. Accessibility actions don't reach its web content, so nothing was sent. Use DJL's browser tools for web pages, or another route the user agrees to.";
const KEYS_ONLY_TEXT_MESSAGE =
  "This view takes only typed keys in the background, and the text has characters DJL can't send as keys there. Letters, capitals, digits, spaces and the symbols on a US keyboard work; accents, emoji, tabs and new lines don't. Nothing was sent. Send the text without those characters, or tell the user which ones to add.";
const FOCUS_NOT_CONFIRMED_MESSAGE =
  "DJL couldn't confirm that the field took the keyboard focus in its app, so no keys were sent: they could have gone to another field. Observe again and type into the text area itself, or ask the user to click into it once.";
const NEW_LINE_MESSAGE =
  "This view takes typed keys one by one, and DJL doesn't send a new line as Return there: it could send or submit. Nothing was sent. Type each line on its own and press return between them only where a new line is wanted.";
const PASSWORD_MESSAGE =
  "That is a password field. DJL doesn't type into password fields key by key in the background; nothing was sent. Ask the user to fill it in.";
const NO_TEXT_MESSAGE =
  "This element doesn't take text in the background. Use set_value if it shows a value, or observe again and type into the text area that holds the document's text.";
const LEASE_IDLE_MS = 20_000;
/** How long a pointer action waits for the on-screen cursor to arrive. */
const CURSOR_LEAD_MS = 50;
/** A window's on-screen state stays good this long. */
const PLACEMENT_FRESH_MS = 15_000;
/** Within this, where the window is counts as known: no lookup is made. */
const PLACEMENT_REFRESH_MS = 5_000;
/** How long a window shown in a batch stays one the preview may take a thumbnail of. */
const SHOWN_WINDOW_MS = 120_000;
/** agent-desktop refuses a whole batch of more entries than this. */
const MAX_BATCH_ENTRIES = 64;
/** Keyboard layouts whose keys type what US keys type. Anything else (other layouts, input
 * methods such as Pinyin or Japanese) would turn the keys into other text. */
const US_STYLE_INPUT_SOURCES: ReadonlySet<string> = new Set([
  "com.apple.keylayout.US",
  "com.apple.keylayout.ABC",
  "com.apple.keylayout.USExtended",
  "com.apple.keylayout.Canadian",
  "com.apple.keylayout.Australian",
]);
/** Background keys go one by one, so a keys-only view takes shorter texts per action. */
const MAX_KEYSTROKES = 300;
/** Observations whose element frames DJL keeps, newest first. */
const MAX_ELEMENT_MAPS = 20;
const STOP_GRACE_MS = 3_000;
const MAX_SNAPSHOTS = 500;

const text = (value: string, isError = false): ComputerUseResult => ({
  content: [{ type: "text", text: value }],
  isError,
});
const quote = (value: string) =>
  JSON.stringify(value.length > 80 ? `${value.slice(0, 79)}…` : value);
const str = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

export class ComputerUse {
  private apps: { at: number; entries: AppEntry[] } | undefined;
  private readonly grants = new Map<string, Promise<boolean | "cancelled"> | boolean>();
  private readonly snapshots = new Map<string, SnapshotOwner>();
  /** The acting chat. It keeps the computer while a batch runs and for a while after. */
  private lease: { threadId: string; until: number; active: number } | undefined;
  private readonly running = new Map<string, Set<AbortController>>();
  private readonly isChromium: (pid: number, instance?: string) => Promise<boolean>;
  private readonly elements = new Map<string, Map<string, ElementInfo>>();
  private readonly placements = new Map<string, Placement>();
  /** Windows shown in a recent batch: the only ones the preview may take a thumbnail of. */
  private readonly shownWindows = new Map<string, number>();
  /** Thumbnail captures: one at a time, each window at most once per 2 s. */
  private thumbnailInFlight = false;
  private readonly lastThumbnail = new Map<string, number>();
  private batches = 0;

  constructor(
    private readonly options: {
      readonly engine: ComputerEngine;
      readonly audit?: { record(entry: Omit<ComputerAuditEntry, "ts">): void };
      /** DJL's own processes: never driven, even when they look like another app. */
      readonly selfPids?: readonly number[];
      readonly isChromium?: (pid: number, instance?: string) => Promise<boolean>;
      readonly now?: () => number;
      readonly activity?: ComputerActivitySink;
      readonly trace?: EngineTrace;
      /** The keyboard input source macOS reports, such as com.apple.keylayout.US. */
      readonly inputSource?: () => Promise<string | null>;
    },
  ) {
    this.isChromium = options.isChromium ?? detectChromium;
  }

  async execute(
    scope: ComputerUseScope,
    name: string,
    rawArgs: unknown,
    signal?: AbortSignal,
  ): Promise<ComputerUseResult> {
    const args =
      rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)
        ? (rawArgs as Record<string, unknown>)
        : {};
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    const running = this.running.get(scope.threadId) ?? new Set();
    this.running.set(scope.threadId, running.add(controller));
    // Reads are logged too: which app, and how long, never what was read.
    const read: { app?: Admitted } = {};
    const started = performance.now();
    const audit = (effect: "verified" | "refused" | "error", code?: string) => {
      if (name === "computer_act" || !COMPUTER_USE_TOOL_NAMES.has(name)) return;
      this.options.audit?.record({
        tool: name,
        threadId: scope.threadId,
        ...(read.app ? { target: { app: read.app.name, bundleId: read.app.bundleId } } : {}),
        effect,
        ...(code ? { code } : {}),
        durationMs: Math.round(performance.now() - started),
      });
    };
    try {
      let result: ComputerUseResult;
      switch (name) {
        case "computer_apps":
          result = await this.listApps(scope, controller.signal);
          break;
        case "computer_observe":
          result = await this.observe(scope, args, controller.signal, read);
          break;
        case "computer_act":
          return await this.act(scope, args, controller.signal);
        case "computer_screenshot":
          result = await this.screenshot(scope, args, controller.signal, read);
          break;
        default:
          return text(`Unknown computer tool ${name}.`, true);
      }
      audit("verified");
      return result;
    } catch (error) {
      if (error instanceof Refusal) {
        audit("refused", error.code);
        return text(error.message, true);
      }
      if (error instanceof ComputerEngineError || controller.signal.aborted) {
        audit("error", controller.signal.aborted ? "stopped" : (error as ComputerEngineError).kind);
        return text(
          controller.signal.aborted ? "Stopped by the user." : (error as Error).message,
          true,
        );
      }
      throw error;
    } finally {
      signal?.removeEventListener("abort", abort);
      running.delete(controller);
      if (running.size === 0 && this.running.get(scope.threadId) === running)
        this.running.delete(scope.threadId);
    }
  }

  /** The user's Stop: cancel this chat's computer work now and free the computer. */
  stop(threadId: string): void {
    for (const controller of this.running.get(threadId) ?? []) controller.abort();
    // agent-desktop gives a cancelled command up to 3 s to end (TERMINATE_GRACE).
    if (this.lease?.threadId === threadId)
      this.lease = { threadId, until: this.now() + STOP_GRACE_MS, active: 0 };
  }

  /**
   * A computer tool call in words for the chat: the app and the first action's element, from this
   * chat's own observations. Typed text only as a length.
   */
  describe(threadId: string, tool: string, input: unknown): AgentComputerToolLabel | undefined {
    const kind = /^computer_(apps|observe|act|screenshot)$/.exec(tool)?.[1] as
      | AgentComputerToolLabel["tool"]
      | undefined;
    if (!kind) return undefined;
    const args = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const snapshot =
      typeof args.snapshot === "string" ? this.snapshots.get(args.snapshot) : undefined;
    const owner = snapshot?.threadId === threadId ? snapshot : undefined;
    const app = (owner?.app.name ?? str(args.app))?.slice(0, 120);
    if (kind !== "act") return { tool: kind, ...(app && kind !== "apps" ? { app } : {}) };
    const actions = Array.isArray(args.actions) ? args.actions : [];
    const first = (actions[0] ?? {}) as Record<string, unknown>;
    const ref = typeof first.ref === "string" ? first.ref : undefined;
    const element = owner && ref ? this.elements.get(owner.id)?.get(ref) : undefined;
    const known = (ACTIONS as readonly string[]).includes(String(first.do));
    return {
      tool: "act",
      ...(app ? { app } : {}),
      count: actions.length,
      ...(known
        ? {
            first: {
              kind: first.do as ActionName,
              ...(element?.label ? { label: element.label.slice(0, 120) } : {}),
              ...(typeof first.text === "string" ? { chars: first.text.length } : {}),
              ...(typeof first.key === "string" ? { key: first.key.slice(0, 40) } : {}),
            },
          }
        : {}),
    };
  }

  /**
   * A small picture of a window shown in a recent batch, for the floating preview. Any other
   * window is refused, so the preview can't be used to look at other apps.
   */
  async thumbnail(windowId: string): Promise<AgentComputerThumbnail> {
    const now = this.now();
    const shown = this.shownWindows.get(windowId);
    if (shown === undefined || now - shown > SHOWN_WINDOW_MS) return null;
    if (this.thumbnailInFlight || now - (this.lastThumbnail.get(windowId) ?? -Infinity) < 2_000)
      return null;
    this.thumbnailInFlight = true;
    this.lastThumbnail.set(windowId, now);
    const started = performance.now();
    const log = (effect: "verified" | "error", code?: string) =>
      this.options.audit?.record({
        tool: "computer_thumbnail",
        target: { windowId },
        effect,
        ...(code ? { code } : {}),
        durationMs: Math.round(performance.now() - started),
      });
    try {
      const envelope = await this.options.engine
        .call("desktop_screenshot", { window_id: windowId }, { timeoutMs: 10_000 })
        .catch(() => undefined);
      if (!envelope?.ok || !envelope.image) {
        log("error", envelope && !envelope.ok ? envelope.error.code : "no_image");
        return null;
      }
      const image = await sharp(Buffer.from(envelope.image.data, "base64"))
        .resize({ width: 480, height: 300, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 70 })
        .toBuffer({ resolveWithObject: true })
        .catch(() => undefined);
      if (!image) {
        log("error", "no_image");
        return null;
      }
      log("verified");
      return {
        dataUrl: `data:image/jpeg;base64,${image.data.toString("base64")}`,
        width: image.info.width,
        height: image.info.height,
      };
    } finally {
      this.thumbnailInFlight = false;
    }
  }

  /** Remembers a window shown in a batch, forgetting ones shown long ago. */
  private showWindow(windowId: string): void {
    const now = this.now();
    for (const [id, at] of this.shownWindows)
      if (now - at > SHOWN_WINDOW_MS) {
        this.shownWindows.delete(id);
        this.lastThumbnail.delete(id);
      }
    this.shownWindows.set(windowId, now);
  }

  /** The chats using the computer now: Settings' Stop all stops each of them. */
  activeThreads(): string[] {
    const threads = new Set(this.running.keys());
    if (this.lease && this.lease.active > 0) threads.add(this.lease.threadId);
    return [...threads];
  }

  /** Opens a batch on the activity feed; undefined when nobody listens. */
  private begin(
    scope: ComputerUseScope,
    app: Admitted,
    window: { readonly id?: string; readonly title?: string; readonly frame?: AgentComputerRect },
    actions: AgentComputerAction[],
  ): string | undefined {
    const activity = this.options.activity;
    if (!activity) return undefined;
    const batchId = `${Date.now().toString(36)}-${++this.batches}`;
    activity.publish({
      type: "batch-start",
      batchId,
      threadId: scope.threadId as ThreadId,
      app: {
        name: app.name.slice(0, 120),
        bundleId: app.bundleId,
        ...(app.pid !== undefined ? { pid: app.pid } : {}),
      },
      window: {
        ...(window.id ? { id: window.id.slice(0, 64) } : {}),
        ...(window.title ? { title: window.title.slice(0, 120) } : {}),
        ...(window.frame ? { frame: window.frame } : {}),
      },
      actions: actions.slice(0, 25),
    });
    const placed = this.placement(app, window.id);
    if (placed)
      activity.publish({
        type: "window",
        batchId,
        visible: placed.visible,
        ...(placed.frame ? { frame: placed.frame } : {}),
      });
    const windowId = window.id ?? placed?.windowId;
    if (windowId) this.showWindow(windowId);
    if (activity.watching() && !this.fresh(placed)) this.refreshPlacement(app, window.id, batchId);
    return batchId;
  }

  /** Where the app's window was last seen: the named window, or the app's when none is named. */
  private placement(app: Admitted, windowId: string | undefined): Placement | undefined {
    const placed = this.placements.get(foldAppId(app.bundleId));
    return placed &&
      (windowId === undefined || placed.windowId === undefined || placed.windowId === windowId)
      ? placed
      : undefined;
  }

  private fresh(placed: Placement | undefined): boolean {
    return !!placed && this.now() - placed.at < PLACEMENT_REFRESH_MS;
  }

  private end(batchId: string | undefined, ok: boolean): void {
    if (batchId) this.options.activity?.publish({ type: "batch-end", batchId, ok });
  }

  /**
   * Finds out, off the action path, where the app's window is and whether it is on screen on the
   * active Space; the overlay draws only there. Reports it to the batch when one is given.
   */
  private refreshPlacement(app: Admitted, windowId: string | undefined, batchId?: string): void {
    this.options.engine
      .call("desktop_list_windows", { app: app.bundleId })
      .then((envelope) => {
        if (!envelope.ok || !Array.isArray(envelope.data)) return;
        const windows = envelope.data.map((raw) => raw as Record<string, unknown>);
        const found =
          windows.find((window) => windowId !== undefined && window.id === windowId) ??
          windows.find((window) => app.pid === undefined || window.pid === app.pid);
        if (!found) return;
        const frame = rectOf(found.bounds);
        const placed: Placement = {
          at: this.now(),
          ...(typeof found.id === "string" ? { windowId: found.id } : {}),
          visible: found.visible === true && found.minimized !== true,
          ...(frame ? { frame } : {}),
        };
        this.placements.set(foldAppId(app.bundleId), placed);
        if (placed.windowId && batchId) this.showWindow(placed.windowId);
        if (batchId)
          this.options.activity?.publish({
            type: "window",
            batchId,
            visible: placed.visible,
            ...(frame ? { frame } : {}),
          });
      })
      .catch(() => undefined);
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  private async call(
    tool: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
    timeoutMs?: number,
  ): Promise<AgentDesktopEnvelope> {
    signal.throwIfAborted();
    // Stop answers at once, even while the engine is still winding the command down.
    let onAbort: (() => void) | undefined;
    const stopped = new Promise<never>((_, reject) => {
      onAbort = () => reject(new ComputerEngineError("cancelled", "Stopped by the user."));
      signal.addEventListener("abort", onAbort, { once: true });
    });
    try {
      return await Promise.race([
        this.options.engine.call(tool, args, { signal, ...(timeoutMs ? { timeoutMs } : {}) }),
        stopped,
      ]);
    } finally {
      if (onAbort) signal.removeEventListener("abort", onAbort);
    }
  }

  private async data(tool: string, args: Record<string, unknown>, signal: AbortSignal) {
    const envelope = await this.call(tool, args, signal);
    if (envelope.ok) return envelope.data;
    throw new Refusal(
      envelope.error.code,
      `${envelope.error.code}: ${describeError(envelope.error)}`,
    );
  }

  private async runningApps(signal: AbortSignal): Promise<AppEntry[]> {
    if (this.apps && this.now() - this.apps.at < 5_000) return this.apps.entries;
    const data = (await this.data("desktop_list_apps", {}, signal)) as { apps?: unknown[] };
    const entries = (data.apps ?? []).flatMap((raw) => {
      const app = raw as Record<string, unknown>;
      const name = str(app.name);
      if (!name) return [];
      return [
        {
          name,
          ...(str(app.bundle_id) ? { bundleId: str(app.bundle_id)! } : {}),
          ...(typeof app.pid === "number" ? { pid: app.pid } : {}),
          ...(str(app.process_instance) ? { instance: str(app.process_instance)! } : {}),
          foreground: app.presentation === "foreground",
        },
      ];
    });
    this.apps = { at: this.now(), entries };
    return entries;
  }

  private blocked(app: AppEntry): boolean {
    return (
      isBlockedApp(app) || (app.pid !== undefined && !!this.options.selfPids?.includes(app.pid))
    );
  }

  /**
   * Resolves a model-supplied app to a running app by its folded name or bundle id. The model's
   * text never reaches the engine: only the resolved bundle id does.
   */
  private async admit(
    scope: ComputerUseScope,
    query: string,
    signal: AbortSignal,
    options: {
      readonly launch?: boolean;
      readonly forActions?: boolean;
      readonly askAgain?: boolean;
    } = {},
  ): Promise<Admitted> {
    if (isBlockedApp({ name: query, bundleId: query })) throw blockedRefusal(query);
    const name = foldAppName(query);
    const id = foldAppId(query);
    const app = (await this.runningApps(signal)).find(
      (entry) =>
        foldAppName(entry.name) === name || (!!entry.bundleId && foldAppId(entry.bundleId) === id),
    );
    if (app) return this.admitEntry(scope, app, signal, options);
    if (!options.launch)
      throw new Refusal(
        "app_not_running",
        `${query} is not running. Launch it with computer_act and its bundle id.`,
      );
    if (!CLEAN_BUNDLE_ID.test(query))
      throw new Refusal(
        "invalid_args",
        "launch needs the app's bundle id, such as com.apple.TextEdit.",
      );
    return this.admitEntry(
      scope,
      { name: query, bundleId: query, foreground: true },
      signal,
      options,
    );
  }

  /** Refuses blocked and web apps, then asks the user once per app per chat. */
  private async admitEntry(
    scope: ComputerUseScope,
    target: AppEntry,
    signal: AbortSignal,
    options: { readonly forActions?: boolean; readonly askAgain?: boolean } = {},
  ): Promise<Admitted> {
    if (this.blocked(target)) throw blockedRefusal(target.name);
    // Windowless hosts (the Dock, Notification Center) reach other apps; only window apps count.
    if (!target.foreground)
      throw new Refusal(
        "not_a_window_app",
        `${target.name} has no windows of its own, so agents can't use it.`,
      );
    if (!target.bundleId)
      throw new Refusal(
        "no_bundle_id",
        `${target.name} has no bundle id, so DJL can't name it to the engine safely.`,
      );
    const admitted = target as Admitted;
    if (options.forActions && READ_ONLY_BUNDLE_IDS.has(foldAppId(admitted.bundleId)))
      throw new Refusal(
        "read_only_app",
        `${target.name} is read-only for computer use: agents can look at it, not act in it. Use your own file tools for file operations.`,
      );
    if (
      options.forActions &&
      target.pid !== undefined &&
      (await this.isChromium(target.pid, target.instance))
    )
      throw new Refusal("web_app", `${target.name} ${WEB_APP_MESSAGE}`);
    const key = this.grantKey(scope, admitted);
    // A decline holds for the chat; the agent asks again only when the user said to.
    if (this.grants.get(key) === false && options.askAgain) this.grants.delete(key);
    let grant = this.grants.get(key);
    if (grant === undefined) {
      grant = scope
        .approve(
          {
            name: target.name,
            bundleId: admitted.bundleId,
            ...(READ_ONLY_BUNDLE_IDS.has(foldAppId(admitted.bundleId)) ? { readOnly: true } : {}),
          },
          signal,
        )
        .catch(() => "cancelled" as const);
      this.grants.set(key, grant);
    }
    const answer = typeof grant === "boolean" ? grant : await grant;
    // A yes or a no is kept for the chat; a prompt no one answered is forgotten.
    if (typeof grant !== "boolean" && this.grants.get(key) === grant)
      if (answer === "cancelled") this.grants.delete(key);
      else this.grants.set(key, answer);
    if (answer === "cancelled")
      throw new Refusal(
        "approval_unanswered",
        `No one answered the request to use ${target.name}: it was cancelled or expired. Nothing was sent; ask again when the user is there.`,
      );
    if (answer !== true)
      throw new Refusal(
        "approval_declined",
        `The user declined access to ${target.name} for this chat. Don't retry. If the user later asks you to use it, observe it with ask_again:true to ask once more.`,
      );
    return admitted;
  }

  private grantKey(scope: ComputerUseScope, app: Admitted): string {
    return `${scope.threadId}\n${foldAppId(app.bundleId)}`;
  }

  private owner(scope: ComputerUseScope, snapshot: unknown): SnapshotOwner {
    const owner = typeof snapshot === "string" ? this.snapshots.get(snapshot) : undefined;
    if (!owner || owner.threadId !== scope.threadId)
      throw new Refusal("unknown_snapshot", "Unknown snapshot. Observe the app again.");
    return owner;
  }

  private async listApps(scope: ComputerUseScope, signal: AbortSignal): Promise<ComputerUseResult> {
    this.apps = undefined;
    const apps = (await this.runningApps(signal)).filter((app) => app.foreground);
    const approved = (app: AppEntry) =>
      !!app.bundleId && this.grants.get(this.grantKey(scope, app as Admitted)) === true;
    // Window titles can be private (a chat's name, a document's), so only approved apps show them.
    const windows = apps.some(approved)
      ? ((await this.data("desktop_list_windows", {}, signal)) as unknown[])
      : [];
    const lines = await Promise.all(
      apps
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(async (app) => {
          const label = `${app.name}${app.bundleId ? ` (${app.bundleId})` : ""}`;
          if (this.blocked(app)) return `${label}: blocked`;
          if (app.pid !== undefined && (await this.isChromium(app.pid, app.instance)))
            return `${label}: web app, use browser tools`;
          if (!approved(app)) return label;
          const own = (Array.isArray(windows) ? windows : [])
            .map((raw) => raw as Record<string, unknown>)
            .filter(
              (window) => window.pid === app.pid && window.visible !== false && str(window.title),
            )
            .map((window) => `[${String(window.id)}] ${quote(str(window.title)!)}`);
          return `${label}: ${own.length ? own.slice(0, 5).join(", ") : "no titled windows"}${
            own.length > 5 ? ` +${own.length - 5} more` : ""
          }`;
        }),
    );
    return text(lines.join("\n"));
  }

  private async observe(
    scope: ComputerUseScope,
    args: Record<string, unknown>,
    signal: AbortSignal,
    read: { app?: Admitted },
  ): Promise<ComputerUseResult> {
    if (args.root !== undefined) {
      const owner = this.owner(scope, args.snapshot);
      read.app = owner.app;
      return this.reading(
        scope,
        owner.app,
        { id: owner.windowId, title: owner.windowTitle, frame: owner.windowFrame },
        "observe",
        () => this.snapshot(scope, owner.app, { root: qualify(owner, args.root) }, signal, owner),
      );
    }
    const window = str(args.window);
    const app = await this.target(scope, args, signal, args.ask_again === true);
    read.app = app;
    return this.reading(scope, app, window ? { id: window } : {}, "observe", () =>
      this.snapshot(
        scope,
        app,
        {
          ...(window ? { window_id: window } : { app: app.bundleId }),
          ...(args.skeleton === true ? { skeleton: true } : {}),
        },
        signal,
      ),
    );
  }

  /** A read shown as one step: "Reading the window". */
  private async reading(
    scope: ComputerUseScope,
    app: Admitted,
    window: {
      readonly id?: string | undefined;
      readonly title?: string | undefined;
      readonly frame?: AgentComputerRect | undefined;
    },
    kind: "observe" | "screenshot",
    read: () => Promise<ComputerUseResult>,
  ): Promise<ComputerUseResult> {
    const batchId = this.begin(
      scope,
      app,
      {
        ...(window.id ? { id: window.id } : {}),
        ...(window.title ? { title: window.title } : {}),
        ...(window.frame ? { frame: window.frame } : {}),
      },
      [{ kind }],
    );
    let ok = false;
    try {
      const result = await read();
      ok = !result.isError;
      return result;
    } finally {
      this.options.trace?.clear();
      this.end(batchId, ok);
    }
  }

  /** The admitted app an observe or screenshot names: by app, or by the window's own process. */
  private async target(
    scope: ComputerUseScope,
    args: Record<string, unknown>,
    signal: AbortSignal,
    askAgain = false,
  ): Promise<Admitted> {
    const window = str(args.window);
    if (!window) {
      const appName = str(args.app);
      if (!appName) throw new Refusal("invalid_args", "Give app or window.");
      return this.admit(scope, appName, signal, { askAgain });
    }
    const windows = (await this.data("desktop_list_windows", {}, signal)) as unknown[];
    const found = (Array.isArray(windows) ? windows : [])
      .map((raw) => raw as Record<string, unknown>)
      .find((entry) => entry.id === window);
    // By pid and the process run, so a window of an exited app never maps to a new one.
    const app =
      found &&
      (await this.runningApps(signal)).find(
        (entry) =>
          entry.pid === found.pid &&
          (found.process_instance === undefined || entry.instance === found.process_instance),
      );
    if (!app) throw new Refusal("unknown_window", `No window ${window}. Call computer_apps.`);
    return this.admitEntry(scope, app, signal, { askAgain });
  }

  private async snapshot(
    scope: ComputerUseScope,
    app: Admitted,
    target: Record<string, unknown>,
    signal: AbortSignal,
    drilledFrom?: SnapshotOwner,
  ): Promise<ComputerUseResult> {
    const data = await this.data("desktop_snapshot", snapshotArgs(target), signal);
    return text(
      await this.render(
        scope,
        app,
        data as Record<string, unknown>,
        "window_id" in target,
        drilledFrom,
      ),
    );
  }

  private async render(
    scope: ComputerUseScope,
    app: Admitted,
    data: Record<string, unknown>,
    byWindow: boolean,
    drilledFrom?: SnapshotOwner,
  ): Promise<string> {
    const id = String(data.snapshot_id ?? "");
    const window = (data.window ?? {}) as Record<string, unknown>;
    if (this.snapshots.size >= MAX_SNAPSHOTS)
      this.snapshots.delete(this.snapshots.keys().next().value!);
    // A drill-in's tree is one element, not the window: keep the frame of the window it came from.
    const windowFrame = drilledFrom
      ? drilledFrom.windowFrame
      : rectOf((data.tree as { bounds?: unknown } | undefined)?.bounds);
    this.snapshots.set(id, {
      id,
      threadId: scope.threadId,
      app,
      ...(str(window.id) ? { windowId: str(window.id)! } : {}),
      ...(str(window.title) ? { windowTitle: str(window.title)! } : {}),
      ...(windowFrame ? { windowFrame } : {}),
      ...(byWindow ? { byWindow: true } : {}),
    });
    const elements = new Map<string, ElementInfo>();
    collectElements(data.tree, elements);
    this.elements.delete(id);
    if (this.elements.size >= MAX_ELEMENT_MAPS)
      this.elements.delete(this.elements.keys().next().value!);
    this.elements.set(id, elements);
    if (this.options.activity?.watching() && !this.fresh(this.placement(app, str(window.id))))
      this.refreshPlacement(app, str(window.id));
    const web = app.pid !== undefined && (await this.isChromium(app.pid, app.instance));
    const header = [
      `${app.name}${window.title ? ` window ${quote(String(window.title))}` : ""}${window.id ? ` (${String(window.id)})` : ""}`,
      `snapshot ${id}`,
      ...(data.complete === false
        ? ["partial: the app answered slowly; observe again or drill in"]
        : []),
      ...(web ? [`${app.name} ${WEB_APP_MESSAGE}`] : []),
    ].join(" · ");
    const lines: string[] = [];
    renderNode(data.tree, 0, lines, true);
    if (lines.length > 200)
      lines.splice(
        200,
        lines.length,
        `… ${lines.length - 200} more lines: use skeleton:true, then root:eN`,
      );
    return [header, ...lines].join("\n");
  }

  private async act(
    scope: ComputerUseScope,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<ComputerUseResult> {
    const actions = parseActions(args.actions);
    const launch = actions.some((action) => action.do === "launch");
    if (launch && actions.length > 1)
      throw new Refusal(
        "invalid_args",
        "launch must be the only action in its call; observe the app before acting in it.",
      );
    const needsSnapshot = actions.some((action) => action.ref !== undefined);
    const owner =
      args.snapshot !== undefined || needsSnapshot ? this.owner(scope, args.snapshot) : undefined;
    const appName = owner?.app.name ?? str(args.app);
    if (!appName) throw new Refusal("invalid_args", "Give a snapshot or an app.");
    const refuse = (code: string, message: string) => {
      this.options.audit?.record({
        tool: "computer_act",
        threadId: scope.threadId,
        target: { app: appName },
        effect: "refused",
        code,
      });
      return text(
        [
          message,
          ...actions.map(
            (action, index) => `${actionLabel(action, index)}: not_delivered, retry safe`,
          ),
        ].join("\n"),
        true,
      );
    };
    let app: Admitted;
    try {
      app = owner
        ? await this.admitEntry(scope, owner.app, signal, { forActions: true })
        : await this.admit(scope, appName, signal, { launch, forActions: true });
    } catch (error) {
      if (error instanceof Refusal) return refuse(error.code, error.message);
      throw error;
    }
    const lease = this.lease;
    if (
      lease &&
      lease.threadId !== scope.threadId &&
      (lease.active > 0 || lease.until > this.now())
    )
      return refuse("busy", "Another chat is using the computer right now. Try again in a moment.");
    const held =
      lease?.threadId === scope.threadId
        ? lease
        : { threadId: scope.threadId, until: 0, active: 0 };
    this.lease = held;
    held.active += 1;

    // A text view that takes typed keys only gets its text as keys, after DJL focuses it in its
    // app and the engine confirms the focus. Never a button, list row or password field.
    // Read-only text areas are allowed on purpose: agent-desktop calls a text area read-only when
    // its value can't be written through accessibility, and that is exactly how a view that takes
    // only typed keys looks (DJL's keys-only test view reports "readonly"). A text area that is
    // truly not editable drops the keys.
    const elements = owner ? this.elements.get(owner.id) : undefined;
    const elementOf = (action: Action) =>
      action.ref !== undefined ? elements?.get(action.ref) : undefined;
    const keysOnly = actions.map((action) => {
      const element = elementOf(action);
      return (
        action.do === "type" &&
        !!element?.actions &&
        !element.actions.includes("TypeText") &&
        element.actions.includes("SetFocus") &&
        element.role === "textfield" &&
        !element.states?.includes("disabled")
      );
    });
    const keysRefusal = await (async (): Promise<[string, string] | undefined> => {
      if (!keysOnly.includes(true)) return undefined;
      if (
        actions.some(
          (_, index) => keysOnly[index] && elementOf(actions[index]!)?.states?.includes("secure"),
        )
      )
        return ["password_field", PASSWORD_MESSAGE];
      if (actions.some((action, index) => keysOnly[index] && /[\r\n]/.test(action.text ?? "")))
        return ["keys_only_newline", NEW_LINE_MESSAGE];
      const source = await (this.options.inputSource ?? currentInputSource)().catch(() => null);
      if (!source || !US_STYLE_INPUT_SOURCES.has(source))
        return [
          "keyboard_layout",
          `This view takes typed keys one by one, and the keyboard input source is ${source ?? "unknown"}, so the keys would type other text. Nothing was sent. DJL types key by key only with a US-style keyboard layout: ask the user to switch the input source (or to type this part), or use set_value where the element shows a value.`,
        ];
      return undefined;
    })();
    if (keysRefusal) {
      held.active -= 1;
      return refuse(...keysRefusal);
    }
    const keysFor = actions.map((action, index) =>
      keysOnly[index] ? (keystrokesFor(action.text ?? "") ?? null) : undefined,
    );
    if (keysFor.includes(null)) {
      held.active -= 1;
      return refuse("keys_only_text", KEYS_ONLY_TEXT_MESSAGE);
    }
    if (keysFor.some((keys) => keys && keys.length > MAX_KEYSTROKES)) {
      held.active -= 1;
      return refuse(
        "keys_only_text",
        `This view takes typed keys one by one in the background: at most ${MAX_KEYSTROKES} characters per type action. Nothing was sent; split the text into several type actions.`,
      );
    }
    const placed = this.placement(app, owner?.windowId);
    const lead =
      this.options.activity?.cursorShown() &&
      placed?.visible &&
      this.now() - placed.at < PLACEMENT_FRESH_MS
        ? CURSOR_LEAD_MS
        : 0;

    // As few agent-desktop batches as its 64-entry limit allows: one process for every action
    // and the fresh observation after them.
    const commands: Array<{ command: string; args: Record<string, unknown> }> = [];
    // The action each command reports to; a cursor lead reports progress only.
    const actionOf: number[] = [];
    const stepOf: number[] = [];
    // Each command's share of its batch's time budget.
    const costOf: number[] = [];
    // Focus commands the engine must confirm before any key goes out.
    const focusChecks = new Set<number>();
    for (const [index, action] of actions.entries()) {
      if (lead > 0 && action.ref !== undefined && elementOf(action)?.frame) {
        commands.push({ command: "wait", args: { ms: lead } });
        actionOf.push(-1);
        stepOf.push(index);
        costOf.push(1_000);
      }
      for (const [position, command] of commandsFor(
        action,
        owner,
        app,
        keysFor[index] ?? undefined,
      ).entries()) {
        if (position === 0 && keysFor[index]) focusChecks.add(commands.length);
        commands.push(command);
        actionOf.push(index);
        stepOf.push(index);
        costOf.push(
          position > 0
            ? keysFor[index]
              ? 250
              : 0
            : action.do === "wait"
              ? waitMs(action) + 2_000
              : action.do === "launch"
                ? 30_000
                : 10_000,
        );
      }
    }
    const observeTarget =
      owner?.byWindow && owner.windowId ? { window_id: owner.windowId } : { app: app.bundleId };
    const observe = args.observe !== false && !launch;
    if (observe) {
      commands.push({ command: "snapshot", args: snapshotArgs(observeTarget) });
      costOf.push(5_000);
    }

    const batchId = this.begin(
      scope,
      app,
      {
        ...(owner?.windowId ? { id: owner.windowId } : {}),
        ...(owner?.windowTitle ? { title: owner.windowTitle } : {}),
        ...(owner?.windowFrame ? { frame: owner.windowFrame } : {}),
      },
      actions.map((action) => activityAction(action, elementOf(action))),
    );
    const progress = batchProgress(actions.length, stepOf, actionOf, (index, phase) => {
      if (batchId) this.options.activity?.publish({ type: "action", batchId, index, phase });
    });
    const watched = !!batchId && !!this.options.activity?.watching();

    const started = performance.now();
    // Results by their index in `commands`.
    const results: Array<Record<string, unknown>> = [];
    // The first command of the batch in flight.
    let offset = 0;
    try {
      while (offset < commands.length) {
        const end = batchEnd(offset, commands.length, stepOf, focusChecks);
        const chunk = commands.slice(offset, end);
        const budgetMs = Math.min(
          120_000,
          5_000 + costOf.slice(offset, offset + chunk.length).reduce((sum, cost) => sum + cost, 0),
        );
        const unfollow = watched
          ? this.options.trace?.follow((index, event, ok) =>
              progress.step(index + offset, event, ok),
            )
          : undefined;
        let envelope: AgentDesktopEnvelope;
        try {
          envelope = await this.call(
            "desktop_batch",
            { commands_json: JSON.stringify(chunk), stop_on_error: true, timeout_ms: budgetMs },
            signal,
            budgetMs + 5_000,
          );
        } finally {
          unfollow?.();
          this.options.trace?.clear();
        }
        if (!envelope.ok) {
          // Refused as a whole before its first entry ran: it is the first action it holds that
          // was not delivered.
          const first = actionOf.findIndex((index, at) => at >= offset && index >= 0);
          results.push({ index: first < 0 ? offset : first, ok: false, error: envelope.error });
          break;
        }
        const own = (envelope.data as { results?: Array<Record<string, unknown>> }).results ?? [];
        for (const entry of own)
          results.push(Object.assign(entry, { index: Number(entry.index) + offset }));
        if (own.length < chunk.length || own.some((entry) => entry.ok !== true)) break;
        // Keys go only where the engine confirmed the focus.
        const check = end - 1;
        if (focusChecks.has(check)) {
          const focused = results.find((entry) => entry.index === check);
          const delivery = (focused?.data as { disposition?: { delivery?: string } } | undefined)
            ?.disposition?.delivery;
          if (delivery !== "delivered_verified") {
            if (focused)
              Object.assign(focused, {
                ok: false,
                error: {
                  code: "FOCUS_NOT_CONFIRMED",
                  message: FOCUS_NOT_CONFIRMED_MESSAGE,
                  disposition: { delivery: "not_delivered", retry: "safe" },
                },
              });
            break;
          }
        }
        offset = end;
      }
    } catch (error) {
      progress.fail();
      this.end(batchId, false);
      held.active -= 1;
      held.until = this.now() + LEASE_IDLE_MS;
      if (!(error instanceof ComputerEngineError)) throw error;
      const stopped = error.kind === "cancelled" || signal.aborted;
      const unknown = stopped || error.kind !== "not_installed";
      this.options.audit?.record({
        tool: "computer_act",
        threadId: scope.threadId,
        target: { app: app.name, ...(app.bundleId ? { bundleId: app.bundleId } : {}) },
        args: { actions: actions.length },
        effect: unknown ? "dispatched-unknown" : "not-dispatched",
        code: stopped ? "stopped" : error.kind,
        durationMs: Math.round(performance.now() - started),
      });
      const outcome = unknown ? "delivered_unverified, retry unsafe" : "not_delivered, retry safe";
      // Batches before the failed one finished: their actions keep their own outcomes, and
      // actions in later batches were never sent.
      const failedEnd = batchEnd(offset, commands.length, stepOf, focusChecks);
      const lines = actions.map((action, index) => {
        const label = actionLabel(action, index);
        const at = actionOf.flatMap((owner, command) => (owner === index ? [command] : []));
        if (at.every((command) => command >= failedEnd)) return `${label}: not run`;
        const own = results.filter((entry) => actionOf[Number(entry.index)] === index);
        if (at.every((command) => command < offset)) {
          if (action.do === "wait") return `${label}: done`;
          const done = outcomeOf(own);
          return `${label}: ${done.delivery}, retry ${done.retry}`;
        }
        // Keys already typed stay typed: say how many, so the agent continues instead of retyping.
        const sent = keysFor[index]
          ? own.filter(
              (entry) => entry.ok === true && commands[Number(entry.index)]?.command === "press",
            ).length
          : 0;
        return sent > 0
          ? `${label}: delivered_unverified, retry unsafe. The first ${sent} of ${(action.text ?? "").length} characters were typed; type only the rest, from character ${sent + 1}.`
          : `${label}: ${outcome}`;
      });
      return text([stopped ? "Stopped by the user." : error.message, ...lines].join("\n"), true);
    }
    const durationMs = Math.round(performance.now() - started);
    held.active -= 1;
    held.until = this.now() + LEASE_IDLE_MS;
    const lines: string[] = [];
    let failed = false;
    for (const [index, action] of actions.entries()) {
      const own = results.filter((entry) => actionOf[Number(entry.index)] === index);
      if (failed || own.length === 0) {
        lines.push(`${actionLabel(action, index)}: not run`);
        continue;
      }
      let outcome = outcomeOf(own);
      // Keys already typed stay typed: say how many, so the agent continues instead of retyping.
      const sent = keysFor[index]
        ? own.filter(
            (entry) => entry.ok === true && commands[Number(entry.index)]?.command === "press",
          ).length
        : 0;
      if (outcome.error && sent > 0) {
        const total = (action.text ?? "").length;
        outcome = {
          ...outcome,
          delivery: "delivered_unverified",
          retry: "unsafe",
          error: {
            code: outcome.error.code,
            message: `${outcome.error.message} The first ${sent} of ${total} characters were typed; type only the rest, from character ${sent + 1}.`,
          },
        };
      }
      failed = outcome.error !== undefined;
      progress.settle(index, !failed);
      this.options.audit?.record({
        tool: `computer_act.${action.do}`,
        threadId: scope.threadId,
        target: { app: app.name, ...(app.bundleId ? { bundleId: app.bundleId } : {}) },
        args:
          sent > 0
            ? { ...auditArgs(action), text: { chars: (action.text ?? "").length, sent } }
            : auditArgs(action),
        effect: outcome.error
          ? outcome.delivery === "not_delivered"
            ? "not-dispatched"
            : "error"
          : outcome.delivery === "delivered_verified"
            ? "verified"
            : "dispatched-unknown",
        ...(outcome.error ? { code: outcome.error.code } : {}),
        ...(outcome.engineMs !== undefined ? { engineMs: outcome.engineMs } : {}),
        durationMs,
      });
      const message = outcome.error
        ? ((sent === 0
            ? typingMessage(action, outcome.error.code, own, app, !!keysFor[index])
            : undefined) ?? outcome.error.message)
        : undefined;
      lines.push(
        action.do === "wait" && !outcome.error
          ? `${actionLabel(action, index)}: done`
          : `${actionLabel(action, index)}: ${outcome.delivery}, retry ${outcome.retry}${
              outcome.error ? ` (${outcome.error.code}: ${message})` : ""
            }`,
      );
    }
    this.end(batchId, !failed);
    if (launch && !failed) {
      // Check the app that really started: its own name and bundle id, before anything else.
      this.apps = undefined;
      const started = (await this.runningApps(signal)).find(
        (entry) => entry.bundleId && foldAppId(entry.bundleId) === foldAppId(app.bundleId),
      );
      if (started && this.blocked(started))
        return text([...lines, blockedRefusal(started.name).message].join("\n"), true);
    }
    if (!observe) return text(lines.join("\n"), failed);
    const observed = results.find((entry) => Number(entry.index) === commands.length - 1);
    let observation: string;
    try {
      observation =
        observed?.ok === true
          ? await this.render(
              scope,
              app,
              observed.data as Record<string, unknown>,
              "window_id" in observeTarget,
            )
          : (
              (
                await this.snapshot(
                  scope,
                  app,
                  owner?.windowId ? { window_id: owner.windowId } : observeTarget,
                  signal,
                )
              ).content[0] as { text: string }
            ).text;
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      observation = `Could not observe afterwards: ${error.message}`;
    }
    return text([...lines, "", observation].join("\n"), failed);
  }

  private async screenshot(
    scope: ComputerUseScope,
    args: Record<string, unknown>,
    signal: AbortSignal,
    read: { app?: Admitted },
  ): Promise<ComputerUseResult> {
    const window = str(args.window);
    const app = await this.target(scope, args, signal);
    read.app = app;
    return this.reading(scope, app, window ? { id: window } : {}, "screenshot", () =>
      this.capture(app, window, signal),
    );
  }

  private async capture(
    app: Admitted,
    window: string | undefined,
    signal: AbortSignal,
  ): Promise<ComputerUseResult> {
    const envelope = await this.call(
      "desktop_screenshot",
      window ? { window_id: window } : { app: app.bundleId },
      signal,
    );
    if (!envelope.ok) throw new Refusal(envelope.error.code, describeError(envelope.error));
    if (!envelope.image) throw new Refusal("no_image", "The screenshot was empty.");
    const image = await sharp(Buffer.from(envelope.image.data, "base64"))
      .resize({ width: 1280, height: 720, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return {
      content: [
        { type: "text", text: `${app.name} window, ${image.info.width}x${image.info.height}.` },
        { type: "image", data: image.data.toString("base64"), mimeType: "image/jpeg" },
      ],
      isError: false,
    };
  }
}

/** An engine error in DJL's terms: never agent-desktop's CLI flags such as --headed. */
function describeError(error: {
  readonly code: string;
  readonly message: string;
  readonly suggestion?: string;
  readonly details?: unknown;
}): string {
  if (error.code === "PERM_DENIED") return PERMISSION_MESSAGE;
  if (error.code === "POLICY_DENIED")
    return `${error.message}. It needs the app in front, which DJL never does; tell the user it can't be done in the background.`;
  const candidates = (error.details as { candidates?: unknown } | undefined)?.candidates;
  if (error.code === "AMBIGUOUS_TARGET" && Array.isArray(candidates))
    return `The app has several windows: ${candidates
      .map((raw) => raw as Record<string, unknown>)
      .map((window) => `[${String(window.id)}] ${quote(str(window.title) ?? "")}`)
      .join(", ")}. Observe one with window:"<id>".`;
  return `${error.message}${error.suggestion && !/--/.test(error.suggestion) ? ` ${error.suggestion}` : ""}`;
}

function blockedRefusal(name: string): Refusal {
  return new Refusal(
    "blocked_app",
    `${name} can't be used by agents: terminals, scripting and system apps, password managers and DJL are blocked. Don't retry.`,
  );
}

function actionLabel(action: Action, index: number): string {
  return `${index + 1} ${action.do}${action.ref ? ` ${action.ref}` : ""}`;
}

function snapshotArgs(target: Record<string, unknown>): Record<string, unknown> {
  // Element frames place DJL's cursor overlay; the agent's text never shows them.
  return { ...target, compact: true, include_bounds: true, timeout_ms: 3000 };
}

function waitMs(action: Action): number {
  return Math.min(Math.max(action.ms ?? 3000, 0), 15_000);
}

/** agent-desktop commands for one action: headless only, never a raise or the user's pointer. */
function commandsFor(
  action: Action,
  owner: SnapshotOwner | undefined,
  app: Admitted,
  keys?: readonly string[],
): Array<{ command: string; args: Record<string, unknown> }> {
  const ref_id = action.ref && owner ? qualify(owner, action.ref) : undefined;
  const target =
    owner?.byWindow && owner.windowId ? { window_id: owner.windowId } : { app: app.bundleId };
  switch (action.do) {
    case "click":
      return [{ command: "click", args: { ref_id } }];
    case "set_value":
      return [{ command: "set-value", args: { ref_id, value: action.text } }];
    case "type":
      // A view whose text can't be written through accessibility takes its keys, sent to its app
      // in the background once DJL has focused it there.
      if (keys)
        return [
          { command: "focus", args: { ref_id } },
          ...keys.map((combo) => ({ command: "press", args: { combo, ...target } })),
        ];
      // Keys reach only the element that holds its app's focus; focusing it stays inside that app.
      return [
        { command: "focus", args: { ref_id } },
        { command: "type", args: { ref_id, text: action.text } },
      ];
    case "press":
      return [
        ...(ref_id ? [{ command: "focus", args: { ref_id } }] : []),
        { command: "press", args: { combo: action.key, ...target } },
      ];
    case "scroll":
      return [
        {
          command: "scroll",
          args: { ref_id, direction: action.direction ?? "down", amount: action.amount ?? 3 },
        },
      ];
    case "select":
      return [{ command: "select", args: { ref_id, value: action.text } }];
    case "focus":
      return [{ command: "focus", args: { ref_id } }];
    case "launch":
      // Never `activate`: the app opens behind the user's windows, under the front guard.
      return [{ command: "launch", args: { app: app.bundleId } }];
    case "wait":
      return [
        action.text
          ? {
              command: "wait",
              args: { text: action.text, app: app.bundleId, timeout: waitMs(action) },
            }
          : { command: "wait", args: { ms: waitMs(action) } },
      ];
  }
}

/**
 * Where the engine batch starting at `start` ends: at most 64 entries, a focus the engine must
 * confirm in a batch of its own, and otherwise between actions rather than inside one.
 */
function batchEnd(
  start: number,
  length: number,
  stepOf: readonly number[],
  focusChecks: ReadonlySet<number>,
): number {
  const end = Math.min(start + MAX_BATCH_ENTRIES, length);
  // A focus the engine must confirm goes out on its own; keys follow once it is confirmed.
  if (focusChecks.has(start)) return start + 1;
  for (let index = start + 1; index < end; index++) if (focusChecks.has(index)) return index;
  if (end === length) return end;
  let boundary = end;
  while (boundary > start + 1 && stepOf[boundary] === stepOf[boundary - 1]) boundary--;
  // One action longer than a batch is split where the batch is full.
  return stepOf[boundary] === stepOf[boundary - 1] ? end : boundary;
}

const KEY_NAMES: Readonly<Record<string, string>> = {
  " ": "space",
  ",": "comma",
  ".": "period",
  "/": "slash",
  ";": "semicolon",
  "'": "quote",
  "[": "leftbracket",
  "]": "rightbracket",
  "\\": "backslash",
  "-": "minus",
  "=": "equal",
  "`": "grave",
};

/** Characters a US layout types with shift held, and the key that types them. */
const SHIFTED_KEYS: Readonly<Record<string, string>> = {
  "!": "1",
  "@": "2",
  "#": "3",
  $: "4",
  "%": "5",
  "^": "6",
  "&": "7",
  "*": "8",
  "(": "9",
  ")": "0",
  _: "minus",
  "+": "equal",
  "{": "leftbracket",
  "}": "rightbracket",
  "|": "backslash",
  ":": "semicolon",
  '"': "quote",
  "<": "comma",
  ">": "period",
  "?": "slash",
  "~": "grave",
};

/**
 * Text as US keys for a view that takes typed keys only: capitals and shifted symbols with
 * shift. Undefined when a character has no key (accents, emoji), would move focus (tab) or could
 * send or submit (a new line).
 */
export function keystrokesFor(text: string): string[] | undefined {
  const keys: string[] = [];
  for (const character of text) {
    if (/^[a-z0-9]$/.test(character)) keys.push(character);
    else if (/^[A-Z]$/.test(character)) keys.push(`shift+${character.toLowerCase()}`);
    else if (KEY_NAMES[character]) keys.push(KEY_NAMES[character]);
    else if (SHIFTED_KEYS[character]) keys.push(`shift+${SHIFTED_KEYS[character]}`);
    else return undefined;
  }
  return keys;
}

let inputSourceCache: { at: number; source: Promise<string | null> } | undefined;
/** The keyboard input source macOS types with now, read without any permission prompt. */
function currentInputSource(): Promise<string | null> {
  if (inputSourceCache && Date.now() - inputSourceCache.at < 10_000) return inputSourceCache.source;
  const source = new Promise<string | null>((resolve) => {
    try {
      execFile(
        "osascript",
        [
          "-l",
          "JavaScript",
          "-e",
          'ObjC.import("Carbon"); ObjC.castRefToObject($.TISGetInputSourceProperty($.TISCopyCurrentKeyboardInputSource(), $.kTISPropertyInputSourceID)).js',
        ],
        { timeout: 5_000 },
        (error, stdout) => resolve(error ? null : stdout.trim() || null),
      );
    } catch {
      resolve(null);
    }
  });
  inputSourceCache = { at: Date.now(), source };
  return source;
}

/** An action as the overlay and preview show it: typed text only as a length. */
function activityAction(action: Action, element: ElementInfo | undefined): AgentComputerAction {
  return {
    kind: action.do,
    ...(element?.frame ? { target: element.frame } : {}),
    ...(element?.label ? { label: element.label.slice(0, 120) } : {}),
    ...(action.text !== undefined ? { chars: action.text.length } : {}),
    ...(action.key ? { key: action.key.slice(0, 40) } : {}),
  };
}

/**
 * Turns engine steps into each action's start, dispatch and done or failed, once each and in
 * order. Without engine steps, `settle` reports the outcomes when the batch answers.
 */
function batchProgress(
  count: number,
  stepOf: readonly number[],
  actionOf: readonly number[],
  publish: (index: number, phase: "start" | "dispatch" | "done" | "failed") => void,
) {
  const state = Array.from({ length: count }, () => ({
    started: false,
    dispatched: false,
    ended: false,
  }));
  const last = new Map<number, number>();
  for (const [command, index] of stepOf.entries()) last.set(index, command);
  const start = (index: number) => {
    const entry = state[index]!;
    if (entry.started) return;
    entry.started = true;
    publish(index, "start");
  };
  const finish = (index: number, ok: boolean) => {
    const entry = state[index]!;
    if (entry.ended) return;
    start(index);
    entry.ended = true;
    publish(index, ok ? "done" : "failed");
  };
  return {
    step: ((command, event, ok) => {
      const index = stepOf[command];
      if (index === undefined) return;
      if (event === "start") start(index);
      else if (event === "dispatch" && actionOf[command] === index && !state[index]!.dispatched) {
        start(index);
        state[index]!.dispatched = true;
        publish(index, "dispatch");
      } else if (event === "end" && ok === false) finish(index, false);
      else if (event === "end" && last.get(index) === command) finish(index, true);
    }) satisfies BatchStep,
    settle: finish,
    fail: () => {
      for (const [index, entry] of state.entries())
        if (entry.started && !entry.ended) finish(index, false);
    },
  };
}

/** A typing failure in words the agent can act on, never the engine's own flags. */
function typingMessage(
  action: Action,
  code: string,
  entries: Array<Record<string, unknown>>,
  app: Admitted,
  keysOnly: boolean,
): string | undefined {
  if (action.do !== "type") return undefined;
  const failed = entries.find((entry) => entry.ok !== true)?.error as
    | { message?: unknown; details?: { check?: unknown } }
    | undefined;
  if (
    keysOnly &&
    (failed?.details?.check === "process_focus" || /focused element/i.test(String(failed?.message)))
  )
    return `${app.name} has no focused window to type into in the background, and DJL never brings apps forward. Ask the user to click into the document once, then try again.`;
  if (code === "POLICY_DENIED" || code === "ACTION_NOT_SUPPORTED") return NO_TEXT_MESSAGE;
  return undefined;
}

function rectOf(raw: unknown): AgentComputerRect | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { x, y, width, height } = raw as Record<string, unknown>;
  return [x, y, width, height].every((value) => typeof value === "number" && Number.isFinite(value))
    ? { x: x as number, y: y as number, width: width as number, height: height as number }
    : undefined;
}

/** Each ref's frame, label and the actions it takes, from an observation's tree. */
function collectElements(raw: unknown, into: Map<string, ElementInfo>): void {
  if (!raw || typeof raw !== "object") return;
  const node = raw as Record<string, unknown>;
  if (typeof node.ref_id === "string") {
    const frame = rectOf(node.bounds);
    const label = str(node.name) ?? str(node.description);
    const actions = Array.isArray(node.available_actions)
      ? node.available_actions.filter((entry): entry is string => typeof entry === "string")
      : undefined;
    const states = Array.isArray(node.states)
      ? node.states.filter((entry): entry is string => typeof entry === "string")
      : undefined;
    into.set(node.ref_id.replace(/^@[^:]+:/, ""), {
      ...(frame ? { frame } : {}),
      ...(label ? { label } : {}),
      ...(typeof node.role === "string" ? { role: node.role } : {}),
      ...(states ? { states } : {}),
      ...(actions ? { actions } : {}),
    });
  }
  if (Array.isArray(node.children)) for (const child of node.children) collectElements(child, into);
}

/** One action's batch entries as a delivery report; `engineMs` is the engine's own time on it. */
function outcomeOf(entries: Array<Record<string, unknown>>): Outcome {
  let engineMs: number | undefined;
  let outcome: Outcome = { delivery: "not_delivered", retry: "safe" };
  for (const entry of entries) {
    if (entry.ok !== true) {
      const error = (entry.error ?? {}) as Partial<AgentDesktopError>;
      const code = error.code ?? "ACTION_FAILED";
      return {
        delivery: error.disposition?.delivery ?? "not_delivered",
        retry: error.disposition?.retry ?? "safe",
        error: {
          code,
          message: describeError({ ...error, code, message: error.message ?? "failed" }),
        },
        ...(engineMs !== undefined ? { engineMs } : {}),
      };
    }
    const data = (entry.data ?? {}) as {
      disposition?: { delivery?: string; retry?: string };
      details?: { auto_wait?: { lease_hold_ms?: unknown } };
      elapsed_ms?: unknown;
    };
    const held = data.details?.auto_wait?.lease_hold_ms ?? data.elapsed_ms;
    if (typeof held === "number") engineMs = (engineMs ?? 0) + held;
    outcome = {
      delivery: data.disposition?.delivery ?? "delivered_unverified",
      retry: data.disposition?.retry ?? "unsafe",
    };
  }
  return { ...outcome, ...(engineMs !== undefined ? { engineMs } : {}) };
}

const BARE_REF = /^e\d+$/;

/** A bare ref bound to the snapshot it came from; anything else is refused. */
function qualify(owner: SnapshotOwner, ref: unknown): string {
  if (typeof ref !== "string" || !BARE_REF.test(ref))
    throw new Refusal("invalid_args", "A ref or root looks like e12, from the given snapshot.");
  return `@${owner.id}:${ref}`;
}

function parseActions(raw: unknown): Action[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20)
    throw new Refusal("invalid_args", "actions must hold 1 to 20 actions.");
  return raw.map((entry, index) => {
    const action = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const name = action.do as ActionName;
    const fail = (why: string) => {
      throw new Refusal("invalid_args", `Action ${index + 1}: ${why}`);
    };
    if (!ACTIONS.includes(name)) fail(`unknown action ${String(action.do)}.`);
    const ref = str(action.ref);
    if (ref && !BARE_REF.test(ref)) fail("ref looks like e12, from the given snapshot.");
    const needsRef = ["click", "set_value", "type", "scroll", "select", "focus"].includes(name);
    if (needsRef && !ref) fail(`${name} needs a ref.`);
    const value = typeof action.text === "string" ? action.text : undefined;
    if (["set_value", "type", "select"].includes(name) && value === undefined)
      fail(`${name} needs text.`);
    if (value !== undefined && value.length > 10_000) fail("text is too long.");
    const key = str(action.key);
    if (name === "press" && (!key || key.length > 40)) fail("press needs a key such as return.");
    const parsed = key ? parseKey(key) : undefined;
    if (key && !parsed)
      fail(
        "only shift, control and option may modify a key; ⌘ and other system shortcuts are not sent. Click the menu item's element instead.",
      );
    return {
      do: name,
      ...(ref ? { ref } : {}),
      ...(value !== undefined ? { text: value } : {}),
      ...(parsed ? { key: parsed } : {}),
      ...(typeof action.direction === "string" ? { direction: action.direction } : {}),
      ...(Number.isInteger(action.amount)
        ? { amount: Math.min(Math.max(Number(action.amount), 1), 50) }
        : {}),
      ...(Number.isInteger(action.ms) ? { ms: Number(action.ms) } : {}),
    };
  });
}

function auditArgs(action: Action): Record<string, unknown> {
  // Sizes only: typed text never reaches the log.
  return {
    ...(action.ref ? { ref: action.ref } : {}),
    ...(action.text !== undefined ? { text: { chars: action.text.length } } : {}),
    ...(action.key ? { key: action.key } : {}),
    ...(action.direction ? { direction: action.direction } : {}),
  };
}

/** One line per node worth showing: a ref, a label or a value. Wrappers only indent. */
function renderNode(raw: unknown, depth: number, lines: string[], isRoot = false): void {
  if (!raw || typeof raw !== "object") return;
  const node = raw as Record<string, unknown>;
  const children = Array.isArray(node.children) ? node.children : [];
  if (isRoot) {
    for (const child of children) renderNode(child, 0, lines);
    return;
  }
  const label = str(node.name) ?? str(node.description);
  const value = str(node.value);
  const ref = typeof node.ref_id === "string" ? node.ref_id.replace(/^@[^:]+:/, "") : undefined;
  const shown = ref !== undefined || label !== undefined || value !== undefined;
  if (shown) {
    const states = Array.isArray(node.states)
      ? node.states.filter((state) => typeof state === "string")
      : [];
    const more =
      typeof node.children_count === "number" && node.children_count > children.length
        ? `+${node.children_count - children.length} more`
        : undefined;
    lines.push(
      [
        `${"  ".repeat(depth)}${String(node.role ?? "element")}`,
        label ? quote(label) : undefined,
        value && value !== label ? `= ${quote(value)}` : undefined,
        ref ? `[${ref}]` : undefined,
        ...states,
        more,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
  for (const child of children) renderNode(child, shown ? depth + 1 : depth, lines);
}

const chromiumCache = new Map<string, Promise<boolean>>();
const hasRendererHelper = (names: string[]) =>
  names.some((name) => name.endsWith(" Helper (Renderer).app"));

/** Chromium-family apps (Chrome, Edge, Brave, Electron apps) ship a renderer helper app. */
export function detectChromium(pid: number, instance?: string): Promise<boolean> {
  // A pid is reused once its process exits; agent-desktop's instance id is not.
  const key = `${pid}:${instance ?? ""}`;
  let cached = chromiumCache.get(key);
  if (!cached) {
    if (chromiumCache.size >= 512) chromiumCache.clear();
    cached = new Promise<string>((resolve) => {
      // A process that may not start (sandboxed runs) only means "not detected".
      try {
        execFile("lsappinfo", ["info", "-only", "bundlepath", String(pid)], (error, stdout) =>
          resolve(error ? "" : stdout),
        );
      } catch {
        resolve("");
      }
    }).then(async (output) => {
      const bundle = /"LSBundlePath"="([^"]+\.app)"/.exec(output)?.[1];
      if (!bundle) return false;
      const frameworks = path.join(bundle, "Contents", "Frameworks");
      const entries = await readdir(frameworks).catch(() => [] as string[]);
      if (
        hasRendererHelper(entries) ||
        entries.includes("Electron Framework.framework") ||
        entries.includes("Chromium Embedded Framework.framework")
      )
        return true;
      for (const entry of entries.filter((name) => name.endsWith(" Framework.framework")))
        if (
          hasRendererHelper(
            await readdir(path.join(frameworks, entry, "Versions", "Current", "Helpers")).catch(
              () => [],
            ),
          )
        )
          return true;
      return false;
    });
    chromiumCache.set(key, cached);
  }
  return cached;
}
