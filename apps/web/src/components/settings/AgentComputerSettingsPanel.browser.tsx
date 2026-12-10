// FILE: AgentComputerSettingsPanel.browser.tsx
// Purpose: Browser coverage for Settings → Computer use on the agent-desktop engine.

import type { AgentComputerStatus, DesktopComputerPermissions } from "@djl/contracts";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { AgentComputerSettingsPanel } from "./AgentComputerSettingsPanel";
import "../../index.css";

const RUNNING: AgentComputerStatus = {
  engine: "agent-desktop",
  installed: true,
  running: true,
  version: "1.4.0",
};

async function mount(
  options: {
    status?: AgentComputerStatus;
    permissions?: DesktopComputerPermissions;
    settings?: { computerShowCursor: boolean; computerShowPreview: boolean };
    stopped?: string[];
  } = {},
) {
  const calls = {
    openPrivacyPane: vi.fn(async (_pane: "accessibility" | "screen-recording") => undefined),
    updateSettings: vi.fn(),
    stopAll: vi.fn(async () => ({ stopped: options.stopped ?? [] })),
    syncOverlay: vi.fn(),
  };
  const screen = await render(
    <AgentComputerSettingsPanel
      settings={options.settings ?? { computerShowCursor: true, computerShowPreview: true }}
      updateSettings={calls.updateSettings}
      loadStatus={async () => options.status ?? RUNNING}
      loadPermissions={async () =>
        options.permissions ?? { accessibility: true, screenRecording: false }
      }
      openPrivacyPane={calls.openPrivacyPane}
      stopAll={calls.stopAll}
      syncOverlay={calls.syncOverlay}
      history={<p>Agent action log</p>}
    />,
  );
  return { ...calls, unmount: () => screen.unmount() };
}

describe("AgentComputerSettingsPanel", () => {
  it("shows the engine and both permissions, without the old helper's texts", async () => {
    const view = await mount();
    await expect.element(page.getByText("Installed, version 1.4.0")).toBeVisible();
    await expect.element(page.getByText("Running")).toBeVisible();
    await expect.element(page.getByText("Accessibility", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Screen Recording", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Agent action log")).toBeVisible();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/Native computer-use helper|Native helper|Passive computer history/);
    expect(text).not.toMatch(/Draft only/);
    await view.unmount();
  });

  it("opens a privacy pane only when asked, and never changes it", async () => {
    const view = await mount();
    await page.getByRole("button", { name: "Open Screen Recording settings" }).click();
    expect(view.openPrivacyPane).toHaveBeenCalledWith("screen-recording");
    await page.getByRole("button", { name: "Open Accessibility settings" }).click();
    expect(view.openPrivacyPane).toHaveBeenLastCalledWith("accessibility");
    await view.unmount();
  });

  it("keeps the cursor and the preview on by default, and mirrors the switches to the desktop", async () => {
    const view = await mount();
    const cursor = page.getByRole("switch", { name: "Show cursor and highlights" });
    const preview = page.getByRole("switch", { name: "Show floating preview" });
    await expect.element(cursor).toBeChecked();
    await expect.element(preview).toBeChecked();
    expect(view.syncOverlay).toHaveBeenLastCalledWith({ cursor: true, preview: true });
    await cursor.click();
    expect(view.updateSettings).toHaveBeenCalledWith({ computerShowCursor: false });
    await preview.click();
    expect(view.updateSettings).toHaveBeenCalledWith({ computerShowPreview: false });
    await view.unmount();
  });

  it("stops every chat's computer work", async () => {
    const view = await mount({ stopped: ["t1", "t2"] });
    await page.getByRole("button", { name: "Stop all computer work" }).click();
    expect(view.stopAll).toHaveBeenCalledTimes(1);
    await expect.element(page.getByText("Stopped 2 chats.")).toBeVisible();
    await view.unmount();
  });

  it("says when the engine is missing from the build", async () => {
    const view = await mount({
      status: { engine: "agent-desktop", installed: false, running: false, version: null },
    });
    await expect
      .element(page.getByText("Not installed in this build, so agents can't use apps."))
      .toBeVisible();
    await view.unmount();
  });
});
