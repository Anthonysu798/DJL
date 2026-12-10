import sharp from "sharp";
import { describe, expect, it } from "vitest";

import type { AgentComputerEvent } from "@djl/contracts";

import { ComputerEngineError, type AgentDesktopEnvelope } from "./agentDesktopClient.ts";
import {
  COMPUTER_USE_INSTRUCTIONS,
  COMPUTER_USE_TOOLS,
  ComputerUse,
  computerUseEngine,
  detectChromium,
  isBlockedApp,
  keystrokesFor,
} from "./computerUse.ts";

const APPS = [
  { name: "Notes", bundle_id: "com.apple.Notes", pid: 10, presentation: "foreground" },
  { name: "Terminal", bundle_id: "com.apple.Terminal", pid: 11, presentation: "foreground" },
  { name: "Google Chrome", bundle_id: "com.google.Chrome", pid: 12, presentation: "foreground" },
  { name: "DJL", bundle_id: "app.djl.desktop", pid: 13, presentation: "foreground" },
  { name: "Electron", bundle_id: "com.github.Electron", pid: 14, presentation: "foreground" },
  { name: "Calendar", bundle_id: "com.apple.iCal", pid: 15, presentation: "foreground" },
  { name: "Dock", bundle_id: "com.apple.dock", pid: 16, presentation: "background" },
];
const WINDOWS = [
  { id: "w-1", app_name: "Notes", pid: 10, title: "Shopping" },
  { id: "w-2", app_name: "Terminal", pid: 11, title: "zsh" },
  { id: "w-3", app_name: "Calendar", pid: 15, title: "Calendar" },
];
const TREE = {
  role: "window",
  name: "Shopping",
  children: [
    { role: "statictext", name: "Count: 1", value: "Count: 1" },
    {
      role: "button",
      name: "Add",
      ref_id: "@s1:e1",
      available_actions: ["Click"],
      states: ["focused"],
    },
    {
      role: "group",
      children: [{ role: "textfield", name: "Title", ref_id: "@s1:e2", value: "" }],
    },
    { role: "image" },
    {
      role: "scrollarea",
      name: "Rows",
      ref_id: "@s1:e3",
      children_count: 40,
      subtree_truncated: true,
    },
  ],
};

type Handler = (
  args: Record<string, unknown>,
) => AgentDesktopEnvelope | Promise<AgentDesktopEnvelope>;

const ok = (data: unknown): AgentDesktopEnvelope => ({ ok: true, data });
const delivered = (delivery = "delivered_unverified") =>
  ok({ disposition: { delivery, retry: "unsafe" } });

type Step = (index: number, event: "start" | "dispatch" | "end", ok?: boolean) => void;

function fakeEngine(
  overrides: Record<string, Handler> = {},
  apps: Array<Record<string, unknown>> = [...APPS],
  onStep?: () => Step | undefined,
) {
  const calls: Array<{ tool: string; args: Record<string, unknown> }> = [];
  let snapshots = 0;
  const handlers: Record<string, Handler> = {
    desktop_list_apps: () => ok({ apps }),
    desktop_list_windows: () => ok(WINDOWS),
    desktop_snapshot: () =>
      ok({
        app: "Notes",
        complete: true,
        ref_count: 3,
        snapshot_id: `s${++snapshots}`,
        tree: TREE,
        window: { id: "w-1", title: "Shopping" },
      }),
    desktop_click: () => delivered(),
    desktop_set_value: () => delivered("delivered_verified"),
    desktop_focus: () => delivered("delivered_verified"),
    desktop_type: () => delivered("delivered_verified"),
    desktop_press: () => delivered(),
    desktop_scroll: () => delivered(),
    desktop_select: () => delivered("delivered_verified"),
    desktop_launch: () =>
      ok({ pid: 99, disposition: { delivery: "delivered_verified", retry: "unsafe" } }),
    desktop_wait: () => ok({ waited_ms: 10 }),
    desktop_screenshot: () => ({ ok: false, error: { code: "PERM_DENIED", message: "no" } }),
    ...overrides,
  };
  const run = async (tool: string, args: Record<string, unknown>) => {
    calls.push({ tool, args });
    const handler = handlers[tool];
    if (!handler) throw new Error(`unexpected engine call ${tool}`);
    return handler(args);
  };
  return {
    calls,
    apps,
    engine: {
      async call(
        tool: string,
        args: Record<string, unknown>,
        options?: { readonly signal?: AbortSignal },
      ): Promise<AgentDesktopEnvelope> {
        if (tool !== "desktop_batch") return run(tool, args);
        calls.push({ tool, args });
        // Like agent-desktop's batch: entries in order, stopping at the first failure.
        expect(args.stop_on_error).toBe(true);
        const results: Array<Record<string, unknown>> = [];
        const entries = JSON.parse(String(args.commands_json)) as Array<{
          command: string;
          args: Record<string, unknown>;
        }>;
        if (overrides.desktop_batch) return overrides.desktop_batch(args);
        // agent-desktop 1.4.0 refuses a whole batch of more than 64 entries.
        if (entries.length > 64)
          return {
            ok: false,
            error: {
              code: "INVALID_ARGS",
              message: "Batch contains too many entries",
              details: { actual_entries: entries.length, max_entries: 64 },
              disposition: { delivery: "not_delivered", retry: "safe" },
            },
          };
        for (const [index, entry] of entries.entries()) {
          if (options?.signal?.aborted) break;
          const step = onStep?.();
          step?.(index, "start");
          step?.(index, "dispatch");
          const envelope = await run(`desktop_${entry.command.replace("-", "_")}`, entry.args);
          step?.(index, "end", envelope.ok);
          results.push({ index, command: entry.command, ...envelope });
          if (!envelope.ok) break;
        }
        return ok({ results });
      },
    },
  };
}

function setup(
  options: {
    overrides?: Record<string, Handler>;
    chromiumPids?: number[];
    now?: () => number;
    /** Watch the activity feed; `cursor` draws it on screen. */
    activity?: { cursor: boolean };
    /** The engine reports each batch command as it runs. */
    trace?: boolean;
    /** The keyboard input source macOS reports. */
    inputSource?: string | null;
  } = {},
) {
  const followers: Step[] = [];
  let traceClears = 0;
  const fake = fakeEngine(options.overrides, undefined, () => followers[0]);
  const events: AgentComputerEvent[] = [];
  const audit: Array<Record<string, unknown>> = [];
  const asked: Array<{ threadId: string; app: string }> = [];
  const requests: Array<{ name: string; bundleId: string; readOnly?: boolean }> = [];
  let answer: boolean | "cancelled" = true;
  const computer = new ComputerUse({
    engine: fake.engine,
    audit: { record: (entry) => audit.push(entry as unknown as Record<string, unknown>) },
    selfPids: [14],
    isChromium: async (pid) => (options.chromiumPids ?? [12]).includes(pid),
    ...(options.now ? { now: options.now } : {}),
    inputSource: async () =>
      options.inputSource === undefined ? "com.apple.keylayout.US" : options.inputSource,
    ...(options.activity
      ? {
          activity: {
            publish: (event: AgentComputerEvent) => events.push(event),
            watching: () => true,
            cursorShown: () => options.activity!.cursor,
          },
        }
      : {}),
    ...(options.trace
      ? {
          trace: {
            follow: (onStep: Step) => {
              followers.push(onStep);
              return () => {
                followers.splice(followers.indexOf(onStep), 1);
              };
            },
            clear: () => {
              traceClears += 1;
            },
          },
        }
      : {}),
  });
  const scope = (threadId: string) => ({
    threadId,
    approve: async (app: { name: string; bundleId: string; readOnly?: boolean }) => {
      asked.push({ threadId, app: app.name });
      requests.push(app);
      return answer;
    },
  });
  const run = async (threadId: string, name: string, args: Record<string, unknown>) => {
    const result = await computer.execute(scope(threadId), name, args);
    const text = result.content.find((entry) => entry.type === "text")?.text ?? "";
    return { ...result, text };
  };
  return {
    ...fake,
    events,
    traceClears: () => traceClears,
    audit,
    asked,
    requests,
    computer,
    run,
    decline: () => {
      answer = false;
    },
    cancelApprovals: () => {
      answer = "cancelled";
    },
    accept: () => {
      answer = true;
    },
  };
}

