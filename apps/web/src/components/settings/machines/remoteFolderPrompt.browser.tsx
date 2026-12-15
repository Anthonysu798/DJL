import "../../../index.css";

import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { activeRemoteMachineName, showRemoteFolderPrompt } from "~/machines/remoteFolderPrompt";

const machines = (activeId: string) => ({
  getState: vi.fn(async () => ({
    activeId,
    machines: [
      {
        id: "vps",
        name: "hk-vps",
        kind: "ssh",
        serverId: "srv-hk",
        endpoint: null,
        version: "0.8.0",
        status: "connected",
        message: null,
      },
    ],
  })),
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("remote folder prompt", () => {
  it("names the remote machine only when one is active", async () => {
    expect(await activeRemoteMachineName()).toBeNull();
    vi.stubGlobal("desktopBridge", { machines: machines("local") });
    expect(await activeRemoteMachineName()).toBeNull();
    vi.stubGlobal("desktopBridge", { machines: machines("vps") });
    expect(await activeRemoteMachineName()).toBe("hk-vps");
  });

  it("returns the typed path on that machine", async () => {
    const result = showRemoteFolderPrompt("hk-vps");
    await expect.element(page.getByRole("heading", { name: "Folder on hk-vps" })).toBeVisible();
    const confirm = page.getByRole("button", { name: "Use folder" });
    await expect.element(confirm).toBeDisabled();
    await page.getByRole("textbox", { name: "Folder path" }).fill("  /srv/app  ");
    await confirm.click();
    expect(await result).toBe("/srv/app");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });

  it("accepts only a path that starts with / or ~", async () => {
    const result = showRemoteFolderPrompt("hk-vps");
    const input = page.getByRole("textbox", { name: "Folder path" });
    const confirm = page.getByRole("button", { name: "Use folder" });
    await expect.element(input).toHaveAttribute("placeholder", "/home/user/project");
    await input.fill("srv/app");
    await expect.element(page.getByText("Use a full path that starts with / or ~.")).toBeVisible();
    await expect.element(confirm).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await input.fill("~/code/app");
    await expect
      .element(page.getByText("Use a full path that starts with / or ~."))
      .not.toBeVisible();
    await confirm.click();
    expect(await result).toBe("~/code/app");
  });

  it("resolves null when cancelled", async () => {
    const result = showRemoteFolderPrompt("hk-vps");
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(await result).toBeNull();
  });
});
