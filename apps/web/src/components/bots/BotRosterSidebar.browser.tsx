import { type Bot, BotId, ProjectId, ThreadId, TurnId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { useStore } from "~/store";
import type { SidebarThreadSummary } from "~/types";

import { BotRosterSidebar } from "./BotRosterSidebar";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[] }));
const openBotChat = vi.hoisted(() => vi.fn(async () => {}));
const navigate = vi.hoisted(() => vi.fn());

const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: state.bots })),
    update: vi.fn(async (input: { botId: string; pinned?: boolean; hidden?: boolean }) => {
      const bots = state.bots as Array<{ id: string }>;
      const index = bots.findIndex((entry) => entry.id === input.botId);
      const updated = { ...(bots[index] as { id: string }), ...input };
      state.bots = bots.with(index, updated);
      return updated;
    }),
  },
  server: { getConfig: vi.fn(async () => ({ keybindings: [] })) },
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

const TURN = TurnId.makeUnsafe("turn-1");

const summary = (
  botId: string,
  overrides: Partial<SidebarThreadSummary> = {},
): SidebarThreadSummary => ({
  id: ThreadId.makeUnsafe(`t-${botId}`),
  projectId: ProjectId.makeUnsafe(`p-${botId}`),
  title: "Chat",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  session: null,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
  latestTurn: null,
  latestUserMessageAt: null,
  hasPendingApprovals: false,
  hasPendingUserInput: false,
  hasActionableProposedPlan: false,
  hasLiveTailWork: false,
  ...overrides,
});

const setThreads = (threads: SidebarThreadSummary[]) =>
  useStore.setState({
    threadIds: threads.map((thread) => thread.id),
    sidebarThreadSummaryById: Object.fromEntries(threads.map((thread) => [thread.id, thread])),
  });

const renderRoster = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotRosterSidebar />
    </QueryClientProvider>,
  );

const row = (name: string) => page.getByRole("button", { name: new RegExp(`^${name}\\b`) });

afterEach(() => {
  cleanup();
  state.bots = [];
  setThreads([]);
  openBotChat.mockClear();
  navigate.mockClear();
  api.bots.update.mockClear();
});

