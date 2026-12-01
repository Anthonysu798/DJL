import type { BotAvatar } from "@djl/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotPresenceAvatar } from "./BotPresenceAvatar";
import "../../index.css";

const scout: BotAvatar = { emoji: "🔭", color: "#2563EB", image: null };

afterEach(() => cleanup());

describe("BotPresenceAvatar", () => {
  it("renders data-presence and an accessible status label", async () => {
    await render(<BotPresenceAvatar avatar={scout} presence="working" size="md" />);
    const avatar = page.getByRole("img", { name: "Working…" });
    await expect.element(avatar).toHaveAttribute("data-presence", "working");
    await expect.element(avatar).toHaveAttribute("title", "Working…");
    await expect.element(page.getByTestId("bot-avatar-tile")).toHaveTextContent("🔭");
  });

  it("is 32 px at md and 96 px at xl", async () => {
    await render(
      <>
        <BotPresenceAvatar avatar={scout} presence="idle" size="md" />
        <BotPresenceAvatar avatar={scout} presence="idle" size="xl" />
      </>,
    );
    const [md, xl] = page.getByTestId("bot-avatar-tile").elements();
    expect(md?.getBoundingClientRect().width).toBe(32);
    expect(xl?.getBoundingClientRect().width).toBe(96);
  });

  it("idle shows no ring or dot; blocked shows a still red dot", async () => {
    await render(<BotPresenceAvatar avatar={scout} presence="idle" size="lg" />);
    const idleLocator = page.getByRole("img", { name: "Ready" });
    await expect.element(idleLocator).toBeInTheDocument();
    const idle = idleLocator.element();
    expect(idle.querySelector("[data-presence-mark]")).toBeNull();
    cleanup();

    await render(<BotPresenceAvatar avatar={scout} presence="blocked" size="lg" />);
    const blockedLocator = page.getByRole("img", { name: "Something went wrong" });
    await expect.element(blockedLocator).toBeInTheDocument();
    const blocked = blockedLocator.element();
    const dot = blocked.querySelector<HTMLElement>("[data-presence-mark='dot']");
    expect(dot).not.toBeNull();
    expect(getComputedStyle(dot!).animationName).toBe("none");
  });

  it("done shows a bot-color dot and a one-shot check", async () => {
    await render(<BotPresenceAvatar avatar={scout} presence="done" size="md" />);
    const locator = page.getByRole("img", { name: "Done" });
    await expect.element(locator).toBeInTheDocument();
    const done = locator.element();
    const dot = done.querySelector<HTMLElement>("[data-presence-mark='dot']");
    expect(getComputedStyle(dot!).backgroundColor).toBe("rgb(37, 99, 235)");
    const check = done.querySelector<HTMLElement>("[data-presence-mark='check']");
    expect(getComputedStyle(check!).animationIterationCount).toBe("1");
  });
});
