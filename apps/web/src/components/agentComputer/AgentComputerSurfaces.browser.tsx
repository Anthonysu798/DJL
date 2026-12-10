// FILE: AgentComputerSurfaces.browser.tsx
// Purpose: Browser coverage for the cursor overlay and the floating preview: what they draw,
//          where, and what their controls do.

import type { AgentComputerEvent } from "@djl/contracts";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import {
  EMPTY_AGENT_COMPUTER_VIEW,
  reduceAgentComputer,
  type AgentComputerView,
} from "./agentComputerActivity";
import { AgentComputerOverlay } from "./AgentComputerOverlay";
import { AgentComputerPreview } from "./AgentComputerPreview";
import "../../index.css";

// The window sits on a display left of the main one.
const DISPLAY = { x: -1920, y: 0, width: 1920, height: 1080 };
const WINDOW = { x: -1600, y: 200, width: 300, height: 400 };
const FIVE = { x: -1580, y: 400, width: 40, height: 40 };
const NOTES = { x: -1590, y: 300, width: 200, height: 24 };

const start: AgentComputerEvent = {
  type: "batch-start",
  batchId: "b1",
  threadId: "t1" as never,
  app: { name: "Calculator", bundleId: "com.apple.calculator", pid: 42 },
  window: { id: "w-1", title: "Calculator", frame: WINDOW },
  actions: [
    { kind: "click", label: "5", target: FIVE },
    { kind: "type", label: "Notes", chars: 42, target: NOTES },
  ],
};
const shown: AgentComputerEvent = { type: "window", batchId: "b1", visible: true, frame: WINDOW };
const step = (index: number, phase: "start" | "dispatch" | "done"): AgentComputerEvent => ({
  type: "action",
  batchId: "b1",
  index,
  phase,
});
const view = (...events: AgentComputerEvent[]): AgentComputerView =>
  events.reduce((state, event) => reduceAgentComputer(state, event, 0), EMPTY_AGENT_COMPUTER_VIEW);

const box = (testId: string) =>
  document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect();

describe("AgentComputerOverlay", () => {
  it("rings the element, outlines the window with its badge, and puts the cursor on the target", async () => {
    const screen = await render(
      <AgentComputerOverlay
        view={view(start, shown, step(0, "start"))}
        display={DISPLAY}
        reducedMotion
      />,
    );
    await expect.element(page.getByText("DJL · Computer use · Calculator")).toBeVisible();
    // Global points map into this display: x - (-1920).
    const window = box("agent-window-highlight");
    expect([window.left, window.top, window.width, window.height]).toEqual([320, 200, 300, 400]);
    const ring = box("agent-focus-ring");
    expect(ring.left).toBe(FIVE.x + 1920 - 4);
    expect(ring.top).toBe(FIVE.y - 4);
    const cursor = page.getByTestId("agent-cursor");
    await expect.element(cursor).toHaveAttribute("data-x", String(FIVE.x + 20));
    await expect.element(cursor).toHaveAttribute("data-y", String(FIVE.y + 20));
    await screen.unmount();
  });

  it("glides to each target instead of jumping, then lands on it", async () => {
    const screen = await render(
      <AgentComputerOverlay view={view(start, shown, step(0, "start"))} display={DISPLAY} />,
    );
    const cursor = page.getByTestId("agent-cursor");
    await expect.element(cursor).toHaveAttribute("data-x", String(FIVE.x + 20));
    await screen.rerender(
      <AgentComputerOverlay
        view={view(start, shown, step(0, "start"), step(0, "done"), step(1, "start"))}
        display={DISPLAY}
      />,
    );
    // Partway there, then on the field's centre.
    await expect.poll(() => Number(cursor.element().getAttribute("data-x"))).not.toBe(FIVE.x + 20);
    expect(Number(cursor.element().getAttribute("data-x"))).not.toBe(NOTES.x + 100);
    await expect.element(cursor).toHaveAttribute("data-x", String(NOTES.x + 100));
    await expect.element(cursor).toHaveAttribute("data-y", String(NOTES.y + 12));
    await expect.element(page.getByTestId("agent-typing")).toBeInTheDocument();
    await screen.unmount();
  });

  it("draws nothing while the window is hidden, minimized or on another Space", async () => {
    const screen = await render(
      <AgentComputerOverlay
        view={view(start, { ...shown, visible: false }, step(0, "start"))}
        display={DISPLAY}
        reducedMotion
      />,
    );
    expect(document.querySelector('[data-testid="agent-computer-overlay"]')).toBeNull();
    await screen.unmount();
  });

  it("fades out a moment after the batch ends", async () => {
    const screen = await render(
      <AgentComputerOverlay
        view={view(start, shown, step(0, "start"), step(0, "done"), {
          type: "batch-end",
          batchId: "b1",
          ok: true,
        })}
        display={DISPLAY}
        idleMs={50}
        reducedMotion
      />,
    );
    await expect
      .element(page.getByTestId("agent-computer-overlay"))
      .toHaveAttribute("data-faded", "true");
    await screen.unmount();
  });
});