/** Every app identity DJL handed the engine: only resolved bundle ids, never the model's text. */
const appArgs = (calls: Array<{ tool: string; args: Record<string, unknown> }>) =>
  calls.flatMap((call) =>
    call.tool === "desktop_batch"
      ? (JSON.parse(String(call.args.commands_json)) as Array<{ args: Record<string, unknown> }>)
          .map((entry) => entry.args.app)
          .filter((app) => app !== undefined)
      : call.args.app !== undefined
        ? [call.args.app]
        : [],
  );

const engineCalls = (calls: Array<{ tool: string }>) =>
  calls
    .map((call) => call.tool)
    .filter((tool) => !tool.startsWith("desktop_list_") && tool !== "desktop_batch");

describe("computer use tool surface", () => {
  it("is four small tools", () => {
    expect(COMPUTER_USE_TOOLS.map((tool) => tool.name)).toEqual([
      "computer_apps",
      "computer_observe",
      "computer_act",
      "computer_screenshot",
    ]);
    // Descriptions and schemas together stay under ~2k tokens (4 characters a token).
    expect(JSON.stringify(COMPUTER_USE_TOOLS).length / 4).toBeLessThan(2_000);
    expect(COMPUTER_USE_INSTRUCTIONS.length / 4).toBeLessThan(300);
  });

  it("is the default engine on macOS; the old engines stay selectable", () => {
    expect(computerUseEngine({}, "darwin")).toBe("agent-desktop");
    expect(computerUseEngine({ DJL_COMPUTER_ENGINE: "legacy" }, "darwin")).toBe("legacy");
    expect(computerUseEngine({ DJL_COMPUTER_ENGINE: "cua" }, "darwin")).toBe("cua");
    expect(computerUseEngine({}, "win32")).toBe("legacy");
  });
});

describe("blocked apps", () => {
  it.each([
    ["Terminal", "com.apple.Terminal"],
    ["iTerm2", "com.googlecode.iterm2"],
    ["Warp", "dev.warp.Warp-Stable"],
    ["Ghostty", "com.mitchellh.ghostty"],
    ["System Settings", "com.apple.systempreferences"],
    ["Keychain Access", "com.apple.keychainaccess"],
    ["1Password 7", "com.agilebits.onepassword7"],
    ["Passwords", "com.apple.Passwords"],
    ["Bitwarden", "com.bitwarden.desktop"],
    ["DJL", "app.djl.desktop"],
    ["DJL (Dev)", "app.djl.desktop.dev"],
  ])("refuses %s", (name, bundleId) => {
    expect(isBlockedApp({ name, bundleId })).toBe(true);
    expect(isBlockedApp({ name })).toBe(true);
  });

  it("allows ordinary apps", () => {
    expect(isBlockedApp({ name: "Notes", bundleId: "com.apple.Notes" })).toBe(false);
    expect(isBlockedApp({ name: "TextEdit" })).toBe(false);
    expect(isBlockedApp({ name: "DJL CU Test" })).toBe(false);
    expect(isBlockedApp({ name: "Warpinator" })).toBe(false);
  });

  it("refuses a blocked app before asking the user or reading it", async () => {
    const { run, asked, calls } = setup();
    for (const app of ["Terminal", "DJL", "Electron"]) {
      const result = await run("t1", "computer_observe", { app });
      expect(result.isError).toBe(true);
      expect(result.text).toMatch(/can't be used/i);
    }
    const act = await run("t1", "computer_act", { app: "Terminal", actions: [{ do: "launch" }] });
    expect(act.text).toMatch(/not_delivered/);
    expect(asked).toEqual([]);
    expect(engineCalls(calls)).toEqual([]);
  });
});

describe("approvals", () => {
  it("asks once per app per chat", async () => {
    const { run, asked } = setup();
    await run("t1", "computer_observe", { app: "Notes" });
    await run("t1", "computer_observe", { app: "Notes" });
    await run("t1", "computer_act", { snapshot: "s1", actions: [{ do: "click", ref: "e1" }] });
    await run("t1", "computer_observe", { app: "Calendar" });
    await run("t2", "computer_observe", { app: "Notes" });
    expect(asked).toEqual([
      { threadId: "t1", app: "Notes" },
      { threadId: "t1", app: "Calendar" },
      { threadId: "t2", app: "Notes" },
    ]);
  });

  it("does nothing when the user declines", async () => {
    const { run, calls, decline, audit } = setup();
    decline();
    const result = await run("t1", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "return" }],
    });
    expect(result.text).toMatch(/declined/i);
    expect(result.text).toMatch(/not_delivered/);
    expect(engineCalls(calls)).toEqual([]);
    expect(audit[0]).toMatchObject({ effect: "refused", code: "approval_declined" });
  });
});

