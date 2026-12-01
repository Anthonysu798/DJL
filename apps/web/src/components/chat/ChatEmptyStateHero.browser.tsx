import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { ChatEmptyStateHero } from "./ChatEmptyStateHero";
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
          presence: "idle",
          starters: ["What changed in AI this week?", "Compare these three products"],
          onStarter: () => {},
        }}
      />,
    );
    await expect.element(page.getByRole("heading", { name: "Hi, I'm Scout" })).toBeVisible();
    await expect
      .element(page.getByRole("img", { name: "Ready" }))
      .toHaveAttribute("data-presence", "idle");
    await expect.element(page.getByText("Finds and checks facts, with sources.")).toBeVisible();
    await expect.element(page.getByText("Try asking", { exact: true })).toBeVisible();
    expect(page.getByTestId("bot-starter").elements()).toHaveLength(2);
    await expect.element(page.getByTestId("bot-starter").first()).toHaveTextContent(/^↳/);
  });

  it('empty description shows "Ask Scout anything."', async () => {
    await render(
      <ChatEmptyStateHero
        projectName={undefined}
        persona={{
          name: "Scout",
          description: "",
          avatar,
          presence: "idle",
          starters: [],
          onStarter: () => {},
        }}
      />,
    );
    await expect.element(page.getByText("Ask Scout anything.", { exact: true })).toBeVisible();
  });

  it("clicking a starter calls onStarter with its text", async () => {
    const onStarter = vi.fn();
    await render(
      <ChatEmptyStateHero
        projectName={undefined}
        persona={{
          name: "Scout",
          description: "",
          avatar,
          presence: "idle",
          starters: ["Plan my week"],
          onStarter,
        }}
      />,
    );
    await page.getByRole("button", { name: "Plan my week", exact: true }).click();
    expect(onStarter).toHaveBeenCalledWith("Plan my week");
  });
});
