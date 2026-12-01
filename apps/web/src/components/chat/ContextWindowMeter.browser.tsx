import "../../index.css";

import { EventId } from "@djl/contracts";
import { page } from "vitest/browser";
import { expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ContextWindowMeter } from "./ContextWindowMeter";
import {
  deriveLatestContextWindowSnapshot,
  derivePendingContextWindowSnapshot,
} from "../../lib/contextWindow";

it("distinguishes unreported usage from real provider measurements", async () => {
  const screen = await render(
    <ContextWindowMeter usage={derivePendingContextWindowSnapshot(1000000)} />,
  );
  await page.getByRole("button", { name: "Context window: Usage not reported yet" }).click();
  await expect
    .element(page.getByText("Usage appears after the first reply.", { exact: true }))
    .toBeVisible();
  const usage = deriveLatestContextWindowSnapshot([
    {
      id: EventId.makeUnsafe("usage"),
      kind: "context-window.updated",
      summary: "Context window updated",
      tone: "info",
      turnId: null,
      createdAt: new Date().toISOString(),
      payload: { usedTokens: 35000, maxTokens: 1000000 },
    },
  ])!;
  await screen.rerender(<ContextWindowMeter usage={usage} />);
  await expect
    .element(page.getByRole("button", { name: /Context window.*3.5%/ }))
    .toBeInTheDocument();
  await expect.element(page.getByText("35k", { exact: true })).toBeVisible();
  await expect
    .element(page.getByText("Usage appears after the first reply.", { exact: true }))
    .not.toBeInTheDocument();
  await screen.unmount();
});

// Real numbers from Claude Haiku 4.5's getContextUsage() after a one-line turn (2026-12-01).
const claudeContextActivity = {
  id: EventId.makeUnsafe("claude-usage"),
  kind: "context-window.updated",
  summary: "Context window updated",
  tone: "info" as const,
  turnId: null,
  createdAt: new Date().toISOString(),
  payload: {
    usedTokens: 28_008,
    maxTokens: 200_000,
    compactsAutomatically: true,
    categories: [
      { name: "System tools", tokens: 14_757 },
      { name: "MCP tools", tokens: 515 },
      { name: "MCP tools (deferred)", tokens: 106_708, deferred: true },
      { name: "System tools (deferred)", tokens: 15_763, deferred: true },
      { name: "Custom agents", tokens: 426 },
      { name: "Skills", tokens: 2_459 },
      { name: "Messages", tokens: 9_852 },
      { name: "Free space", tokens: 171_991 },
    ],
  },
};

it("shows Claude's own context breakdown like Claude Code's /context panel", async () => {
  const usage = deriveLatestContextWindowSnapshot([claudeContextActivity])!;
  const screen = await render(
    <div style={{ padding: 360, display: "flex", justifyContent: "flex-end" }}>
      <ContextWindowMeter usage={usage} cumulativeCostUsd={0.0042} />
    </div>,
  );
  await page.getByRole("button", { name: /Context window/ }).click();
  await expect.element(page.getByText("28k", { exact: true })).toBeVisible();
  await expect.element(page.getByText("System tools", { exact: true })).toBeVisible();
  await expect.element(page.getByText("86%", { exact: true })).toBeVisible();
  await expect
    .element(page.getByText("Loaded on demand. Not counted in the used total."))
    .toBeVisible();
  await expect.element(page.getByText("106.7k", { exact: true })).toBeVisible();
  const shotDir = import.meta.env.VITE_DJL_SHOT_DIR as string | undefined;
  if (shotDir) {
    await page.screenshot({ path: `${shotDir}/context-light.png` });
    document.documentElement.classList.add("dark");
    await page.screenshot({ path: `${shotDir}/context-dark.png` });
    document.documentElement.classList.remove("dark");
  }
  await screen.unmount();
});