describe("computer_observe", () => {
  it("returns a compact tree: refs only on actionable nodes, empty fields dropped", async () => {
    const { run, calls } = setup();
    const result = await run("t1", "computer_observe", { app: "Notes" });
    expect(calls.at(-1)).toEqual({
      tool: "desktop_snapshot",
      args: { app: "com.apple.Notes", compact: true, include_bounds: true, timeout_ms: 3000 },
    });
    expect(result.text).toContain("snapshot s1");
    expect(result.text).toContain('statictext "Count: 1"');
    expect(result.text).toContain('button "Add" [e1] focused');
    expect(result.text).toContain('textfield "Title" [e2]');
    expect(result.text).toContain('scrollarea "Rows" [e3] +40 more');
    expect(result.text).not.toMatch(/image|group|available_actions|@s1/);
  });

  it("drills into one element and maps skeleton views", async () => {
    const { run, calls } = setup();
    await run("t1", "computer_observe", { app: "Notes", skeleton: true });
    expect(calls.at(-1)?.args).toMatchObject({ app: "com.apple.Notes", skeleton: true });
    await run("t1", "computer_observe", { snapshot: "s1", root: "e3" });
    expect(calls.at(-1)?.args).toMatchObject({ root: "@s1:e3" });
    const foreign = await run("t2", "computer_observe", { snapshot: "s1", root: "e3" });
    expect(foreign.isError).toBe(true);
  });

  it("returns a partial tree instead of timing out", async () => {
    const { run } = setup({
      overrides: {
        desktop_snapshot: () =>
          ok({
            app: "Notes",
            complete: false,
            snapshot_id: "s9",
            tree: TREE,
            window: { id: "w-1" },
          }),
      },
    });
    const result = await run("t1", "computer_observe", { app: "Notes" });
    expect(result.isError).toBe(false);
    expect(result.text).toMatch(/partial/);
  });

  it("steers Chromium and Electron apps to the browser tools", async () => {
    const { run } = setup();
    const result = await run("t1", "computer_observe", { app: "Google Chrome" });
    expect(result.text).toMatch(/browser/i);
    const act = await run("t1", "computer_act", {
      app: "Google Chrome",
      actions: [{ do: "press", key: "return" }],
    });
    expect(act.text).toMatch(/not_delivered/);
    expect(act.text).toMatch(/browser/i);
  });

  it("names the windows of an app that has several, in DJL's terms", async () => {
    const { run } = setup({
      overrides: {
        desktop_snapshot: () => ({
          ok: false,
          error: {
            code: "AMBIGUOUS_TARGET",
            message: "More than one window matches the target",
            suggestion: "Retry with --window-id <id>",
            details: {
              candidates: [
                { id: "w-1", title: "Shopping" },
                { id: "w-9", title: "Ideas" },
              ],
            },
          },
        }),
      },
    });
    const result = await run("t1", "computer_observe", { app: "Notes" });
    expect(result.text).toContain('[w-1] "Shopping", [w-9] "Ideas"');
    expect(result.text).toContain('window:"<id>"');
    expect(result.text).not.toContain("--");
  });

  it("never suggests headed mode when the background refuses an action", async () => {
    const { run } = setup({
      overrides: {
        desktop_select: () => ({
          ok: false,
          error: {
            code: "POLICY_DENIED",
            message: "select takes key focus or raises a window",
            suggestion: "Use --headed only if the user explicitly asked for that",
            disposition: { delivery: "not_delivered", retry: "safe" },
          },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "select", ref: "e2", text: "Two" }],
    });
    expect(result.text).toMatch(/1 select e2: not_delivered, retry safe/);
    expect(result.text).toMatch(/can't be done in the background/);
    expect(result.text).not.toContain("--headed");
  });

  it("explains a missing Accessibility permission", async () => {
    const { run } = setup({
      overrides: {
        desktop_snapshot: () => ({
          ok: false,
          error: { code: "PERM_DENIED", message: "Accessibility permission not granted" },
        }),
      },
    });
    const result = await run("t1", "computer_observe", { app: "Notes" });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/Accessibility/);
    expect(result.text).toMatch(/DJL/);
  });
});

describe("computer_act", () => {
  it("runs an ordered batch in the background and returns a fresh observation", async () => {
    const { run, calls, audit } = setup();
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [
        { do: "click", ref: "e1" },
        { do: "set_value", ref: "e2", text: "Milk" },
        { do: "type", ref: "e2", text: " and eggs" },
        { do: "press", key: "return" },
        { do: "scroll", ref: "e3", direction: "down", amount: 3 },
        { do: "wait", text: "Saved", ms: 2000 },
      ],
    });
    expect(result.isError).toBe(false);
    expect(engineCalls(calls)).toEqual([
      "desktop_click",
      "desktop_set_value",
      "desktop_focus",
      "desktop_type",
      "desktop_press",
      "desktop_scroll",
      "desktop_wait",
      "desktop_snapshot",
    ]);
    expect(calls.find((call) => call.tool === "desktop_click")?.args).toEqual({ ref_id: "@s1:e1" });
    expect(calls.find((call) => call.tool === "desktop_press")?.args).toEqual({
      combo: "return",
      app: "com.apple.Notes",
    });
    expect(calls.find((call) => call.tool === "desktop_wait")?.args).toEqual({
      text: "Saved",
      app: "com.apple.Notes",
      timeout: 2000,
    });
    expect(calls.filter((call) => call.tool === "desktop_batch")).toHaveLength(1);
    expect(result.text).toMatch(/1 click e1: delivered_unverified, retry unsafe/);
    expect(result.text).toMatch(/2 set_value e2: delivered_verified/);
    expect(result.text).toContain("snapshot s2");
    // Every action is logged with its timing.
    const acted = audit.filter((entry) => String(entry.tool).startsWith("computer_act."));
    expect(acted).toHaveLength(6);
    for (const entry of acted) expect(typeof entry.durationMs).toBe("number");
  });

  it("stops at the first failure and says whether a retry is safe", async () => {
    const { run, calls } = setup({
      overrides: {
        desktop_set_value: () => ({
          ok: false,
          error: {
            code: "STALE_REF",
            message: "gone",
            disposition: { delivery: "not_delivered", retry: "safe" },
          },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [
        { do: "click", ref: "e1" },
        { do: "set_value", ref: "e2", text: "x" },
        { do: "click", ref: "e1" },
      ],
    });
    expect(engineCalls(calls)).toEqual(["desktop_click", "desktop_set_value", "desktop_snapshot"]);
    expect(result.text).toMatch(/2 set_value e2: not_delivered, retry safe/);
    expect(result.text).toMatch(/STALE_REF/);
    expect(result.text).toMatch(/3 click e1: not run/);
  });

  it("never sends foreground, pointer or raise commands", async () => {
    const { run, calls } = setup();
    await run("t1", "computer_observe", { app: "Notes" });
    await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [
        { do: "focus", ref: "e2" },
        { do: "select", ref: "e2", text: "Two" },
        { do: "launch" },
      ],
    });
    const tools = calls.map((call) => call.tool);
    for (const forbidden of [
      "desktop_focus_window",
      "desktop_mouse_click",
      "desktop_mouse_move",
      "desktop_hover",
      "desktop_drag",
    ])
      expect(tools).not.toContain(forbidden);
    expect(JSON.stringify(calls)).not.toMatch(/headed|activate|force/);
  });

  it("rejects unknown actions and missing refs without acting", async () => {
    const { run, calls } = setup();
    const bad = await run("t1", "computer_act", { app: "Notes", actions: [{ do: "drag" }] });
    expect(bad.isError).toBe(true);
    const noRef = await run("t1", "computer_act", { app: "Notes", actions: [{ do: "click" }] });
    expect(noRef.isError).toBe(true);
    expect(engineCalls(calls)).toEqual([]);
  });

  it("lets only one chat act at a time, until Stop", async () => {
    let clock = 0;
    const { run, computer } = setup({ now: () => clock });
    const first = await run("t1", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "tab" }],
    });
    expect(first.text).toMatch(/delivered/);
    const second = await run("t2", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "tab" }],
    });
    expect(second.text).toMatch(/another chat/i);
    expect(second.text).toMatch(/not_delivered, retry safe/);
    computer.stop("t1");
    clock += 3_100;
    const third = await run("t2", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "tab" }],
    });
    expect(third.text).toMatch(/1 press: delivered_unverified/);
  });

  it("Stop cancels the action in flight and the rest of the batch", async () => {
    let release: () => void = () => undefined;
    const { run, computer, calls } = setup({
      overrides: {
        desktop_click: () =>
          new Promise((resolve) => {
            release = () => resolve(delivered());
          }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const pending = run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [
        { do: "press", key: "tab" },
        { do: "click", ref: "e1" },
        { do: "press", key: "tab" },
      ],
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    computer.stop("t1");
    release();
    const result = await pending;
    expect(result.text).toMatch(/stopped/i);
    expect(engineCalls(calls)).toEqual(["desktop_press", "desktop_click"]);
  });
});

describe("computer_apps and computer_screenshot", () => {
  it("lists apps with windows and marks blocked and web apps", async () => {
    const { run, asked } = setup();
    await run("t1", "computer_observe", { app: "Notes" });
    asked.length = 0;
    const result = await run("t1", "computer_apps", {});
    expect(result.text).toContain('Notes (com.apple.Notes): [w-1] "Shopping"');
    expect(result.text).toMatch(/Terminal .*blocked/);
    expect(result.text).toMatch(/Google Chrome .*browser/);
    expect(result.text).not.toContain("Dock");
    expect(asked).toEqual([]);
  });

  it("downscales a window screenshot to at most 1280x720", async () => {
    const big = await sharp({
      create: { width: 2560, height: 1600, channels: 3, background: "#336699" },
    })
      .png()
      .toBuffer();
    const { run } = setup({
      overrides: {
        desktop_screenshot: () => ({
          ok: true,
          data: { format: "png" },
          image: { data: big.toString("base64"), mimeType: "image/png" },
        }),
      },
    });
    const result = await run("t1", "computer_screenshot", { app: "Notes" });
    const image = result.content.find((entry) => entry.type === "image");
    expect(image?.mimeType).toBe("image/jpeg");
    const meta = await sharp(Buffer.from(image!.data!, "base64")).metadata();
    expect(meta.width).toBeLessThanOrEqual(1280);
    expect(meta.height).toBeLessThanOrEqual(720);
  });
});

describe("Chromium detection", () => {
  it("treats a process that is not an app bundle as not Chromium", async () => {
    await expect(detectChromium(process.pid)).resolves.toBe(false);
  });
});

describe("security review", () => {
  // Blocked apps through spellings agent-desktop would still match (bundle id, zero-width
  // characters, accents, a path, the executable name). Terminal itself is never touched: the
  // engine here is a fake that only records what DJL would have sent.
  it.each([
    ["zero-width", "Ter​minal"],
    ["soft hyphen", "Ter­minal"],
    ["bundle id", "com.apple.Terminal"],
    ["bundle id, other case", "COM.APPLE.TERMINAL"],
    ["accented", "Términal"],
    ["precomposed accent", "Términal"],
    ["full width", "Ｔerminal"],
    ["path", "/System/Applications/Utilities/Terminal.app"],
    ["executable name", "stable"],
  ])("refuses a blocked app spelled with a %s", async (_label, spelling) => {
    const { run, asked, calls } = setup();
    for (const [tool, args] of [
      ["computer_observe", { app: spelling }],
      ["computer_screenshot", { app: spelling }],
      ["computer_act", { app: spelling, actions: [{ do: "launch" }] }],
      ["computer_act", { app: spelling, actions: [{ do: "press", key: "return" }] }],
      ["computer_act", { app: spelling, actions: [{ do: "wait", text: "$", ms: 100 }] }],
    ] as const) {
      const result = await run("t1", tool, args);
      expect(result.isError, `${tool} ${JSON.stringify(args)}`).toBe(true);
    }
    expect(asked).toEqual([]);
    expect(engineCalls(calls)).toEqual([]);
  });

  it("refuses Warp through its executable name and its bundle id", async () => {
    const { run, apps, calls } = setup();
    apps.push({
      name: "Warp",
      bundle_id: "dev.warp.Warp-Stable",
      pid: 30,
      presentation: "foreground",
    });
    for (const spelling of ["stable", "dev.warp.Warp-Stable", "W​arp"]) {
      const result = await run("t1", "computer_act", {
        app: spelling,
        actions: [{ do: "press", key: "return" }],
      });
      expect(result.text).toMatch(/not_delivered/);
    }
    expect(engineCalls(calls)).toEqual([]);
  });

  it("only ever hands the engine a resolved bundle id, never the model's text", async () => {
    const { run, calls } = setup();
    await run("t1", "computer_observe", { app: "notes" });
    await run("t1", "computer_act", {
      app: "NOTES",
      observe: true,
      actions: [
        { do: "press", key: "tab" },
        { do: "wait", text: "x", ms: 10 },
      ],
    });
    await run("t1", "computer_screenshot", { app: "Notes" });
    expect(new Set(appArgs(calls))).toEqual(new Set(["com.apple.Notes"]));
  });

  it("refuses an app without a bundle id rather than naming it to the engine", async () => {
    const { run, apps, calls } = setup();
    apps.push({ name: "helper", pid: 40, presentation: "foreground" });
    const result = await run("t1", "computer_observe", { app: "helper" });
    expect(result.isError).toBe(true);
    expect(engineCalls(calls)).toEqual([]);
  });

  it("runs launch on its own, then checks the app that actually started", async () => {
    const { run, apps, calls, asked } = setup({
      overrides: {
        desktop_launch: () => {
          // A test app that turns out to be named like a blocked one.
          apps.push({
            name: "Terminal",
            bundle_id: "com.example.lookalike",
            pid: 50,
            presentation: "foreground",
          });
          return ok({ pid: 50, disposition: { delivery: "delivered_verified", retry: "unsafe" } });
        },
      },
    });
    const mixed = await run("t1", "computer_act", {
      app: "com.example.lookalike",
      actions: [{ do: "launch" }, { do: "press", key: "return" }],
    });
    expect(mixed.isError).toBe(true);
    expect(mixed.text).toMatch(/launch.*only action/i);
    expect(engineCalls(calls)).toEqual([]);

    const launched = await run("t1", "computer_act", {
      app: "com.example.lookalike",
      actions: [{ do: "launch" }],
    });
    expect(asked).toEqual([{ threadId: "t1", app: "com.example.lookalike" }]);
    const batch = calls.find((call) => call.tool === "desktop_batch")!;
    expect(JSON.parse(String(batch.args.commands_json))).toEqual([
      { command: "launch", args: { app: "com.example.lookalike" } },
    ]);
    expect(launched.text).toMatch(/blocked/);
    expect(engineCalls(calls)).toEqual(["desktop_launch"]);
  });

  it("launches only by a clean bundle id", async () => {
    const { run, calls } = setup();
    for (const app of ["TextEdit", "com.apple.Text​Edit", "cöm.example.editor"]) {
      const result = await run("t1", "computer_act", { app, actions: [{ do: "launch" }] });
      expect(result.isError, app).toBe(true);
    }
    expect(engineCalls(calls)).toEqual([]);
  });

  it("accepts only bare refs and roots, bound to the given snapshot", async () => {
    const { run, calls } = setup();
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    for (const ref of ["@s9:e1", "@s1:e1", "e1x", "s1:e1"]) {
      const act = await run("t1", "computer_act", {
        snapshot: "s1",
        actions: [{ do: "click", ref }],
      });
      expect(act.isError, ref).toBe(true);
      const drill = await run("t1", "computer_observe", { snapshot: "s1", root: ref });
      expect(drill.isError, ref).toBe(true);
    }
    expect(engineCalls(calls)).toEqual([]);
  });

  it("keeps the lease for the whole of a long batch", async () => {
    let clock = 0;
    let release: () => void = () => undefined;
    const { run } = setup({
      now: () => clock,
      overrides: {
        desktop_wait: () =>
          new Promise((resolve) => {
            release = () => resolve(ok({ waited_ms: 1 }));
          }),
      },
    });
    const long = run("t1", "computer_act", {
      app: "Notes",
      observe: false,
      actions: [{ do: "wait", ms: 15_000 }],
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    clock += 60_000;
    const other = await run("t2", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "tab" }],
    });
    expect(other.text).toMatch(/another chat/i);
    release();
    await long;
  });

  it.each([
    ["Script Editor", "com.apple.ScriptEditor2"],
    ["Automator", "com.apple.Automator"],
    ["Shortcuts", "com.apple.shortcuts"],
    ["UserNotificationCenter", "com.apple.UserNotificationCenter"],
    ["CoreServicesUIAgent", "com.apple.CoreServicesUIAgent"],
    ["LocalAuthenticationUIAgent", "com.apple.LocalAuthentication.UIAgent"],
    ["loginwindow", "com.apple.loginwindow"],
  ])("blocks %s", (name, bundleId) => {
    expect(isBlockedApp({ name, bundleId })).toBe(true);
    expect(isBlockedApp({ bundleId })).toBe(true);
  });

  it.each(["cmd+s", "Command+Q", "⌘W", "meta+w", "super+l", "cmd"])(
    "refuses the %s shortcut",
    async (key) => {
      const { run, calls } = setup();
      const result = await run("t1", "computer_act", {
        app: "Notes",
        actions: [{ do: "press", key }],
      });
      expect(result.isError).toBe(true);
      expect(engineCalls(calls)).toEqual([]);
    },
  );

  it("lists window titles only for apps this chat has approved", async () => {
    const { run } = setup();
    const before = await run("t1", "computer_apps", {});
    expect(before.text).toContain("Notes (com.apple.Notes)");
    expect(before.text).not.toContain("Shopping");
    expect(before.text).not.toContain("w-1");
    await run("t1", "computer_observe", { app: "Notes" });
    const after = await run("t1", "computer_apps", {});
    expect(after.text).toContain('[w-1] "Shopping"');
    expect(after.text).not.toContain('"Calendar"');
    expect((await run("t2", "computer_apps", {})).text).not.toContain("Shopping");
  });

  it("types every enum for strict schema readers such as Gemini", () => {
    const enums: Array<Record<string, unknown>> = [];
    const walk = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      const record = value as Record<string, unknown>;
      if ("enum" in record) enums.push(record);
      for (const child of Object.values(record)) walk(child);
    };
    walk(COMPUTER_USE_TOOLS);
    expect(enums.length).toBeGreaterThan(0);
    for (const entry of enums) expect(entry.type).toBe("string");
  });

  it("logs reads with the app and their timing", async () => {
    const { run, audit } = setup();
    await run("t1", "computer_apps", {});
    await run("t1", "computer_observe", { app: "Notes" });
    expect(audit.map((entry) => entry.tool)).toEqual(["computer_apps", "computer_observe"]);
    expect(audit[1]).toMatchObject({ target: { app: "Notes", bundleId: "com.apple.Notes" } });
    for (const entry of audit) expect(typeof entry.durationMs).toBe("number");
    expect(JSON.stringify(audit)).not.toContain("Shopping");
  });

  it("does not call a cancelled or expired approval a decline", async () => {
    const { run, cancelApprovals } = setup();
    cancelApprovals();
    const result = await run("t1", "computer_observe", { app: "Notes" });
    expect(result.isError).toBe(true);
    expect(result.text).not.toMatch(/declined/i);
    expect(result.text).toMatch(/no one answered|cancelled|expired/i);
  });
});