describe("BotRosterSidebar", () => {
  it("shows unread dot and attention badge", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("quill", "Quill")];
    setThreads([
      summary("scout", {
        latestTurn: {
          turnId: TURN,
          state: "completed",
          requestedAt: "2026-12-01T10:00:00.000Z",
          startedAt: "2026-12-01T10:00:01.000Z",
          completedAt: "2026-12-01T10:01:00.000Z",
          assistantMessageId: null,
        },
        lastVisitedAt: "2026-12-01T10:00:30.000Z",
      }),
      summary("quill", {
        hasPendingApprovals: true,
        session: {
          provider: "codex",
          status: "running",
          activeTurnId: TURN,
          createdAt: "2026-12-01T10:00:00.000Z",
          updatedAt: "2026-12-01T10:00:05.000Z",
          orchestrationStatus: "running",
        },
      }),
    ]);
    await renderRoster();

    await expect.element(row("Scout")).toBeVisible();
    expect(
      row("Scout").element().querySelector("[data-testid='bot-roster-unread']"),
    ).not.toBeNull();
    expect(row("Scout").element().querySelector("[data-testid='bot-roster-attention']")).toBeNull();

    await expect.element(row("Quill")).toHaveAccessibleName(/Waiting for approval/);
    expect(
      row("Quill").element().querySelector("[data-testid='bot-roster-attention']"),
    ).not.toBeNull();
    expect(row("Quill").element().querySelector("[data-testid='bot-roster-unread']")).toBeNull();

    // The avatar is decoration; the row's text says who it is and what it is doing.
    expect(page.getByRole("img", { name: "Done" }).elements()).toHaveLength(0);
    expect(page.getByRole("img", { name: "Needs your answer" }).elements()).toHaveLength(0);
  });

  it("shows No chats yet for a bot without chats and opens it on click", async () => {
    state.bots = [makeBot("scout", "Scout")];
    await renderRoster();
    await expect.element(row("Scout")).toHaveAccessibleName(/No chats yet/);
    await row("Scout").click();
    expect(openBotChat).toHaveBeenCalledWith(expect.objectContaining({ id: "scout" }));
  });

  it("pin moves a bot to the top", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("quill", "Quill")];
    setThreads([summary("scout", { updatedAt: "2026-12-01T11:00:00.000Z" })]);
    await renderRoster();

    await expect.element(row("Quill")).toBeVisible();
    expect(page.getByTestId("bot-roster-row").elements()[0]?.textContent).toContain("Scout");

    await page
      .getByTestId("bot-roster-item")
      .filter({ hasText: "Quill" })
      .getByRole("button", { name: "More for Quill" })
      .click();
    await page.getByRole("menuitem", { name: "Pin", exact: true }).click();

    expect(api.bots.update).toHaveBeenCalledWith({ botId: "quill", pinned: true });
    await expect.element(page.getByText("Pinned", { exact: true })).toBeVisible();
    await expect
      .poll(() => page.getByTestId("bot-roster-row").elements()[0]?.textContent)
      .toContain("Quill");
  });

  it("hidden bots collapse under Hidden buddies", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("ghost", "Ghost", { hidden: true })];
    await renderRoster();

    await expect.element(row("Scout")).toBeVisible();
    const toggle = page.getByRole("button", { name: /Hidden buddies/ });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    expect(row("Ghost").elements()).toHaveLength(0);

    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(row("Ghost")).toBeVisible();
  });

  it("leaves Mod+1..9 to the sidebar and reports visible bots in jump order", async () => {
    state.bots = [
      makeBot("scout", "Scout"),
      makeBot("quill", "Quill"),
      makeBot("ghost", "Ghost", { hidden: true }),
    ];
    setThreads([summary("scout", { updatedAt: "2026-12-01T11:00:00.000Z" })]);
    const onJumpTargetsChange = vi.fn();
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <BotRosterSidebar onJumpTargetsChange={onJumpTargetsChange} />
      </QueryClientProvider>,
    );
    await expect.element(row("Quill")).toBeVisible();

    const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "1", code: "Digit1", bubbles: true, ...mod }),
    );

    // One handler (the Sidebar's, with the full terminal context) owns the shortcut.
    expect(openBotChat).not.toHaveBeenCalled();
    const targets = onJumpTargetsChange.mock.lastCall?.[0] as Bot[] | undefined;
    expect(targets?.map((bot) => bot.id)).toEqual(["scout", "quill"]);
  });

  it("opens Hidden buddies when the active bot is hidden, also after mount", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("ghost", "Ghost", { hidden: true })];
    const client = new QueryClient();
    const screen = await render(
      <QueryClientProvider client={client}>
        <BotRosterSidebar activeProjectId="p-scout" />
      </QueryClientProvider>,
    );
    const toggle = page.getByRole("button", { name: /Hidden buddies/ });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");

    await screen.rerender(
      <QueryClientProvider client={client}>
        <BotRosterSidebar activeProjectId="p-ghost" />
      </QueryClientProvider>,
    );
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(row("Ghost")).toBeVisible();
  });

  it("names each row's more button after its bot", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("quill", "Quill")];
    await renderRoster();
    await expect
      .element(page.getByRole("button", { name: "More for Quill", exact: true }))
      .toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "More for Scout", exact: true }))
      .toBeInTheDocument();
  });

  it("the + menu starts a new group with bots", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("quill", "Quill")];
    await renderRoster();
    await page.getByRole("button", { name: "Add a buddy", exact: true }).click();
    await page.getByRole("menuitem", { name: "New group with buddies", exact: true }).click();
    await expect
      .element(page.getByRole("dialog", { name: "New group with buddies" }))
      .toBeVisible();
    await expect.element(page.getByRole("checkbox", { name: "Quill" })).toBeVisible();
  });
});
