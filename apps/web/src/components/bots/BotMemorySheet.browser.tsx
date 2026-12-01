import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotMemorySheet } from "./BotMemorySheet";
import "../../index.css";

const OLD_REF = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
const NEW_REF = "f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5";

const state = vi.hoisted(() => ({
  memory: "",
  entries: [] as { ref: string; at: string; added: number; removed: number }[],
}));
const api = vi.hoisted(() => ({
  bots: {
    readHome: vi.fn(async () => ({
      botId: "scout",
      homePath: "/Users/me/bots/scout",
      soul: "You find facts.",
      memory: state.memory,
    })),
    memoryHistory: vi.fn(async () => ({ entries: state.entries })),
    writeMemory: vi.fn(async (input: { botId: string; memory: string }) => {
      state.memory = input.memory;
      return { botId: "scout", homePath: "/Users/me/bots/scout", soul: "", memory: input.memory };
    }),
    restoreMemory: vi.fn(async (_input: { botId: string; ref: string }) => {
      state.memory = "likes coffee\n";
      state.entries = [
        {
          ref: "0011223344556677889900112233445566778899",
          at: "2026-12-01T12:00:00.000Z",
          added: 1,
          removed: 1,
        },
        ...state.entries,
      ];
      return { botId: "scout", homePath: "/Users/me/bots/scout", soul: "", memory: state.memory };
    }),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));

const scout: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/Users/me/bots/scout",
  name: "Scout",
  description: "",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [],
  starters: [],
  presetId: null,
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "auto",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

const renderSheet = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotMemorySheet bot={scout} open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );

const editor = () => page.getByRole("textbox", { name: "Memory" });

afterEach(async () => {
  await cleanup();
  state.memory = "";
  state.entries = [];
  vi.clearAllMocks();
});

describe("BotMemorySheet", () => {
  it("shows the memory and its history as dated +N −M entries", async () => {
    state.memory = "likes tea\n";
    state.entries = [
      { ref: NEW_REF, at: "2026-11-30T09:00:00.000Z", added: 3, removed: 1 },
      { ref: OLD_REF, at: "2026-11-20T09:00:00.000Z", added: 2, removed: 0 },
    ];
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    await expect.element(page.getByText("+3 −1")).toBeVisible();
    await expect.element(page.getByText("+2 −0")).toBeVisible();
    expect(page.getByRole("button", { name: /^Restore this version/ }).elements()).toHaveLength(2);
    expect(page.getByText("Nov 30, 2026", { exact: false }).elements().length).toBeGreaterThan(0);
  });

  it("an empty history says so", async () => {
    await renderSheet();
    await expect.element(page.getByText("No history yet")).toBeVisible();
  });

  it("restore calls bots.restoreMemory and refreshes the text", async () => {
    state.memory = "likes tea\n";
    state.entries = [
      { ref: NEW_REF, at: "2026-11-30T09:00:00.000Z", added: 1, removed: 0 },
      { ref: OLD_REF, at: "2026-11-20T09:00:00.000Z", added: 1, removed: 0 },
    ];
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    const restoreButtons = page.getByRole("button", { name: /^Restore this version/ });
    await restoreButtons.nth(1).click();
    await expect
      .element(page.getByText("The current memory is saved in history first."))
      .toBeVisible();
    expect(api.bots.restoreMemory).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    expect(api.bots.restoreMemory).toHaveBeenCalledWith({ botId: "scout", ref: OLD_REF });
    await expect.element(editor()).toHaveValue("likes coffee\n");
    await expect.element(page.getByText("+1 −1")).toBeVisible();
  });

  it("a failed restore says so and keeps the text", async () => {
    state.memory = "likes tea\n";
    state.entries = [{ ref: OLD_REF, at: "2026-11-20T09:00:00.000Z", added: 1, removed: 0 }];
    api.bots.restoreMemory.mockRejectedValueOnce(new Error("gone"));
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    await page.getByRole("button", { name: /^Restore this version/ }).click();
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't restore this version. Pick another one or try again.");
    await expect.element(editor()).toHaveValue("likes tea\n");
  });

  it("saves edits, and a failed save says so inline", async () => {
    state.memory = "likes tea\n";
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    const save = page.getByRole("button", { name: "Save memory" });
    await expect.element(save).toBeDisabled();
    await editor().fill("likes green tea\n");
    await save.click();
    expect(api.bots.writeMemory).toHaveBeenCalledWith({
      botId: "scout",
      memory: "likes green tea\n",
    });
    await expect.element(save).toBeDisabled();

    api.bots.writeMemory.mockRejectedValueOnce(new Error("disk full"));
    await editor().fill("likes oolong\n");
    await save.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't save the memory. Try again.");
    await expect.element(editor()).toHaveValue("likes oolong\n");
  });
});