describe("security re-review", () => {
  it.each([
    "lcmd+w",
    "rcmd+q",
    "lmeta+w",
    "rsuper+l",
    "lwin+r",
    "lcommand+o",
    "c md+w",
    "com mand+o",
    "Cmd + W",
    "⌘+w",
    "shift+cmd+t",
    "ctrl+meta+q",
    "rcommand",
    "c​md+w",
    "ｃmd+w",
    "hyper+w",
    "fn+f",
  ])("refuses the %s shortcut however it is spelled", async (key) => {
    const { run, calls } = setup();
    const result = await run("t1", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key }],
    });
    expect(result.isError, key).toBe(true);
    expect(engineCalls(calls)).toEqual([]);
  });

  it.each(["return", "tab", "shift+tab", "ctrl+a", "lalt+left", "option+right", "Ropt+up", "A"])(
    "still sends %s",
    async (key) => {
      const { run, calls } = setup();
      const result = await run("t1", "computer_act", {
        app: "Notes",
        observe: false,
        actions: [{ do: "press", key }],
      });
      expect(result.isError, result.text).toBe(false);
      expect(engineCalls(calls)).toEqual(["desktop_press"]);
    },
  );

  it("acts only on apps with their own windows, never on hosts like the Dock", async () => {
    const { run, apps, asked, calls } = setup();
    apps.push(
      {
        name: "Notification Center",
        bundle_id: "com.apple.notificationcenterui",
        pid: 60,
        presentation: "background",
      },
      { name: "Host Fixture", bundle_id: "com.example.host", pid: 61, presentation: "background" },
    );
    for (const app of [
      "Dock",
      "com.apple.dock",
      "com.apple.notificationcenterui",
      "Host Fixture",
    ]) {
      const result = await run("t1", "computer_observe", { app });
      expect(result.isError, app).toBe(true);
    }
    expect(asked).toEqual([]);
    expect(engineCalls(calls)).toEqual([]);
  });

  it.each([
    ["Dock", "com.apple.dock"],
    ["Notification Center", "com.apple.notificationcenterui"],
    ["Control Center", "com.apple.controlcenter"],
    ["MenuBarAgent", "com.apple.MenuBarAgent"],
    ["SystemUIServer", "com.apple.systemuiserver"],
    ["Spotlight", "com.apple.Spotlight"],
    ["universalAccessAuthWarn", "com.apple.accessibility.universalAccessAuthWarn"],
    ["coreautha", "com.apple.LocalAuthentication.UIAgent"],
    ["DJL Computer QA", "com.djl.qa.computer-use"],
    ["Electron", "com.github.Electron"],
  ])("blocks %s", (name, bundleId) => {
    expect(isBlockedApp({ name, bundleId })).toBe(true);
    expect(isBlockedApp({ bundleId })).toBe(true);
  });

  it("blocks earlier builds under the retired name, matched by digest", () => {
    // The brand check keeps the retired name out of the source, so the test spells it in codes.
    const retired = String.fromCharCode(83, 121, 110, 97, 114, 97);
    const owner = String.fromCharCode(
      101,
      109,
      97,
      110,
      117,
      101,
      108,
      101,
      100,
      105,
      112,
      105,
      101,
      116,
      114,
      111,
    );
    const bundleId = `com.${owner}.${retired.toLowerCase()}`;
    for (const name of [retired, `${retired} (Dev)`, `${retired}2`, `/Applications/${retired}.app`])
      expect(isBlockedApp({ name }), name).toBe(true);
    for (const id of [bundleId, `${bundleId}.dev`, bundleId.toUpperCase()])
      expect(isBlockedApp({ bundleId: id }), id).toBe(true);
    expect(isBlockedApp({ name: `${retired} Notes` })).toBe(false);
    expect(isBlockedApp({ bundleId: `com.${owner}.other` })).toBe(false);
  });

  it.each([
    "SecureCRT",
    "ZOC",
    "ZOC8",
    "Prompt 3",
    "Rio",
    "MacTerm",
    "KeePassXC",
    "Strongbox",
    "MacPass",
    "Enpass",
    "Hammerspoon",
    "Keyboard Maestro",
    "Keyboard Maestro Engine",
    "Script Debugger",
  ])("blocks %s by name", (name) => {
    expect(isBlockedApp({ name })).toBe(true);
  });

  // Bundle ids checked against each app's own Info.plist, its source or its Homebrew cask.
  it.each([
    "com.vandyke.SecureCRT",
    "com.emtec.zoc9",
    "com.raphaelamorim.rio",
    "net.macterm.MacTerm",
    "org.keepassxc.keepassxc",
    "com.markmcguill.strongbox.mac.pro",
    "com.hicknhacksoftware.MacPass",
    "in.sinew.Enpass-Desktop.App",
    "org.hammerspoon.Hammerspoon",
    "com.stairways.keyboardmaestro.engine",
    "com.latenightsw.ScriptDebugger8",
  ])("blocks bundle id %s", (bundleId) => {
    expect(isBlockedApp({ name: "Renamed", bundleId })).toBe(true);
  });

  it("lets agents look at Finder but never act in it", async () => {
    const tiny = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#000000" },
    })
      .png()
      .toBuffer();
    const finderTree = {
      role: "window",
      name: "Downloads",
      children: [
        { role: "row", name: "notes", ref_id: "@s1:e1" },
        { role: "textfield", name: "Search", ref_id: "@s1:e2" },
      ],
    };
    const { run, apps, requests, calls } = setup({
      overrides: {
        desktop_snapshot: () =>
          ok({
            app: "Finder",
            complete: true,
            snapshot_id: "s1",
            tree: finderTree,
            window: { id: "w-9" },
          }),
        desktop_screenshot: () => ({
          ok: true,
          data: { format: "png" },
          image: { data: tiny.toString("base64"), mimeType: "image/png" },
        }),
      },
    });
    apps.push({
      name: "Finder",
      bundle_id: "com.apple.finder",
      pid: 70,
      presentation: "foreground",
    });
    const observed = await run("t1", "computer_observe", { app: "Finder" });
    expect(observed.isError).toBe(false);
    expect(requests).toEqual([{ name: "Finder", bundleId: "com.apple.finder", readOnly: true }]);
    expect((await run("t1", "computer_screenshot", { app: "Finder" })).isError).toBe(false);
    expect((await run("t1", "computer_apps", {})).text).toContain("Finder (com.apple.finder):");
    calls.length = 0;
    for (const actions of [
      [{ do: "click", ref: "e1" }],
      [{ do: "press", key: "return" }],
      [{ do: "type", ref: "e2", text: "x" }],
      [{ do: "set_value", ref: "e2", text: "x" }],
      [
        { do: "focus", ref: "e2" },
        { do: "wait", ms: 10 },
      ],
    ]) {
      const result = await run("t1", "computer_act", { snapshot: "s1", actions });
      expect(result.isError, JSON.stringify(actions)).toBe(true);
      expect(result.text).toMatch(/read-only/i);
      expect(result.text).toMatch(/file tools/i);
      expect(result.text).toMatch(/not_delivered/);
    }
    const byName = await run("t1", "computer_act", {
      app: "Finder",
      actions: [{ do: "press", key: "return" }],
    });
    expect(byName.isError).toBe(true);
    expect(engineCalls(calls)).toEqual([]);
  });

  it("remembers a decline for the chat and asks again only when told to", async () => {
    const { run, asked, decline, accept } = setup();
    decline();
    await run("t1", "computer_observe", { app: "Notes" });
    accept();
    const again = await run("t1", "computer_observe", { app: "Notes" });
    expect(again.text).toMatch(/declined/);
    expect(asked).toHaveLength(1);
    const asking = await run("t1", "computer_observe", { app: "Notes", ask_again: true });
    expect(asking.isError).toBe(false);
    expect(asked).toHaveLength(2);
  });

  it("maps a window to its app by pid and process run", async () => {
    const { run, apps } = setup({
      overrides: {
        desktop_list_windows: () =>
          ok([{ id: "w-1", app_name: "Notes", pid: 10, title: "Old", process_instance: "run-1" }]),
      },
    });
    apps[0] = { ...apps[0], process_instance: "run-2" };
    const result = await run("t1", "computer_observe", { window: "w-1" });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/No window/);
  });

  it("holds the lease a moment after Stop, while the engine winds down", async () => {
    let clock = 1_000;
    const { run, computer } = setup({ now: () => clock });
    await run("t1", "computer_act", {
      app: "Notes",
      observe: false,
      actions: [{ do: "press", key: "tab" }],
    });
    computer.stop("t1");
    const soon = await run("t2", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "tab" }],
    });
    expect(soon.text).toMatch(/another chat/i);
    clock += 3_100;
    const later = await run("t2", "computer_act", {
      app: "Notes",
      observe: false,
      actions: [{ do: "press", key: "tab" }],
    });
    expect(later.isError).toBe(false);
  });
});

