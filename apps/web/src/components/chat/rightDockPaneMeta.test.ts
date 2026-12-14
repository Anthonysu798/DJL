import { describe, expect, it } from "vitest";

import { RIGHT_DOCK_PANE_KINDS } from "~/rightDockStore.logic";
import {
  DOCK_LAUNCHER_MORE_KINDS,
  DOCK_LAUNCHER_TILE_KINDS,
  RIGHT_DOCK_ADD_MENU_KINDS,
  getRightDockPaneMeta,
} from "./rightDockPaneMeta";

describe("RIGHT_DOCK_ADD_MENU_KINDS", () => {
  it("offers the explorer pane but not the chat-driven file pane", () => {
    // The "+" menu surfaces the file-tree explorer; single-file preview tabs are
    // opened by clicking a file reference in chat, not from the add menu.
    expect(RIGHT_DOCK_ADD_MENU_KINDS).toContain("explorer");
    expect(RIGHT_DOCK_ADD_MENU_KINDS).not.toContain("file");
  });

  it("keeps the canonical kind order minus the file, bot, and New tab panes", () => {
    // A bot's details open from its chat header, and only in a bot's chat; the New tab
    // is what offers these kinds.
    expect([...RIGHT_DOCK_ADD_MENU_KINDS]).toEqual(
      RIGHT_DOCK_PANE_KINDS.filter(
        (kind) => kind !== "file" && kind !== "bot" && kind !== "launcher",
      ),
    );
  });

  it("labels the explorer pane", () => {
    expect(getRightDockPaneMeta("explorer").labelKey).toBe("panels.names.explorer");
  });
});

describe("New tab shortcuts", () => {
  it("shows Side chat, Terminal, Browser, and Files as tiles and the rest in its menu", () => {
    expect([...DOCK_LAUNCHER_TILE_KINDS]).toEqual(["sidechat", "terminal", "browser", "explorer"]);
    expect(DOCK_LAUNCHER_MORE_KINDS.map((item) => item.kind)).toEqual(["diff", "git"]);
  });
});
