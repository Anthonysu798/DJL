import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { ChatEmptyStateHero } from "./ChatEmptyStateHero";
import { ChatHeaderBotPersona } from "./ChatHeaderBotPersona";
import "../../index.css";

const avatar = { emoji: "🔭", color: "#2563EB", image: null } as const;

afterEach(() => cleanup());

describe("bot persona in a chat", () => {
  it("persona shows name, description and starters", async () => {
    await render(
      <ChatEmptyStateHero
        projectName={undefined}
        persona={{
          name: "Scout",
          description: "Finds and checks facts, with sources.",
          avatar,
          starters: ["What changed in AI this week?", "Compare these three products"],
          onStarter: () => {},
        }}
      />,
    );
    await expect.element(page.getByRole("heading", { name: "Scout" })).toBeVisible();
    await expect.element(page.getByText("Finds and checks facts, with sources.")).toBeVisible();
    expect(page.getByTestId("bot-starter").elements()).toHaveLength(2);
  });

  it('empty description shows "Ask Scout anything."', async () => {
    await render(
      <ChatEmptyStateHero
        projectName={undefined}
        persona={{ name: "Scout", description: "", avatar, starters: [], onStarter: () => {} }}
      />,
    );
    await expect.element(page.getByText("Ask Scout anything.", { exact: true })).toBeVisible();
  });

  it("clicking a starter calls onStarter with its text", async () => {
    const onStarter = vi.fn();
    await render(
      <ChatEmptyStateHero
        projectName={undefined}
        persona={{ name: "Scout", description: "", avatar, starters: ["Plan my week"], onStarter }}
      />,
    );
    await page.getByRole("button", { name: "Plan my week" }).click();
    expect(onStarter).toHaveBeenCalledWith("Plan my week");
  });

  it("persona shows the bot name and opens settings", async () => {
    const onOpenSettings = vi.fn();
    const onNewChat = vi.fn();
    await render(
      <ChatHeaderBotPersona
        name="Scout"
        avatar={avatar}
        onOpenSettings={onOpenSettings}
        onNewChat={onNewChat}
      />,
    );
    await page.getByRole("button", { name: "Scout" }).click();
    expect(onOpenSettings).toHaveBeenCalled();
    await page.getByRole("button", { name: "New chat" }).click();
    expect(onNewChat).toHaveBeenCalled();
  });
});