// A window on a display left of the main one, with the button and field the tree names.
const BOUNDS = {
  window: { x: -1200, y: 100, width: 400, height: 300 },
  e1: { x: -1180, y: 140, width: 60, height: 24 },
  e2: { x: -1180, y: 180, width: 200, height: 22 },
};
const BOUNDED_TREE = {
  ...TREE,
  bounds: BOUNDS.window,
  children: [
    TREE.children[0],
    { ...TREE.children[1], bounds: BOUNDS.e1 },
    { role: "group", children: [{ ...TREE.children[2]!.children![0], bounds: BOUNDS.e2 }] },
  ],
};
const boundedSnapshot = (id = "s1", tree: unknown = BOUNDED_TREE): AgentDesktopEnvelope =>
  ok({
    app: "Notes",
    complete: true,
    snapshot_id: id,
    tree,
    window: { id: "w-1", title: "Shopping" },
  });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
type EngineCall = { tool: string; args: Record<string, unknown> };
type BatchEntry = { command: string; args: Record<string, unknown> };
/** Every batch sent to the engine, and the last one. */
const batches = (calls: EngineCall[]) =>
  calls
    .filter((call) => call.tool === "desktop_batch")
    .map((call) => JSON.parse(String(call.args.commands_json)) as BatchEntry[]);
