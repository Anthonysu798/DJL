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

  it("draws a buddy in its color with no box behind it, and the photo over the buddy", async () => {
    await render(<BotAvatarTile avatar={{ ...scout, mascot: "pip" }} size="md" />);
    const tile = page.getByTestId("bot-avatar-tile");
    await expect.element(tile).not.toHaveTextContent("🔭");
    // No tile color: the color goes on the buddy's body.
    expect(tile.element().getAttribute("style")).toBeNull();
    const body = tile.element().querySelector("svg g[stroke]");
    expect(body?.getAttribute("fill")).toBe("#2563EB");
    await cleanup();

    await render(<BotAvatarTile avatar={{ ...scout, image: PHOTO, mascot: "pip" }} size="md" />);
    const photo = page.getByTestId("bot-avatar-tile").element().querySelector("img");
    expect(photo?.getAttribute("src")).toBe(PHOTO);
  });

  it("shows an earlier animal mascot as a buddy", async () => {
    await render(<BotAvatarTile avatar={{ ...scout, mascot: "fox" }} size="md" />);
    const tile = page.getByTestId("bot-avatar-tile").element();
    expect(tile.querySelector("img")).toBeNull();
    expect(tile.querySelector("svg")).not.toBeNull();
  });

  it("shows the photo when set", async () => {
    await render(<BotAvatarTile avatar={{ ...scout, image: PHOTO }} size="lg" />);
    const image = page.getByTestId("bot-avatar-tile").element().querySelector("img");
    expect(image?.getAttribute("src")).toBe(PHOTO);
  });
});

describe("BotAvatarPicker", () => {
  it("shows the 48 buddies; picking one drops the photo and takes its own color", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, image: PHOTO }} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await expect.element(page.getByText("Character", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Pip", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Juno", exact: true }).elements()).toHaveLength(1);
    await page.getByRole("button", { name: "Mango", exact: true }).click();
    expect(onChange).toHaveBeenLastCalledWith({
      ...scout,
      color: "#FFB517",
      image: null,
      mascot: "mango",
    });
  });

  it("marks the chosen buddy, and a color keeps it", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, mascot: "mango" }} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await expect
      .element(page.getByRole("button", { name: "Mango", exact: true }))
      .toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "#00AB70" }).click();
    expect(onChange).toHaveBeenLastCalledWith({
      ...scout,
      color: "#00AB70",
      image: null,
      mascot: "mango",
    });
  });

  it("a color on an emoji picture gives it a buddy", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={scout} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await page.getByRole("button", { name: "#00AB70" }).click();
    expect(onChange).toHaveBeenCalledWith({
      ...scout,
      color: "#00AB70",
      image: null,
      mascot: "pip",
    });
  });

  it("remove photo clears the image", async () => {
    const onChange = vi.fn();
    await render(<BotAvatarPicker value={{ ...scout, image: PHOTO }} onChange={onChange} />);
    await page.getByRole("button", { name: "Picture", exact: true }).click();
    await page.getByRole("button", { name: "Remove photo" }).click();
    expect(onChange).toHaveBeenCalledWith({ ...scout, image: null });
  });
});
