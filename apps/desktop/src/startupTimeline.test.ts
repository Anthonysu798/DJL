import { expect, it } from "vitest";
import { createStartupTimeline, parseRendererStartupMark } from "./startupTimeline";

it("records each stage once, relative to process creation", () => {
  const timeline = createStartupTimeline(1_000);
  expect(timeline.mark("app-ready", 1_250)).toEqual({ name: "app-ready", ms: 250 });
  expect(timeline.mark("app-ready", 9_000)).toBeNull();
  expect(timeline.mark("window-created", 1_300.6)).toEqual({ name: "window-created", ms: 301 });
  expect(timeline.marks()).toEqual([
    { name: "app-ready", ms: 250 },
    { name: "window-created", ms: 301 },
  ]);
});

it("stops recording once the timeline is full", () => {
  const timeline = createStartupTimeline(0);
  for (let index = 0; index < 60; index += 1) timeline.mark(`stage-${index}`, index);
  expect(timeline.marks()).toHaveLength(48);
});

it("rejects renderer marks that are not a stage name and a finite time", () => {
  expect(parseRendererStartupMark("ws-open", 5)).toEqual({ name: "ws-open", atEpochMs: 5 });
  expect(parseRendererStartupMark("Not A Stage", 5)).toBeNull();
  expect(parseRendererStartupMark("x".repeat(60), 5)).toBeNull();
  expect(parseRendererStartupMark("ws-open", Number.NaN)).toBeNull();
  expect(parseRendererStartupMark("ws-open", "5")).toBeNull();
  expect(parseRendererStartupMark(undefined, 5)).toBeNull();
});