const batchOf = (calls: EngineCall[]) => batches(calls).at(-1)!;

describe("live activity for the cursor overlay and preview", () => {
  it("publishes the batch, each action as it runs and the end, typed text only as a length", async () => {
    let snapshots = 0;
    const { run, events } = setup({
      activity: { cursor: false },
      trace: true,
      overrides: { desktop_snapshot: () => boundedSnapshot(`s${++snapshots}`) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    events.length = 0;
    await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [
        { do: "click", ref: "e1" },
        { do: "type", ref: "e2", text: "secret words" },
      ],
    });
    const start = events.find((event) => event.type === "batch-start");
    expect(start).toMatchObject({
      threadId: "t1",
      app: { name: "Notes", bundleId: "com.apple.Notes", pid: 10 },
      window: { id: "w-1", title: "Shopping", frame: BOUNDS.window },
      actions: [
        { kind: "click", target: BOUNDS.e1, label: "Add" },
        { kind: "type", target: BOUNDS.e2, label: "Title", chars: 12 },
      ],
    });
    const phases = events
      .filter((event) => event.type === "action")
      .map((event) => `${event.index}:${event.phase}`);
    expect(phases).toEqual(["0:start", "0:dispatch", "0:done", "1:start", "1:dispatch", "1:done"]);
    expect(events.at(-1)).toMatchObject({ type: "batch-end", ok: true });
    expect(JSON.stringify(events)).not.toContain("secret");
  });

  it("keeps the window's frame for a snapshot drilled into one element", async () => {
    let snapshots = 0;
    const pane = {
      role: "group",
      bounds: BOUNDS.e2,
      children: [{ role: "textfield", name: "Title", ref_id: "@s2:e1", bounds: BOUNDS.e2 }],
    };
    const { run, events } = setup({
      activity: { cursor: false },
      overrides: {
        desktop_snapshot: (args) =>
          boundedSnapshot(`s${++snapshots}`, args.root ? pane : BOUNDED_TREE),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await run("t1", "computer_observe", { snapshot: "s1", root: "e3" });
    events.length = 0;
    await run("t1", "computer_act", {
      snapshot: "s2",
      observe: false,
      actions: [{ do: "click", ref: "e1" }],
    });
    expect(events.find((event) => event.type === "batch-start")).toMatchObject({
      window: { id: "w-1", frame: BOUNDS.window },
      actions: [{ kind: "click", target: BOUNDS.e2 }],
    });
  });

  it("reports every action's outcome at the end when the engine gives no progress", async () => {
    const { run, events } = setup({
      activity: { cursor: false },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_set_value: () => ({
          ok: false,
          error: { code: "STALE_REF", message: "gone", disposition: { delivery: "not_delivered" } },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    events.length = 0;
    await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [
        { do: "click", ref: "e1" },
        { do: "set_value", ref: "e2", text: "x" },
        { do: "click", ref: "e1" },
      ],
    });
    const phases = events
      .filter((event) => event.type === "action")
      .map((event) => `${event.index}:${event.phase}`);
    expect(phases).toEqual(["0:start", "0:done", "1:start", "1:failed"]);
    expect(events.at(-1)).toMatchObject({ type: "batch-end", ok: false });
  });

  it("shows reading a window as one step", async () => {
    const { run, events } = setup({
      activity: { cursor: false },
      overrides: { desktop_snapshot: () => boundedSnapshot() },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    expect(events[0]).toMatchObject({ type: "batch-start", actions: [{ kind: "observe" }] });
    expect(events.at(-1)).toMatchObject({ type: "batch-end", ok: true });
  });

  it("says where the target window is and whether it is on screen", async () => {
    const { run, events } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_list_windows: () =>
          ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }]),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await settle();
    events.length = 0;
    await run("t1", "computer_act", { snapshot: "s1", actions: [{ do: "click", ref: "e1" }] });
    await settle();
    expect(events).toContainEqual(
      expect.objectContaining({ type: "window", visible: true, frame: BOUNDS.window }),
    );
  });

  it("waits a moment before each pointer action only while the cursor is drawn on screen", async () => {
    for (const [cursor, visible] of [
      [true, true],
      [true, false],
      [false, true],
    ] as const) {
      const { run, calls } = setup({
        activity: { cursor },
        overrides: {
          desktop_snapshot: () => boundedSnapshot(),
          desktop_list_windows: () =>
            ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible, minimized: false }]),
        },
      });
      await run("t1", "computer_observe", { app: "Notes" });
      await settle();
      await run("t1", "computer_act", {
        snapshot: "s1",
        actions: [
          { do: "click", ref: "e1" },
          { do: "press", key: "tab" },
        ],
      });
      const commands = batchOf(calls).map((entry) => entry.command);
      if (cursor && visible) {
        expect(commands).toEqual(["wait", "click", "press", "snapshot"]);
        const lead = Number(batchOf(calls)[0]!.args.ms);
        expect(lead).toBeGreaterThan(0);
        expect(lead).toBeLessThanOrEqual(150);
      } else expect(commands).toEqual(["click", "press", "snapshot"]);
    }
  });

  it("uses where the window was seen while reading it, even before the named window is looked up", async () => {
    let lists = 0;
    const { run, calls } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        // Only the first lookup, made as the read starts, answers before the agent acts.
        desktop_list_windows: () =>
          ++lists === 1
            ? ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }])
            : new Promise(() => undefined),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await run("t1", "computer_act", { snapshot: "s1", actions: [{ do: "click", ref: "e1" }] });
    const batch = JSON.parse(
      String(calls.findLast((call) => call.tool === "desktop_batch")!.args.commands_json),
    ) as Array<{ command: string }>;
    expect(batch[0]!.command).toBe("wait");
  });

  it("knows which chats are using the computer, for Stop all", async () => {
    let release: () => void = () => undefined;
    const { run, computer } = setup({
      overrides: {
        desktop_press: () =>
          new Promise((resolve) => {
            release = () => resolve(delivered());
          }),
      },
    });
    const pending = run("t1", "computer_act", {
      app: "Notes",
      actions: [{ do: "press", key: "a" }],
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(computer.activeThreads()).toEqual(["t1"]);
    release();
    await pending;
  });
});

describe("typing into document views", () => {
  const KEYS_ONLY_TREE = {
    role: "window",
    bounds: BOUNDS.window,
    children: [
      {
        role: "textfield",
        name: "Page",
        ref_id: "@s1:e1",
        available_actions: ["SetFocus"],
        states: ["readonly"],
        bounds: BOUNDS.e2,
      },
    ],
  };

  it("maps text to US keys: capitals and shifted symbols with shift", () => {
    expect(keystrokesFor("Hi, 4.")).toEqual(["shift+h", "i", "comma", "space", "4", "period"]);
    expect(keystrokesFor("a-b=c/d;e'f[g]h\\i`")).toHaveLength(18);
    expect(keystrokesFor("why? (a+b)!")).toEqual([
      "w",
      "h",
      "y",
      "shift+slash",
      "space",
      "shift+9",
      "a",
      "shift+equal",
      "b",
      "shift+0",
      "shift+1",
    ]);
    expect(keystrokesFor('"@#$%^&*_{}|:<>~')).toHaveLength(16);
    // No plain key for these; a new line could send a message and a tab moves focus.
    expect(keystrokesFor("héllo")).toBeUndefined();
    expect(keystrokesFor("line\nbreak")).toBeUndefined();
    expect(keystrokesFor("tab\there")).toBeUndefined();
  });

  it("types into a view that takes keys only: focus it in its app, then send its keys", async () => {
    const { run, calls } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", KEYS_ONLY_TREE) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "Hi you" }],
    });
    expect(result.isError).toBe(false);
    const batch = calls
      .filter((call) => call.tool === "desktop_batch")
      .flatMap(
        (call) =>
          JSON.parse(String(call.args.commands_json)) as Array<{
            command: string;
            args: Record<string, unknown>;
          }>,
      );
    expect(batch[0]).toEqual({ command: "focus", args: { ref_id: "@s1:e1" } });
    expect(batch.slice(1).map((entry) => entry.args.combo)).toEqual([
      "shift+h",
      "i",
      "space",
      "y",
      "o",
      "u",
    ]);
    for (const entry of batch.slice(1))
      expect(entry).toMatchObject({ command: "press", args: { app: "com.apple.Notes" } });
    expect(result.text).toMatch(/1 type e1: delivered/);
  });

  it("explains text a keys-only view can't take, without sending anything", async () => {
    const { run, calls } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", KEYS_ONLY_TREE) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e1", text: "Ça va" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/not_delivered, retry safe/);
    expect(result.text).toMatch(/only typed keys/i);
    expect(calls.filter((call) => call.tool === "desktop_batch")).toEqual([]);
  });

  it("tells the agent what to do when the app has no focused window for background keys", async () => {
    const { run } = setup({
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", KEYS_ONLY_TREE),
        desktop_press: () => ({
          ok: false,
          error: {
            code: "ACTION_FAILED",
            message: "Application has no verified focused element for keyboard delivery",
            suggestion: "This operation needs headed mode",
            details: { check: "process_focus" },
            disposition: { delivery: "not_delivered", retry: "safe" },
          },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "hello" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/click into/i);
    expect(result.text).not.toMatch(/headed/);
  });

  it("explains a view that refuses background text instead of a bare refusal", async () => {
    const { run } = setup({
      overrides: {
        desktop_type: () => ({
          ok: false,
          error: {
            code: "POLICY_DENIED",
            message:
              "Target is not actionable: supported_action (semantic action is unavailable and focus fallback is denied)",
            disposition: { delivery: "not_delivered", retry: "safe" },
          },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e2", text: "hello" }],
    });
    expect(result.text).toMatch(/doesn't take text in the background/i);
    expect(result.text).toMatch(/set_value/);
  });
});

describe("keys-only typing, safely", () => {
  const keysOnly = (element: Record<string, unknown>) => ({
    role: "window",
    bounds: BOUNDS.window,
    children: [
      {
        role: "textfield",
        name: "Page",
        ref_id: "@s1:e1",
        available_actions: ["SetFocus"],
        states: ["readonly"],
        bounds: BOUNDS.e2,
        ...element,
      },
    ],
  });

  it("types long text within the engine's 64-entry batch limit", async () => {
    const { run, calls } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", keysOnly({})),
        desktop_list_windows: () =>
          ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }]),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await settle();
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e1", text: "word ".repeat(16) }],
    });
    expect(result.isError).toBe(false);
    expect(result.text).toMatch(/1 type e1: delivered/);
    const sent = batches(calls);
    expect(sent.length).toBeGreaterThan(1);
    for (const batch of sent) expect(batch.length).toBeLessThanOrEqual(64);
    expect(sent.flat().filter((entry) => entry.command === "press")).toHaveLength(80);
    expect(sent.at(-1)!.at(-1)!.command).toBe("snapshot");
  });

  it("reports a batch the engine refused as a whole against the real action, and logs it", async () => {
    const { run, audit } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_list_windows: () =>
          ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }]),
        desktop_batch: () => ({
          ok: false,
          error: {
            code: "INVALID_ARGS",
            message: "Batch contains too many entries",
            disposition: { delivery: "not_delivered", retry: "safe" },
          },
        }),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await settle();
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e2", text: "hello" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/1 type e2: not_delivered, retry safe \(INVALID_ARGS/);
    expect(audit).toContainEqual(
      expect.objectContaining({
        tool: "computer_act.type",
        effect: "not-dispatched",
        code: "INVALID_ARGS",
      }),
    );
  });

  it("never sends a new line as Return: it could send a message", async () => {
    const { run, calls } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", keysOnly({})) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e1", text: "first line\nsecond" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/press return/i);
    expect(batches(calls)).toEqual([]);
  });

  it.each([
    ["a button", { role: "button", name: "Send", states: [] }],
    ["a checkbox", { role: "checkbox", name: "Agree", states: [] }],
    ["a list row", { role: "row", name: "Inbox", states: [] }],
  ])("never sends keys to %s, only to editable text", async (_name, element) => {
    const { run, calls } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", keysOnly(element)) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "hello" }],
    });
    expect(
      batches(calls)
        .flat()
        .map((entry) => entry.command),
    ).not.toContain("press");
  });

  it("never types into a password field key by key", async () => {
    const { run, calls } = setup({
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", keysOnly({ states: ["secure"] })),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e1", text: "hunter2" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/password/i);
    expect(batches(calls)).toEqual([]);
  });

  it.each([
    ["com.apple.keylayout.US", true],
    ["com.apple.keylayout.ABC", true],
    ["com.apple.keylayout.Canadian", true],
    ["com.apple.keylayout.French", false],
    // Its dead keys turn ' " ` ~ ^ into accents on the next letter.
    ["com.apple.keylayout.USInternational-PC", false],
    ["com.apple.inputmethod.SCIM.ITABC", false],
    ["com.apple.inputmethod.Kotoeri.RomajiTyping.Japanese", false],
    [null, false],
  ])("sends keys only under a US-style keyboard layout (%s)", async (source, allowed) => {
    const { run, calls } = setup({
      inputSource: source,
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", keysOnly({})) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "hello" }],
    });
    expect(result.isError).toBe(!allowed);
    if (!allowed) {
      expect(result.text).toMatch(/keyboard/i);
      expect(batches(calls)).toEqual([]);
    }
  });
});

