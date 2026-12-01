import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotsHomeScreen } from "./BotsHomeScreen";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[] }));
const openBotChat = vi.hoisted(() => vi.fn(async () => {}));

const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: state.bots })),
    create: vi.fn(),
  },
  provider: { listSkillsCatalog: vi.fn(async () => ({ skills: [] })) },
  harnesses: { listAccounts: vi.fn(async () => ({ accounts: [] })) },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/hooks/useOpenBotChat", () => ({ useOpenBotChat: () => openBotChat }));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: () => <span data-testid="model-picker" />,
}));
vi.mock("~/bots/useDefaultBotModelSelection", () => ({
  useDefaultBotModelSelection: () => ({ provider: "codex", model: "gpt-5.5" }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));

const makeBot = (id: string, name: string): Bot => ({
  id: BotId.makeUnsafe(id),
  projectId: ProjectId.makeUnsafe(`p-${id}`),
  homePath: `/tmp/bots/${id}`,
  name,
  description: `${name} helps.`,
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
});

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotsHomeScreen />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  state.bots = [];
  openBotChat.mockClear();
});

describe("BotsHomeScreen", () => {
  it("empty state offers New bot", async () => {
    await renderScreen();
    await expect.element(page.getByText("No bots yet")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "New bot" }).first()).toBeVisible();
  });

  it("lists bots with Chat buttons", async () => {
    state.bots = [makeBot("a", "Scout"), makeBot("b", "Quill")];
    await renderScreen();
    await expect.element(page.getByText("Scout", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Chat", exact: true }).elements()).toHaveLength(2);
  });

  it("Chat opens the bot", async () => {
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await page.getByRole("button", { name: "Chat", exact: true }).click();
    expect(openBotChat).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
  });

  it("a template card opens the dialog on that template", async () => {
    await renderScreen();
    await page.getByRole("button", { name: /^Translator/ }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Translator");
  });
  it("Import opens the import dialog", async () => {
    await renderScreen();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect.element(page.getByRole("tab", { name: "Paste" })).toBeVisible();
  });
});
