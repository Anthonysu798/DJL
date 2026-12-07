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
    });
    expect((await hub.status()).version).toBe("1.4.0");
    expect(hub.stop()).toEqual(["t1", "t2"]);
    expect(hub.stop("t3")).toEqual(["t3"]);
  });
});