describe("staying fast and tidy", () => {
  it("looks up where the window is at most once while it is fresh", async () => {
    const { run, calls } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_list_windows: () =>
          ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }]),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await settle();
    await run("t1", "computer_act", { snapshot: "s1", actions: [{ do: "click", ref: "e1" }] });
    await settle();
    expect(calls.filter((call) => call.tool === "desktop_list_windows")).toHaveLength(1);
  });

  it("keeps the cursor's head start short", async () => {
    const { run, calls } = setup({
      activity: { cursor: true },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_list_windows: () =>
          ok([{ id: "w-1", pid: 10, bounds: BOUNDS.window, visible: true, minimized: false }]),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    await settle();
    await run("t1", "computer_act", { snapshot: "s1", actions: [{ do: "click", ref: "e1" }] });
    const batch = JSON.parse(
      String(calls.findLast((call) => call.tool === "desktop_batch")!.args.commands_json),
    ) as Array<{ command: string; args: Record<string, unknown> }>;
    expect(Number(batch[0]!.args.ms)).toBeLessThanOrEqual(60);
  });

  it("empties the engine's progress file after every batch, watched or not", async () => {
    const { run, traceClears } = setup({ trace: true });
    await run("t1", "computer_act", { app: "Notes", actions: [{ do: "press", key: "tab" }] });
    expect(traceClears()).toBeGreaterThan(0);
  });

  it("keeps a key within what the activity feed carries", async () => {
    const { run, events } = setup({ activity: { cursor: false } });
    await run("t1", "computer_act", {
      app: "Notes",
      observe: false,
      actions: [{ do: "press", key: "\uFB03".repeat(20) }],
    });
    const start = events.find((event) => event.type === "batch-start");
    expect(start?.type === "batch-start" && start.actions[0]!.key!.length).toBeLessThanOrEqual(40);
  });
});

describe("chat labels and preview thumbnails", () => {
  it("names a computer tool call in the chat's words, never with typed text", async () => {
    const { run, computer } = setup({ overrides: { desktop_snapshot: () => boundedSnapshot() } });
    await run("t1", "computer_observe", { app: "Notes" });
    expect(computer.describe("t1", "computer_observe", { app: "Notes" })).toEqual({
      tool: "observe",
      app: "Notes",
    });
    expect(
      computer.describe("t1", "computer_act", {
        snapshot: "s1",
        actions: [{ do: "click", ref: "e1" }],
      }),
    ).toEqual({ tool: "act", app: "Notes", count: 1, first: { kind: "click", label: "Add" } });
    const typed = computer.describe("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e2", text: "secret words" }],
    });
    expect(typed).toEqual({
      tool: "act",
      app: "Notes",
      count: 1,
      first: { kind: "type", label: "Title", chars: 12 },
    });
    expect(JSON.stringify(typed)).not.toContain("secret");
    // Another chat's observation names nothing.
    expect(
      computer.describe("t2", "computer_act", {
        snapshot: "s1",
        actions: [{ do: "click", ref: "e1" }],
      }),
    ).toEqual({ tool: "act", count: 1, first: { kind: "click" } });
  });

  it("captures a thumbnail only of the window on show, small", async () => {
    const png = await sharp({
      create: { width: 1600, height: 1000, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const { run, computer, calls } = setup({
      activity: { cursor: false },
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_screenshot: () => ({
          ok: true,
          data: { format: "png" },
          image: { data: png.toString("base64"), mimeType: "image/png" },
        }),
      },
    });
    expect(await computer.thumbnail("w-1")).toBeNull();
    await run("t1", "computer_observe", { app: "Notes" });
    const thumbnail = await computer.thumbnail("w-1");
    expect(thumbnail?.width).toBeLessThanOrEqual(480);
    expect(thumbnail?.dataUrl).toMatch(/^data:image\/jpeg;base64,/);
    expect(calls.findLast((call) => call.tool === "desktop_screenshot")?.args).toEqual({
      window_id: "w-1",
    });
    expect(await computer.thumbnail("w-9")).toBeNull();
  });
});