describe("AgentComputerPreview", () => {
  const props = {
    appIcon: null,
    thumbnail: null,
    screenAccess: false,
    onStop: () => undefined,
    onTurnOnPreview: () => undefined,
  };

  it("names the app and the step in plain words, with progress", async () => {
    const screen = await render(
      <AgentComputerPreview {...props} view={view(start, shown, step(1, "start"))} />,
    );
    await expect.element(page.getByText("Calculator", { exact: true }).first()).toBeVisible();
    await expect.element(page.getByText("Typing 42 characters")).toBeVisible();
    await expect.element(page.getByText("Step 2 of 2")).toBeVisible();
    await screen.unmount();
  });

  it("shows a live thumbnail with the cursor where the agent acts", async () => {
    const screen = await render(
      <AgentComputerPreview
        {...props}
        screenAccess
        thumbnail={{
          dataUrl:
            "data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==",
          width: 300,
          height: 400,
        }}
        view={view(start, shown, step(0, "start"))}
      />,
    );
    const image = box("agent-preview-thumbnail");
    const cursor = page.getByTestId("agent-preview-cursor");
    await expect.element(cursor).toBeVisible();
    // The "5" button's centre is at (40, 220) in the 300x400 window.
    const tip = cursor.element() as HTMLElement;
    expect(Number(tip.dataset.x)).toBeCloseTo((40 / 300) * image.width, 0);
    expect(Number(tip.dataset.y)).toBeCloseTo((220 / 400) * image.height, 0);
    expect(page.getByText("Turn on screen preview").elements()).toHaveLength(0);
    await screen.unmount();
  });

  it("without Screen Recording, shows an outline of the window and how to turn the preview on", async () => {
    const onTurnOnPreview = vi.fn();
    const screen = await render(
      <AgentComputerPreview
        {...props}
        onTurnOnPreview={onTurnOnPreview}
        view={view(start, shown, step(0, "start"))}
      />,
    );
    await expect.element(page.getByTestId("agent-preview-schematic")).toBeVisible();
    expect(document.querySelector('[data-testid="agent-preview-thumbnail"]')).toBeNull();
    await page.getByRole("button", { name: "Turn on screen preview" }).click();
    expect(onTurnOnPreview).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });

  it("keeps the current step in the list when a batch has more than six", async () => {
    const keys = ["AC", "1", "2", "3", "4", "×", "5", "6", "="];
    const long: AgentComputerEvent = {
      ...start,
      actions: keys.map((label) => ({ kind: "click" as const, label, target: FIVE })),
    };
    const screen = await render(
      <AgentComputerPreview {...props} view={view(long, shown, step(8, "start"))} />,
    );
    await expect.element(page.getByText("Step 9 of 9")).toBeVisible();
    const items = [...document.querySelectorAll('[data-testid="agent-preview-schematic"] li')];
    expect(items.map((item) => item.textContent)).toEqual([
      "4. 3",
      "5. 4",
      "6. ×",
      "7. 5",
      "8. 6",
      "9. =",
    ]);
    expect(items.at(-1)!.className).toContain("font-medium");
    await screen.unmount();
  });

  it("stops this chat's computer work", async () => {
    const onStop = vi.fn();
    const screen = await render(
      <AgentComputerPreview
        {...props}
        onStop={onStop}
        view={view(start, shown, step(0, "start"))}
      />,
    );
    await page.getByRole("button", { name: "Stop" }).click();
    expect(onStop).toHaveBeenCalledWith("t1");
    await screen.unmount();
  });
});
