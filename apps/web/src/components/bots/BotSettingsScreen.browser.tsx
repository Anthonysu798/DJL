import { type Bot, type BotCreateInput, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotSettingsScreen } from "./BotSettingsScreen";
import "../../index.css";

const navigate = vi.hoisted(() => vi.fn());
const scout = vi.hoisted(() => ({ value: null as unknown }));
const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: scout.value ? [scout.value] : [] })),
    readHome: vi.fn(async () => ({
      botId: "scout",
      homePath: "/Users/me/.djl/userdata/bots/scout",
      soul: "Old soul",
      memory: "2026-11-30: likes tea\n",
    })),
    update: vi.fn(async (input: { botId: string }) => ({ ...(scout.value as object), ...input })),
    writeMemory: vi.fn(async (input: { memory: string }) => ({
      botId: "scout",
      homePath: "/Users/me/.djl/userdata/bots/scout",
      soul: "Old soul",
      memory: input.memory,
    })),
    delete: vi.fn(async () => ({ botId: "scout", homePath: "/Users/me/.djl/userdata/bots/scout" })),
    create: vi.fn(async (input: BotCreateInput) => ({ ...input, id: "scout-copy" })),
    exportBot: vi.fn(async () => ({ fileName: "scout.djlbot.md", text: "", secretFindings: [] })),
  },
  provider: { listSkillsCatalog: vi.fn(async () => ({ skills: [] })) },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/hooks/useOpenBotChat", () => ({ useOpenBotChat: () => vi.fn() }));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: () => <span data-testid="model-picker" />,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

const bot: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/Users/me/.djl/userdata/bots/scout",
  name: "Scout",
  description: "Finds facts.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [],
  starters: [],
  presetId: "researcher",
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

const renderScreen = (botId = "scout") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotSettingsScreen botId={BotId.makeUnsafe(botId)} />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  navigate.mockClear();
  for (const fn of Object.values(api.bots)) fn.mockClear();
});

describe("BotSettingsScreen", () => {
  it("editing the soul shows the save bar and the new-chats note", async () => {
    scout.value = bot;
    await renderScreen();
    const soul = page.getByRole("textbox", { name: "Soul", exact: true });
    await expect.element(soul).toHaveValue("Old soul");
    await soul.fill("New soul");
    await expect.element(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await expect.element(page.getByText("Changes apply to new chats.")).toBeVisible();
  });

  it("Save sends only the soul", async () => {
    scout.value = bot;
    await renderScreen();
    await page.getByRole("textbox", { name: "Soul", exact: true }).fill("New soul");
    await page.getByRole("button", { name: "Save changes" }).click();
    await vi.waitFor(() => expect(api.bots.update).toHaveBeenCalled());
    expect(api.bots.update).toHaveBeenCalledWith({ botId: "scout", soul: "New soul" });
  });

  it("memory saves on its own", async () => {
    scout.value = bot;
    await renderScreen();
    const memory = page.getByRole("textbox", { name: "Memory", exact: true });
    await expect.element(memory).toHaveValue("2026-11-30: likes tea\n");
    await memory.fill("2026-12-01: prefers short answers\n");
    await page.getByRole("button", { name: "Save memory" }).click();
    await vi.waitFor(() =>
      expect(api.bots.writeMemory).toHaveBeenCalledWith({
        botId: "scout",
        memory: "2026-12-01: prefers short answers\n",
      }),
    );
  });

  it("Delete asks, then deletes and leaves", async () => {
    scout.value = bot;
    await renderScreen();
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect
      .element(page.getByText("/Users/me/.djl/userdata/bots/scout", { exact: false }))
      .toBeVisible();
    await page.getByRole("button", { name: "Delete buddy" }).click();
    await vi.waitFor(() => expect(api.bots.delete).toHaveBeenCalledWith({ botId: "scout" }));
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/bots" }));
  });

  it('Duplicate creates "Scout copy"', async () => {
    scout.value = bot;
    await renderScreen();
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await vi.waitFor(() =>
      expect(api.bots.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Scout copy", soul: "Old soul", presetId: "researcher" }),
      ),
    );
  });

  it("unknown bot shows that it was deleted", async () => {
    scout.value = null;
    await renderScreen("missing");
    await expect.element(page.getByText("This buddy was deleted.")).toBeVisible();
  });
  it("header buttons read Chat and Share", async () => {
    scout.value = bot;
    await renderScreen();
    await expect.element(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Chat", exact: true })).toBeVisible();
  });
  it("saving memory keeps an unsaved soul edit", async () => {
    scout.value = bot;
    let memory = "2026-11-30: likes tea\n";
    api.bots.readHome.mockImplementation(async () => ({
      botId: "scout",
      homePath: "/Users/me/.djl/userdata/bots/scout",
      soul: "Old soul",
      memory,
    }));
    api.bots.writeMemory.mockImplementation(async (input: { memory: string }) => {
      memory = input.memory;
      return {
        botId: "scout",
        homePath: "/Users/me/.djl/userdata/bots/scout",
        soul: "Old soul",
        memory,
      };
    });
    await renderScreen();
    const soul = page.getByRole("textbox", { name: "Soul", exact: true });
    await expect.element(soul).toHaveValue("Old soul");
    await soul.fill("New soul");
    await page.getByRole("textbox", { name: "Memory", exact: true }).fill("2026-12-01: tea\n");
    await page.getByRole("button", { name: "Save memory" }).click();
    await vi.waitFor(() => expect(api.bots.writeMemory).toHaveBeenCalled());
    await vi.waitFor(() => expect(api.bots.readHome.mock.calls.length).toBeGreaterThan(1));
    await expect.element(soul).toHaveValue("New soul");
  });

  it("a failed save says so", async () => {
    scout.value = bot;
    api.bots.update.mockRejectedValueOnce(new Error("boom"));
    await renderScreen();
    await page.getByRole("textbox", { name: "Soul", exact: true }).fill("New soul");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect
      .element(page.getByText("Couldn't save the buddy. Try again.", { exact: true }))
      .toBeVisible();
  });
});