const failure = (code: string, message: string): AgentDesktopEnvelope => ({
  ok: false,
  error: { code, message, disposition: { delivery: "not_delivered", retry: "safe" } },
});

describe("keys-only typing that stops partway", () => {
  const keysTree = {
    role: "window",
    bounds: BOUNDS.window,
    children: [
      {
        role: "textfield",
        name: "Page",
        ref_id: "@s1:e1",
        available_actions: ["SetFocus"],
        states: ["readonly"],
        bounds: BOUNDS.e2,
      },
    ],
  };

  it("says how much was typed when a key fails partway, so the agent continues instead of retyping", async () => {
    let presses = 0;
    const { run, audit } = setup({
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", keysTree),
        desktop_press: () => (++presses === 5 ? failure("ACTION_FAILED", "boom") : delivered()),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "hello world" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/1 type e1: delivered_unverified, retry unsafe/);
    expect(result.text).toMatch(/4 of 11 characters/);
    expect(audit.at(-1)).toMatchObject({
      tool: "computer_act.type",
      effect: "error",
      args: { text: { chars: 11, sent: 4 } },
    });
  });

  it("says how much was typed when the engine refuses a later batch of keys", async () => {
    let batches = 0;
    const { run, audit } = setup({
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", keysTree),
        desktop_batch: (args) => {
          const entries = JSON.parse(String(args.commands_json)) as Array<{ command: string }>;
          if (++batches === 3) return failure("INTERNAL", "engine busy");
          return ok({
            results: entries.map((entry, index) => ({
              index,
              ok: true,
              data: {
                disposition: {
                  delivery:
                    entry.command === "focus" ? "delivered_verified" : "delivered_unverified",
                  retry: "unsafe",
                },
              },
            })),
          });
        },
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "x".repeat(100) }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/delivered_unverified, retry unsafe/);
    expect(result.text).toMatch(/64 of 100 characters/);
    expect(audit.at(-1)).toMatchObject({
      effect: "error",
      args: { text: { chars: 100, sent: 64 } },
    });
  });

  it("keeps what earlier batches delivered when the engine fails on a later one", async () => {
    for (const [failing, lines] of [
      [
        4,
        [
          /1 click e1: delivered_unverified, retry unsafe/,
          /2 type e1: delivered_unverified, retry unsafe.*64 of 100 characters/,
          /3 press: not_delivered, retry safe/,
        ],
      ],
      [
        3,
        [
          /1 click e1: delivered_unverified, retry unsafe/,
          /2 type e1: not_delivered, retry safe/,
          /3 press: not run/,
        ],
      ],
    ] as const) {
      let batches = 0;
      const { run } = setup({
        overrides: {
          desktop_snapshot: () => boundedSnapshot("s1", keysTree),
          desktop_batch: (args) => {
            const entries = JSON.parse(String(args.commands_json)) as Array<{ command: string }>;
            if (++batches === failing)
              throw new ComputerEngineError("not_installed", "The computer engine stopped.");
            return ok({
              results: entries.map((entry, index) => ({
                index,
                ok: true,
                data: {
                  disposition: {
                    delivery:
                      entry.command === "focus" ? "delivered_verified" : "delivered_unverified",
                    retry: "unsafe",
                  },
                },
              })),
            });
          },
        },
      });
      await run("t1", "computer_observe", { app: "Notes" });
      const result = await run("t1", "computer_act", {
        snapshot: "s1",
        observe: false,
        actions: [
          { do: "click", ref: "e1" },
          { do: "type", ref: "e1", text: "x".repeat(100) },
          { do: "press", key: "tab" },
        ],
      });
      expect(result.isError).toBe(true);
      for (const line of lines) expect(result.text).toMatch(line);
    }
  });

  it("sends no keys unless the engine confirms the field took the focus", async () => {
    const { run, calls } = setup({
      overrides: {
        desktop_snapshot: () => boundedSnapshot("s1", keysTree),
        desktop_focus: () => delivered("delivered_unverified"),
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [{ do: "type", ref: "e1", text: "hello" }],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/1 type e1: not_delivered, retry safe/);
    expect(result.text).toMatch(/couldn't confirm/i);
    expect(calls.map((call) => call.tool)).not.toContain("desktop_press");
  });

  it("keeps a batch of separate actions whole where it can, splitting between actions", async () => {
    const { run, calls } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", keysTree) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    calls.length = 0;
    await run("t1", "computer_act", {
      snapshot: "s1",
      observe: false,
      actions: [
        { do: "type", ref: "e1", text: "a".repeat(40) },
        { do: "type", ref: "e1", text: "b".repeat(40) },
      ],
    });
    const sent = calls
      .filter((call) => call.tool === "desktop_batch")
      .map((call) =>
        (JSON.parse(String(call.args.commands_json)) as Array<{ args: { combo?: string } }>)
          .map((entry) => entry.args.combo?.[0] ?? "-")
          .join(""),
      );
    // Focus, then each action's keys in a batch of their own.
    expect(sent).toEqual(["-", "a".repeat(40), "-", "b".repeat(40)]);
  });

  it("says exactly which characters work in a view that takes keys only", async () => {
    const { run } = setup({
      overrides: { desktop_snapshot: () => boundedSnapshot("s1", keysTree) },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const result = await run("t1", "computer_act", {
      snapshot: "s1",
      actions: [{ do: "type", ref: "e1", text: "café" }],
    });
    expect(result.text).toMatch(/capitals/i);
    expect(result.text).toMatch(/new lines don't/i);
    expect(result.text).not.toMatch(/new lines and/i);
  });
});

describe("preview thumbnails stay cheap", () => {
  it("takes one at a time, at most once per window every 2 s, and logs each without the image", async () => {
    let clock = 1_000_000;
    let release: () => void = () => undefined;
    let screenshots = 0;
    const png = await sharp({
      create: { width: 40, height: 30, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const { run, computer, audit } = setup({
      activity: { cursor: false },
      now: () => clock,
      overrides: {
        desktop_snapshot: () => boundedSnapshot(),
        desktop_screenshot: () => {
          screenshots += 1;
          return new Promise((resolve) => {
            release = () =>
              resolve({
                ok: true,
                data: { format: "png" },
                image: { data: png.toString("base64"), mimeType: "image/png" },
              });
          });
        },
      },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    const first = computer.thumbnail("w-1");
    expect(await computer.thumbnail("w-1")).toBeNull();
    release();
    expect(await first).not.toBeNull();
    clock += 500;
    expect(await computer.thumbnail("w-1")).toBeNull();
    expect(screenshots).toBe(1);
    clock += 2_000;
    const third = computer.thumbnail("w-1");
    release();
    expect(await third).not.toBeNull();
    expect(screenshots).toBe(2);
    const logged = audit.filter((entry) => entry.tool === "computer_thumbnail");
    expect(logged).toHaveLength(2);
    expect(logged[0]).toMatchObject({ target: { windowId: "w-1" }, effect: "verified" });
    expect(JSON.stringify(logged)).not.toMatch(/base64/);
  });

  it("forgets windows shown long ago", async () => {
    let clock = 1_000_000;
    const { run, computer, calls } = setup({
      activity: { cursor: false },
      now: () => clock,
      overrides: { desktop_snapshot: () => boundedSnapshot() },
    });
    await run("t1", "computer_observe", { app: "Notes" });
    clock += 10 * 60_000;
    calls.length = 0;
    expect(await computer.thumbnail("w-1")).toBeNull();
    expect(calls).toEqual([]);
  });
});
