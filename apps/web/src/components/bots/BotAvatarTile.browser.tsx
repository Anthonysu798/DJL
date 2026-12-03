import type { BotAvatar } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotAvatarPicker } from "./BotAvatarPicker";
import { BotAvatarTile } from "./BotAvatarTile";
import "../../index.css";

const scout: BotAvatar = { emoji: "🔭", color: "#2563EB", image: null };
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

afterEach(() => cleanup());

describe("BotAvatarTile", () => {
  it("shows the emoji on its color", async () => {
    await render(<BotAvatarTile avatar={scout} size="md" />);
    const tile = page.getByTestId("bot-avatar-tile");
    await expect.element(tile).toHaveTextContent("🔭");
    await expect.element(tile).toHaveStyle({ backgroundColor: "rgb(37, 99, 235)" });
  });

  it("shows the mascot on its color, and the photo over the mascot", async () => {
    await render(<BotAvatarTile avatar={{ ...scout, mascot: "fox" }} size="md" />);
    const tile = page.getByTestId("bot-avatar-tile");
    await expect.element(tile).toHaveStyle({ backgroundColor: "rgb(37, 99, 235)" });
    await expect.element(tile).not.toHaveTextContent("🔭");
    const mascot = tile.element().querySelector("img");
    expect(mascot?.getAttribute("src")).toBe("/bots/mascots/fox.webp");
    expect(mascot?.getAttribute("alt")).toBe("");
    expect(mascot?.getAttribute("draggable")).toBe("false");
    await expect.poll(() => mascot?.naturalWidth).toBeGreaterThan(0);
    await cleanup();

    await render(<BotAvatarTile avatar={{ ...scout, image: PHOTO, mascot: "fox" }} size="md" />);
    const photo = page.getByTestId("bot-avatar-tile").element().querySelector("img");
    expect(photo?.getAttribute("src")).toBe(PHOTO);
  });

  it("shows the photo when set", async () => {
    await render(<BotAvatarTile avatar={{ ...scout, image: PHOTO }} size="lg" />);
    const image = page.getByTestId("bot-avatar-tile").element().querySelector("img");
    expect(image?.getAttribute("src")).toBe(PHOTO);
  });
});

describe("BotAvatarPicker", () => {
  it("picking an emoji keeps the color", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={scout} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await page.getByRole("button", { name: "🦊" }).click();
    expect(onChange).toHaveBeenCalledWith({
      emoji: "🦊",
      color: "#2563EB",
      image: null,
      mascot: null,
    });
  });

  it("shows the 16 mascots first; picking one drops the photo, picking an emoji drops it", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, image: PHOTO }} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await expect.element(page.getByText("Mascots", { exact: true })).toBeVisible();
    const mascots = page.getByRole("button", { name: / mascot$/ });
    expect(mascots.elements()).toHaveLength(16);
    expect(mascots.elements()[0]?.getAttribute("aria-label")).toBe("Fox mascot");
    await page.getByRole("button", { name: "Otter mascot" }).click();
    expect(onChange).toHaveBeenLastCalledWith({ ...scout, image: null, mascot: "otter" });
    await cleanup();

    const next = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, mascot: "otter" }} onChange={next} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await expect
      .element(page.getByRole("button", { name: "Otter mascot" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(page.getByRole("button", { name: "🔭" }))
      .toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "#059669" }).click();
    expect(next).toHaveBeenLastCalledWith({ ...scout, color: "#059669", mascot: "otter" });
    await page.getByRole("button", { name: "🔭" }).click();
    expect(next).toHaveBeenLastCalledWith({ ...scout, mascot: null });
  });

  it("picking a color keeps the emoji", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={scout} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await page.getByRole("button", { name: "#059669" }).click();
    expect(onChange).toHaveBeenCalledWith({ emoji: "🔭", color: "#059669", image: null });
  });

  it("remove photo clears the image", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, image: PHOTO }} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await page.getByRole("button", { name: "Remove photo" }).click();
    expect(onChange).toHaveBeenCalledWith({ ...scout, image: null });
  });
});
