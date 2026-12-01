import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotDetailsPane } from "./BotDetailsPane";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[] }));
const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: state.bots })),
    readHome: vi.fn(async () => ({
      botId: "scout",
      homePath: "/Users/me/bots/scout",
      soul: "You find facts and cite them.",
      memory: "2026-11-30: likes tea\n",
    })),
    listOutputs: vi.fn(async () => ({
      files: [
        {
          name: "report.pdf",
          relativePath: "2026/report.pdf",
          size: 2048,
          modifiedAt: "2026-12-01T09:00:00.000Z",
        },
      ],
    })),
    update: vi.fn(async (input: { botId: string }) => ({ ...(state.bots[0] as object), ...input })),
    create: vi.fn(),
    delete: vi.fn(),
    exportBot: vi.fn(async () => ({ fileName: "scout.djlbot.md", text: "", secretFindings: [] })),
  },
  servers: {
    list: vi.fn(async () => ({
      servers: [{ id: "server-lab", name: "Lab box", host: "10.0.0.2" }],
    })),
  },
  plugins: {
    getSnapshot: vi.fn(async () => ({
      sources: [
        {
          id: "djl",
          kind: "djl",
          name: "DJL",
          plugins: [
            { id: "website", displayName: "Website", apps: [], skills: [] },
            { id: "github", displayName: "GitHub", apps: [], skills: [] },
            { id: "notion", displayName: "Notion", apps: [], skills: [] },
          ],
        },
      ],
      installed: [
        { pluginId: "website", enabled: true, installedAt: "2026-11-01T00:00:00.000Z" },
        { pluginId: "github", enabled: true, installedAt: "2026-11-01T00:00:00.000Z" },
        { pluginId: "notion", enabled: false, installedAt: "2026-11-01T00:00:00.000Z" },
      ],
      connections: [],
    })),
  },
  shell: { openPath: vi.fn(async () => {}), showInFolder: vi.fn(async () => {}) },
  provider: { listSkillsCatalog: vi.fn(async () => ({ skills: [] })) },
  harnesses: { listAccounts: vi.fn(async () => ({ accounts: [] })) },
  server: { getConfig: vi.fn(async () => ({ keybindings: [], providers: [] })) },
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
  useNavigate: () => vi.fn(),
}));

const scout: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/Users/me/bots/scout",
  name: "Scout",
  description: "Finds and checks facts",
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

const renderPane = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotDetailsPane botId={scout.id} threadId={ThreadId.makeUnsafe("thread-1")} />
    </QueryClientProvider>,
  );

afterEach(async () => {
  // cleanup is async: a render that starts before it settles is torn down with the old one.
  await cleanup();
  for (const group of [api.bots, api.shell]) {
    for (const fn of Object.values(group)) fn.mockClear();
  }
});

describe("BotDetailsPane", () => {
  it("toggling Ask before acting saves permission ask", async () => {
    state.bots = [scout];
    await renderPane();
    await page.getByRole("switch", { name: "Ask before acting" }).click();
    await vi.waitFor(() =>
      expect(api.bots.update).toHaveBeenCalledWith({ botId: "scout", permission: "ask" }),
    );
  });

  it("choosing apps saves appIds; All my apps saves null", async () => {
    state.bots = [scout];
    await renderPane();
    // Only installed apps that are on are offered.
    await expect.element(page.getByRole("checkbox", { name: "Website" })).toBeChecked();
    expect(page.getByRole("checkbox", { name: "Notion" }).elements()).toHaveLength(0);
    await page.getByRole("checkbox", { name: "GitHub" }).click();
    await vi.waitFor(() =>
      expect(api.bots.update).toHaveBeenCalledWith({ botId: "scout", appIds: ["website"] }),
    );

    state.bots = [{ ...scout, appIds: ["website"] }];
    await cleanup();
    api.bots.update.mockClear();
    await renderPane();
    await expect.element(page.getByRole("checkbox", { name: "GitHub" })).not.toBeChecked();
    await page.getByRole("checkbox", { name: "All my apps" }).click();
    await vi.waitFor(() =>
      expect(api.bots.update).toHaveBeenCalledWith({ botId: "scout", appIds: null }),
    );
  });

  it("Runs on lists servers and saves serverId", async () => {
    state.bots = [scout];
    await renderPane();
    await page.getByRole("combobox", { name: "Runs on" }).click();
    await expect.element(page.getByRole("option", { name: "This computer" })).toBeVisible();
    await page.getByRole("option", { name: "Lab box" }).click();
    await vi.waitFor(() =>
      expect(api.bots.update).toHaveBeenCalledWith({
        botId: "scout",
        serverId: "server-lab",
        computerUse: false,
      }),
    );
  });

  it("a failed save says so inline", async () => {
    state.bots = [scout];
    api.bots.update.mockRejectedValueOnce(new Error("disk full"));
    await renderPane();
    await page.getByRole("switch", { name: "Read replies aloud" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't save the bot. Try again.");
  });

  it("the library lists outputs and shows one in its folder", async () => {
    state.bots = [scout];
    await renderPane();
    await expect.element(page.getByText("report.pdf", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Show report.pdf in folder" }).click();
    await vi.waitFor(() =>
      expect(api.shell.showInFolder).toHaveBeenCalledWith(
        "/Users/me/bots/scout/outputs/2026/report.pdf",
      ),
    );
  });

  it("deleted bot shows This bot was deleted", async () => {
    state.bots = [];
    await renderPane();
    await expect.element(page.getByText("This bot was deleted.")).toBeVisible();
  });
});
