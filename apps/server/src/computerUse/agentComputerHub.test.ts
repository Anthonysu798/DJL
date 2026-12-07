import type { AgentComputerEvent } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { AgentComputerHub } from "./agentComputerHub.ts";

const end = (batchId: string): AgentComputerEvent => ({ type: "batch-end", batchId, ok: true });

describe("agent computer activity hub", () => {
  it("fans events out to subscribers and knows who draws the cursor", () => {
    const hub = new AgentComputerHub();
    expect(hub.watching()).toBe(false);
    expect(hub.cursorShown()).toBe(false);
    const preview: AgentComputerEvent[] = [];
    const overlay: AgentComputerEvent[] = [];
    const stopPreview = hub.subscribe((event) => preview.push(event), { cursor: false });
    expect(hub.watching()).toBe(true);
    expect(hub.cursorShown()).toBe(false);
    const stopOverlay = hub.subscribe((event) => overlay.push(event), { cursor: true });
    expect(hub.cursorShown()).toBe(true);
    hub.publish(end("b1"));
    stopOverlay();
    expect(hub.cursorShown()).toBe(false);
    hub.publish(end("b2"));
    stopPreview();
    expect(hub.watching()).toBe(false);
    expect(preview.map((event) => event.batchId)).toEqual(["b1", "b2"]);
    expect(overlay.map((event) => event.batchId)).toEqual(["b1"]);
  });

  it("keeps publishing when one subscriber throws", () => {
    const hub = new AgentComputerHub();
    const seen: string[] = [];
    hub.subscribe(
      () => {
        throw new Error("gone");
      },
      { cursor: false },
    );
    hub.subscribe((event) => seen.push(event.batchId), { cursor: false });
    hub.publish(end("b1"));
    expect(seen).toEqual(["b1"]);
  });

  it("reports the engine as missing until the server registers it", async () => {
    const hub = new AgentComputerHub();
    expect(await hub.status()).toEqual({
      engine: "legacy",
      installed: false,
      running: false,
      version: null,
    });
    expect(hub.stop()).toEqual([]);
    hub.register({
      status: async () => ({
        engine: "agent-desktop",
        installed: true,
        running: true,
        version: "1.4.0",
      }),
      stop: (threadId) => (threadId ? [threadId] : ["t1", "t2"]),
      describe: () => undefined,
      thumbnail: async () => null,
    });
    expect((await hub.status()).version).toBe("1.4.0");
    expect(hub.stop()).toEqual(["t1", "t2"]);
    expect(hub.stop("t9")).toEqual(["t9"]);
  });

  it("names computer tool calls and gives thumbnails only through the registered engine", async () => {
    const hub = new AgentComputerHub();
    expect(hub.describe("t1", "mcp__djl_work_0a1b2c3d4e5f__computer_observe", {})).toBeUndefined();
    expect(await hub.thumbnail("w-1")).toBeNull();
    hub.register({
      status: async () => ({
        engine: "agent-desktop",
        installed: true,
        running: true,
        version: null,
      }),
      stop: () => [],
      describe: (threadId, tool, input) =>
        tool === "computer_observe"
          ? { tool: "observe", app: `${threadId}:${String((input as { app?: string }).app)}` }
          : undefined,
      thumbnail: async (windowId) => ({
        dataUrl: `data:image/jpeg;base64,${windowId}`,
        width: 1,
        height: 1,
      }),
    });
    // Each provider's name for the tool reaches the engine as the plain tool name.
    for (const name of [
      "mcp__djl_work_0a1b2c3d4e5f__computer_observe",
      "djl_work_0a1b2c3d4e5f_computer_observe",
      "computer_observe",
    ])
      expect(hub.describe("t1", name, { app: "Notes" })).toEqual({
        tool: "observe",
        app: "t1:Notes",
      });
    expect(hub.describe("t1", "mcp__github__computer_observe", { app: "Notes" })).toBeUndefined();
    expect((await hub.thumbnail("w-1"))?.dataUrl).toContain("w-1");
  });
});
