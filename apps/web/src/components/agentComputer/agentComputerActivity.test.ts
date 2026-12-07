import type { AgentComputerEvent } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  EMPTY_AGENT_COMPUTER_VIEW,
  currentTarget,
  reduceAgentComputer,
  stepKey,
  thumbnailPoint,
  toLocal,
  type AgentComputerView,
} from "./agentComputerActivity";

const start: AgentComputerEvent = {
  type: "batch-start",
  batchId: "b1",
  threadId: "t1" as never,
  app: { name: "Calculator", bundleId: "com.apple.calculator", pid: 42 },
  window: { id: "w-1", title: "Calculator", frame: { x: -1600, y: 200, width: 300, height: 400 } },
  actions: [
    { kind: "click", label: "5", target: { x: -1580, y: 400, width: 40, height: 40 } },
    {
      kind: "type",
      label: "Notes",
      chars: 42,
      target: { x: -1590, y: 300, width: 200, height: 24 },
    },
    { kind: "press", key: "return" },
  ],
};
const run = (...events: AgentComputerEvent[]): AgentComputerView =>
  events.reduce(
    (view, event) => reduceAgentComputer(view, event, 1_000),
    EMPTY_AGENT_COMPUTER_VIEW,
  );

describe("agent computer view", () => {
  it("follows a batch from start to end", () => {
    const begun = run(start);
    expect(begun).toMatchObject({ active: true, current: -1, app: { name: "Calculator" } });
    const clicking = run(start, { type: "action", batchId: "b1", index: 0, phase: "start" });
    expect(clicking.current).toBe(0);
    const landed = run(
      start,
      { type: "action", batchId: "b1", index: 0, phase: "start" },
      { type: "action", batchId: "b1", index: 0, phase: "dispatch" },
    );
    expect(landed.clicks).toBe(1);
    const ended = run(start, { type: "batch-end", batchId: "b1", ok: true });
    expect(ended).toMatchObject({ active: false, ok: true, endedAt: 1_000 });
  });

  it("ignores events from another batch", () => {
    const view = run(start, { type: "action", batchId: "other", index: 1, phase: "start" });
    expect(view.current).toBe(-1);
  });

  it("moves targets with the window when it moved since the observation", () => {
    const view = run(
      start,
      {
        type: "window",
        batchId: "b1",
        visible: true,
        frame: { x: -1500, y: 250, width: 300, height: 400 },
      },
      { type: "action", batchId: "b1", index: 0, phase: "start" },
    );
    expect(view.visible).toBe(true);
    // The button's centre, shifted by the window's move of (+100, +50).
    expect(currentTarget(view)).toEqual({
      point: { x: -1460, y: 470 },
      rect: { x: -1480, y: 450, width: 40, height: 40 },
    });
  });

  it("says each step in plain words", () => {
    const at = (index: number) =>
      stepKey(run(start, { type: "action", batchId: "b1", index, phase: "start" }));
    expect(at(0)).toEqual({ key: "clicking", values: { label: "5" } });
    expect(at(1)).toEqual({ key: "typing", values: { count: 42 } });
    expect(at(2)).toEqual({ key: "pressing", values: { key: "return" } });
    const reading = run({ ...start, actions: [{ kind: "observe" }] });
    expect(stepKey(reading)).toEqual({ key: "observing", values: {} });
  });

  it("maps global points into a display and into a window thumbnail", () => {
    // A display left of the main one has a negative origin.
    expect(toLocal({ x: -1460, y: 470 }, { x: -1920, y: 0, width: 1920, height: 1080 })).toEqual({
      x: 460,
      y: 470,
    });
    const frame = { x: -1600, y: 200, width: 300, height: 400 };
    expect(thumbnailPoint({ x: -1450, y: 400 }, frame, { width: 150, height: 200 })).toEqual({
      x: 75,
      y: 100,
    });
    expect(thumbnailPoint({ x: 10, y: 10 }, frame, { width: 150, height: 200 })).toBeNull();
  });
});
