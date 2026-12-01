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
    expect(onChange).toHaveBeenCalledWith({ emoji: "🦊", color: "#2563EB", image: null });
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
