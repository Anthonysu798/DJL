import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { SidebarBotsSection } from "./SidebarBotsSection";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[] }));
const openBotChat = vi.hoisted(() => vi.fn(async () => {}));
const navigate = vi.hoisted(() => vi.fn());

const api = vi.hoisted(() => ({
  bots: { list: vi.fn(async () => ({ bots: state.bots })) },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/hooks/useOpenBotChat", () => ({ useOpenBotChat: () => openBotChat }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

const makeBot = (id: string, name: string, extra: Partial<Bot> = {}): Bot => ({
  id: BotId.makeUnsafe(id),
  projectId: ProjectId.makeUnsafe(`p-${id}`),
  homePath: `/tmp/bots/${id}`,
  name,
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
  ...extra,
});

const renderSection = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SidebarBotsSection />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  state.bots = [];
  openBotChat.mockClear();
  navigate.mockClear();
});

describe("SidebarBotsSection", () => {
  it("lists bots and opens one on click", async () => {
    state.bots = [makeBot("a", "Scout"), makeBot("b", "Quill")];
    await renderSection();
    await page.getByRole("button", { name: "Quill", exact: true }).click();
    expect(openBotChat).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
  });

  it("shows at most 8 bots and links to all bots", async () => {
    state.bots = Array.from({ length: 10 }, (_, index) => makeBot(`b${index}`, `Bot ${index}`));
    await renderSection();
    await expect.element(page.getByRole("button", { name: "Bot 0", exact: true })).toBeVisible();
    expect(page.getByTestId("sidebar-bot-row").elements()).toHaveLength(8);
    await page.getByRole("button", { name: "All buddies" }).click();
    expect(navigate).toHaveBeenCalledWith({ to: "/bots" });
  });

  it("renders nothing when there are no bots", async () => {
    await renderSection();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(page.getByTestId("sidebar-bot-row").elements()).toHaveLength(0);
    expect(document.body.textContent).not.toContain("All buddies");
  });

  it("leaves hidden bots out and lists pinned bots first", async () => {
    state.bots = [
      makeBot("a", "Scout"),
      makeBot("b", "Quill", { pinned: true }),
      makeBot("c", "Ghost", { hidden: true }),
    ];
    await renderSection();
    await expect.element(page.getByRole("button", { name: "Scout", exact: true })).toBeVisible();
    const names = page
      .getByTestId("sidebar-bot-row")
      .elements()
      .map((row) => row.getAttribute("aria-label"));
    expect(names).toEqual(["Quill", "Scout"]);
  });
});
