import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { useBotCallStore } from "~/bots/botCallStore";

import { BotsHomeScreen } from "./BotsHomeScreen";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[], voice: true }));
const openBotChat = vi.hoisted(() => vi.fn(async (_bot: unknown) => "t-latest" as string | null));

const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: state.bots })),
    create: vi.fn(),
  },
  provider: { listSkillsCatalog: vi.fn(async () => ({ skills: [] })) },
  harnesses: { listAccounts: vi.fn(async () => ({ accounts: [] })) },
  server: {
    getConfig: vi.fn(async () => ({
      keybindings: [],
      providers: [
        {
          provider: "codex",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          checkedAt: "2026-12-01T10:00:00.000Z",
          voiceTranscriptionAvailable: state.voice,
        },
      ],
    })),
  },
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
  state.voice = true;
  openBotChat.mockClear();
  useBotCallStore.getState().close();
});

describe("BotsHomeScreen", () => {
  it("empty state invites creating the first bot", async () => {
    await renderScreen();
    await expect.element(page.getByRole("heading", { name: "Your team" })).toBeVisible();
    await expect.element(page.getByText("No bots yet")).toBeVisible();
    await page.getByRole("button", { name: "Create your first bot" }).click();
    await expect.element(page.getByRole("dialog")).toBeVisible();
  });

  it("home shows a card per bot with Chat and Call", async () => {
    state.bots = [makeBot("a", "Scout"), makeBot("b", "Quill")];
    await renderScreen();
    await expect.element(page.getByText("Scout", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Scout helps.", { exact: true })).toBeVisible();
    expect(page.getByTestId("bot-card").elements()).toHaveLength(2);
    expect(page.getByRole("button", { name: "Chat", exact: true }).elements()).toHaveLength(2);
    await expect
      .element(page.getByRole("button", { name: "Call", exact: true }).first())
      .toBeVisible();
    expect(page.getByRole("button", { name: "Call", exact: true }).elements()).toHaveLength(2);
    expect(page.getByText("No chats yet", { exact: true }).elements()).toHaveLength(2);
  });

  it("Call is hidden when voice input is unavailable", async () => {
    state.voice = false;
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await expect.element(page.getByRole("button", { name: "Chat", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Call", exact: true }).elements()).toHaveLength(0);
  });

  it("Chat opens the bot", async () => {
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await page.getByRole("button", { name: "Chat", exact: true }).click();
    expect(openBotChat).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
    expect(useBotCallStore.getState().openThreadId).toBeNull();
  });

  it("Call opens the bot's latest chat and starts a call there", async () => {
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await page.getByRole("button", { name: "Call", exact: true }).click();
    expect(openBotChat).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
    await expect
      .poll(() => useBotCallStore.getState().openThreadId)
      .toBe(ThreadId.makeUnsafe("t-latest"));
  });

  it("Templates tab lists the 9 templates", async () => {
    await renderScreen();
    await page.getByRole("tab", { name: "Templates" }).click();
    await expect.element(page.getByTestId("bot-template").first()).toBeVisible();
    expect(page.getByTestId("bot-template").elements()).toHaveLength(9);
  });

  it("a template card opens the dialog on that template", async () => {
    await renderScreen();
    await page.getByRole("tab", { name: "Templates" }).click();
    await page.getByRole("button", { name: /^Translator/ }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Translator");
  });

  it("New group with bots shows from two bots and opens the picker", async () => {
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await expect.element(page.getByText("Scout", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "New group with bots" }).elements()).toHaveLength(0);
    await cleanup();
    state.bots = [makeBot("a", "Scout"), makeBot("b", "Quill")];
    await renderScreen();
    await page.getByRole("button", { name: "New group with bots" }).click();
    await expect.element(page.getByRole("checkbox", { name: "Quill" })).toBeVisible();
  });

  it("Import opens the import dialog", async () => {
    await renderScreen();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect.element(page.getByRole("tab", { name: "Paste" })).toBeVisible();
  });
});
