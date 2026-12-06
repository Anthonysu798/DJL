// FILE: computerUse.ts
// Purpose: DJL's computer-use tools on the pinned agent-desktop engine. Four small MCP tools that
//          work in the background only, behind DJL's safety layer: one approval per app per chat,
//          apps that are never allowed, one acting chat at a time, Stop, and a timed audit log.

import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";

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
    "List open apps and their windows. Blocked apps (terminals, System Settings, password managers, DJL) can't be used.",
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
    },
    "read",
  ),
  tool(
    "computer_act",
    "Act in an app",
    "Run actions in order on one app in the background; stops at the first failure and returns a fresh observation. Each result has delivery (not_delivered, delivered_unverified, delivered_verified) and retry (safe, unsafe): repeat only when retry is safe. Prefer set_value for text fields; type focuses the element in its app and sends keys; press sends one key such as return (no ⌘ shortcuts). Chromium and Electron web content can't be driven here: use browser tools.",
    {
      snapshot: SNAPSHOT,
      app: { type: "string", description: "Target app when no snapshot" },
      actions: {
        type: "array",
        minItems: 1,
        maxItems: 20,
        items: {
          type: "object",
          properties: {
            do: { enum: ACTIONS },
            ref: { type: "string" },
            text: { type: "string" },
            key: { type: "string" },
            direction: { enum: ["up", "down", "left", "right"] },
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
  "app.djl.desktop",
];

export function isBlockedApp(app: { readonly name?: string; readonly bundleId?: string }): boolean {
  const name = (app.name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\.app$/, "");
  const bundle = (app.bundleId ?? "").trim().toLowerCase();
  return (
    // "1Password 7" and "DJL (Dev)" are editions of a blocked app; "DJL Notes" is another app.
    BLOCKED_NAMES.some(
      (blocked) => name === blocked || new RegExp(`^${blocked} ?[(\\d]`).test(name),
    ) ||
    (bundle !== "" && BLOCKED_BUNDLE_PREFIXES.some((prefix) => bundle.startsWith(prefix)))
  );
}

export interface ComputerEngine {
  call(
    tool: string,
    args: Record<string, unknown>,
    options?: { readonly signal?: AbortSignal; readonly timeoutMs?: number },
  ): Promise<AgentDesktopEnvelope>;
}

export interface ComputerUseScope {
  readonly threadId: string;
  /** Ask the user once whether this chat may use the app. */
  readonly approve: (
    app: { readonly name: string; readonly bundleId?: string },
    signal: AbortSignal,
  ) => Promise<boolean>;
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
  readonly foreground: boolean;
}
interface SnapshotOwner {
  readonly id: string;
  readonly threadId: string;
  readonly app: AppEntry;
  readonly windowId?: string;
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
const LEASE_IDLE_MS = 20_000;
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
  private readonly grants = new Map<string, Promise<boolean> | true>();
  private readonly snapshots = new Map<string, SnapshotOwner>();
  private lease: { threadId: string; until: number } | undefined;
  private readonly running = new Map<string, Set<AbortController>>();
  private readonly isChromium: (pid: number) => Promise<boolean>;

  constructor(
    private readonly options: {
      readonly engine: ComputerEngine;
      readonly audit?: { record(entry: Omit<ComputerAuditEntry, "ts">): void };
      /** DJL's own processes: never driven, even when they look like another app. */
      readonly selfPids?: readonly number[];
      readonly isChromium?: (pid: number) => Promise<boolean>;
      readonly now?: () => number;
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
    try {
      switch (name) {
        case "computer_apps":
          return await this.listApps(controller.signal);
        case "computer_observe":
          return await this.observe(scope, args, controller.signal);
        case "computer_act":
          return await this.act(scope, args, controller.signal);
        case "computer_screenshot":
          return await this.screenshot(scope, args, controller.signal);
        default:
          return text(`Unknown computer tool ${name}.`, true);
      }
    } catch (error) {
      if (error instanceof Refusal) return text(error.message, true);
      if (error instanceof ComputerEngineError || controller.signal.aborted)
        return text(
          controller.signal.aborted ? "Stopped by the user." : (error as Error).message,
          true,
        );
      throw error;
    } finally {
      signal?.removeEventListener("abort", abort);
      running.delete(controller);
    }
  }

  /** The user's Stop: cancel this chat's computer work now and free the computer. */
  stop(threadId: string): void {
    for (const controller of this.running.get(threadId) ?? []) controller.abort();
    if (this.lease?.threadId === threadId) this.lease = undefined;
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

  /** Resolves the app, refuses blocked and web apps, and asks the user once per chat. */
  private async admit(
    scope: ComputerUseScope,
    query: string,
    signal: AbortSignal,
    options: { readonly mayBeClosed?: boolean; readonly forActions?: boolean } = {},
  ): Promise<AppEntry> {
    const lower = query.toLowerCase();
    const app = (await this.runningApps(signal)).find(
      (entry) => entry.name.toLowerCase() === lower || entry.bundleId?.toLowerCase() === lower,
    );
    if (!app && !options.mayBeClosed)
      throw new Refusal("app_not_running", `${query} is not running. Launch it with computer_act.`);
    const target: AppEntry = app ?? { name: query, foreground: true };
    if (this.blocked(target))
      throw new Refusal(
        "blocked_app",
        `${target.name} can't be used by agents: terminals, System Settings, password managers and DJL are blocked. Don't retry.`,
      );
    if (options.forActions && target.pid !== undefined && (await this.isChromium(target.pid)))
      throw new Refusal("web_app", `${target.name} ${WEB_APP_MESSAGE}`);
    const key = `${scope.threadId}\n${(target.bundleId ?? target.name).toLowerCase()}`;
    let grant = this.grants.get(key);
    if (grant === undefined) {
      grant = scope
        .approve(
          { name: target.name, ...(target.bundleId ? { bundleId: target.bundleId } : {}) },
          signal,
        )
        .catch(() => false);
      this.grants.set(key, grant);
    }
    const granted = grant === true || (await grant);
    if (granted) this.grants.set(key, true);
    else if (this.grants.get(key) === grant) this.grants.delete(key);
    if (!granted)
      throw new Refusal(
        "approval_declined",
        `The user declined access to ${target.name} for this chat. Don't retry; ask the user what to do instead.`,
      );
    return target;
  }

  private owner(scope: ComputerUseScope, snapshot: unknown): SnapshotOwner {
    const owner = typeof snapshot === "string" ? this.snapshots.get(snapshot) : undefined;
    if (!owner || owner.threadId !== scope.threadId)
      throw new Refusal("unknown_snapshot", "Unknown snapshot. Observe the app again.");
    return owner;
  }

  private async listApps(signal: AbortSignal): Promise<ComputerUseResult> {
    this.apps = undefined;
    const apps = (await this.runningApps(signal)).filter((app) => app.foreground);
    const windows = (await this.data("desktop_list_windows", {}, signal)) as unknown[];
    const lines = await Promise.all(
      apps
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(async (app) => {
          const label = `${app.name}${app.bundleId ? ` (${app.bundleId})` : ""}`;
          if (this.blocked(app)) return `${label}: blocked`;
          if (app.pid !== undefined && (await this.isChromium(app.pid)))
            return `${label}: web app, use browser tools`;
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
  ): Promise<ComputerUseResult> {
    const root = str(args.root);
    if (root) {
      const owner = this.owner(scope, args.snapshot);
      return this.snapshot(
        scope,
        owner.app,
        { root: qualify(String(args.snapshot), root) },
        signal,
      );
    }
    const window = str(args.window);
    let appName = str(args.app);
    if (window) {
      const windows = (await this.data("desktop_list_windows", {}, signal)) as unknown[];
      const found = (Array.isArray(windows) ? windows : [])
        .map((raw) => raw as Record<string, unknown>)
        .find((entry) => entry.id === window);
      if (!found) throw new Refusal("unknown_window", `No window ${window}. Call computer_apps.`);
      appName = str(found.app_name);
    }
    if (!appName) throw new Refusal("invalid_args", "Give app or window.");
    const app = await this.admit(scope, appName, signal);
    return this.snapshot(
      scope,
      app,
      {
        ...(window ? { window_id: window } : { app: app.name }),
        ...(args.skeleton === true ? { skeleton: true } : {}),
      },
      signal,
    );
  }

  private async snapshot(
    scope: ComputerUseScope,
    app: AppEntry,
    target: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<ComputerUseResult> {
    const data = await this.data("desktop_snapshot", snapshotArgs(target), signal);
    return text(
      await this.render(scope, app, data as Record<string, unknown>, "window_id" in target),
    );
  }

  private async render(
    scope: ComputerUseScope,
    app: AppEntry,
    data: Record<string, unknown>,
    byWindow: boolean,
  ): Promise<string> {
    const id = String(data.snapshot_id ?? "");
    const window = (data.window ?? {}) as Record<string, unknown>;
    if (this.snapshots.size >= MAX_SNAPSHOTS)
      this.snapshots.delete(this.snapshots.keys().next().value!);
    this.snapshots.set(id, {
      id,
      threadId: scope.threadId,
      app,
      ...(str(window.id) ? { windowId: str(window.id)! } : {}),
      ...(byWindow ? { byWindow: true } : {}),
    });
    const web = app.pid !== undefined && (await this.isChromium(app.pid));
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
    let app: AppEntry;
    try {
      app = await this.admit(scope, appName, signal, {
        mayBeClosed: actions.some((action) => action.do === "launch"),
        forActions: true,
      });
    } catch (error) {
      if (error instanceof Refusal) return refuse(error.code, error.message);
      throw error;
    }
    const now = this.now();
    if (this.lease && this.lease.threadId !== scope.threadId && this.lease.until > now)
      return refuse("busy", "Another chat is using the computer right now. Try again in a moment.");
    this.lease = { threadId: scope.threadId, until: now + LEASE_IDLE_MS };

    // One agent-desktop batch: one process for every action and the fresh observation after them.
    const commands: Array<{ command: string; args: Record<string, unknown> }> = [];
    const actionOf: number[] = [];
    let budgetMs = 5_000;
    for (const [index, action] of actions.entries()) {
      for (const command of commandsFor(action, owner, app)) {
        commands.push(command);
        actionOf.push(index);
      }
      budgetMs +=
        action.do === "wait" ? waitMs(action) + 2_000 : action.do === "launch" ? 30_000 : 10_000;
    }
    const observeTarget =
      owner?.byWindow && owner.windowId ? { window_id: owner.windowId } : { app: app.name };
    const observe = args.observe !== false;
    if (observe) commands.push({ command: "snapshot", args: snapshotArgs(observeTarget) });
    budgetMs = Math.min(budgetMs, 120_000);

    const started = performance.now();
    let envelope: AgentDesktopEnvelope;
    try {
      envelope = await this.call(
        "desktop_batch",
        { commands_json: JSON.stringify(commands), stop_on_error: true, timeout_ms: budgetMs },
        signal,
        budgetMs + 5_000,
      );
    } catch (error) {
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
      return text(
        [
          stopped ? "Stopped by the user." : error.message,
          ...actions.map((action, index) => `${actionLabel(action, index)}: ${outcome}`),
        ].join("\n"),
        true,
      );
    }
    const durationMs = Math.round(performance.now() - started);
    if (this.lease?.threadId === scope.threadId) this.lease.until = this.now() + LEASE_IDLE_MS;
    // A batch refused before its first entry ran delivered nothing.
    const results: Array<Record<string, unknown>> = envelope.ok
      ? ((envelope.data as { results?: Array<Record<string, unknown>> }).results ?? [])
      : [{ index: 0, ok: false, error: envelope.error }];
    const lines: string[] = [];
    let failed = false;
    for (const [index, action] of actions.entries()) {
      const own = results.filter((entry) => actionOf[Number(entry.index)] === index);
      if (failed || own.length === 0) {
        lines.push(`${actionLabel(action, index)}: not run`);
        continue;
      }
      const outcome = outcomeOf(own);
      failed = outcome.error !== undefined;
      this.options.audit?.record({
        tool: `computer_act.${action.do}`,
        threadId: scope.threadId,
        target: { app: app.name, ...(app.bundleId ? { bundleId: app.bundleId } : {}) },
        args: auditArgs(action),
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
      lines.push(
        action.do === "wait" && !outcome.error
          ? `${actionLabel(action, index)}: done`
          : `${actionLabel(action, index)}: ${outcome.delivery}, retry ${outcome.retry}${
              outcome.error ? ` (${outcome.error.code}: ${outcome.error.message})` : ""
            }`,
      );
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
  ): Promise<ComputerUseResult> {
    const window = str(args.window);
    let appName = str(args.app);
    if (window) {
      const windows = (await this.data("desktop_list_windows", {}, signal)) as unknown[];
      appName = str(
        (Array.isArray(windows) ? windows : [])
          .map((raw) => raw as Record<string, unknown>)
          .find((entry) => entry.id === window)?.app_name,
      );
    }
    if (!appName) throw new Refusal("invalid_args", "Give app or window.");
    const app = await this.admit(scope, appName, signal);
    const envelope = await this.call(
      "desktop_screenshot",
      window ? { window_id: window } : { app: app.name },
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

function actionLabel(action: Action, index: number): string {
  return `${index + 1} ${action.do}${action.ref ? ` ${action.ref}` : ""}`;
}

function snapshotArgs(target: Record<string, unknown>): Record<string, unknown> {
  return { ...target, compact: true, timeout_ms: 3000 };
}

function waitMs(action: Action): number {
  return Math.min(Math.max(action.ms ?? 3000, 0), 15_000);
}

/** agent-desktop commands for one action: headless only, never a raise or the user's pointer. */
function commandsFor(
  action: Action,
  owner: SnapshotOwner | undefined,
  app: AppEntry,
): Array<{ command: string; args: Record<string, unknown> }> {
  const ref_id = action.ref && owner ? qualify(owner.id, action.ref) : undefined;
  switch (action.do) {
    case "click":
      return [{ command: "click", args: { ref_id } }];
    case "set_value":
      return [{ command: "set-value", args: { ref_id, value: action.text } }];
    case "type":
      // Keys reach only the element that holds its app's focus; focusing it stays inside that app.
      return [
        { command: "focus", args: { ref_id } },
        { command: "type", args: { ref_id, text: action.text } },
      ];
    case "press":
      return [
        ...(ref_id ? [{ command: "focus", args: { ref_id } }] : []),
        {
          command: "press",
          args: {
            combo: action.key,
            ...(owner?.byWindow && owner.windowId
              ? { window_id: owner.windowId }
              : { app: app.name }),
          },
        },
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
      return [{ command: "launch", args: { app: app.bundleId ?? app.name } }];
    case "wait":
      return [
        action.text
          ? { command: "wait", args: { text: action.text, app: app.name, timeout: waitMs(action) } }
          : { command: "wait", args: { ms: waitMs(action) } },
      ];
  }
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

function qualify(snapshot: string, ref: string): string {
  return ref.startsWith("@") ? ref : `@${snapshot}:${ref}`;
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
    if (ref && !/^(@s[a-z0-9]+:)?e\d+$/.test(ref)) fail("ref looks like e12.");
    const needsRef = ["click", "set_value", "type", "scroll", "select", "focus"].includes(name);
    if (needsRef && !ref) fail(`${name} needs a ref.`);
    const value = typeof action.text === "string" ? action.text : undefined;
    if (["set_value", "type", "select"].includes(name) && value === undefined)
      fail(`${name} needs text.`);
    if (value !== undefined && value.length > 10_000) fail("text is too long.");
    const key = str(action.key);
    if (name === "press" && (!key || key.length > 40)) fail("press needs a key such as return.");
    return {
      do: name,
      ...(ref ? { ref } : {}),
      ...(value !== undefined ? { text: value } : {}),
      ...(key ? { key } : {}),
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

const chromiumCache = new Map<number, Promise<boolean>>();
const hasRendererHelper = (names: string[]) =>
  names.some((name) => name.endsWith(" Helper (Renderer).app"));

/** Chromium-family apps (Chrome, Edge, Brave, Electron apps) ship a renderer helper app. */
export function detectChromium(pid: number): Promise<boolean> {
  let cached = chromiumCache.get(pid);
  if (!cached) {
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
    chromiumCache.set(pid, cached);
  }
  return cached;
}
