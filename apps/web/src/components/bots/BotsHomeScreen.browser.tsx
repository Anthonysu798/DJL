import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { useBotCallStore } from "~/bots/botCallStore";
import { toastManager } from "~/components/ui/toast";

import { BotsHomeScreen } from "./BotsHomeScreen";
import "../../index.css";

const state = vi.hoisted(() => ({
  bots: [] as unknown[],
  voice: true,
  catalog: { version: 1, bots: [] as unknown[] } as unknown,
  automations: { definitions: [] as unknown[], runs: [] as unknown[] },
  approvals: [] as Array<Record<string, unknown>>,
  profile: {} as Record<string, string>,
  profileFails: false,
}));
const openBotChat = vi.hoisted(() => vi.fn(async (_bot: unknown) => "t-latest" as string | null));

const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: state.bots })),
    create: vi.fn(),
    fetchCatalog: vi.fn(async () => state.catalog),
    listApprovals: vi.fn(async () => ({
      approvals: state.approvals.map((approval) => ({ ...approval })),
    })),
    // Like the server: an answered draft is answered once, then shows as resolved.
    resolveApproval: vi.fn(async (input: { id: string; action: string; body?: string }) => {
      const approval = state.approvals.find((entry) => entry.id === input.id);
      if (!approval || approval.status !== "pending")
        throw new Error("This draft was already approved.");
      Object.assign(approval, {
        status: input.action === "approve" ? "approved" : "skipped",
        finalBody: input.action === "approve" ? (input.body ?? approval.body) : null,
        resolvedAt: "2026-12-02T12:00:00.000Z",
      });
      return approval;
    }),
    getProfile: vi.fn(async () => {
      if (state.profileFails) throw new Error("offline");
      return { ...state.profile };
    }),
    setProfile: vi.fn(async (profile: Record<string, string>) => {
      state.profile = { ...profile };
      return profile;
    }),
    previewImport: vi.fn(async (_source: unknown) => ({
      ok: true,
      package: {
        name: "Gallery Scout",
        description: "Finds facts.",
        avatar: { emoji: "🔭", color: "#2563EB" },
        soul: "## What I do\nResearch.",
        modelSelection: null,
        computerUse: true,
        skillNames: [],
        starters: [],
      },
      ignoredKeys: [],
      source: "https://github.com/Anthonysu798/djl-bots/blob/main/bots/scout.djlbot.md",
    })),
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
  useAutomations: () => ({ createMutation: { mutateAsync: vi.fn() }, data: state.automations }),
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

const catalogEntry = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name: `Gallery ${id}`,
  description: `${id} from the gallery.`,
  emoji: "🔭",
  color: "#2563EB",
  category: "Research",
  author: "ana",
  url: `https://github.com/Anthonysu798/djl-bots/blob/main/bots/${id}.djlbot.md`,
  ...overrides,
});

afterEach(async () => {
  await cleanup();
  state.bots = [];
  state.catalog = { version: 1, bots: [] };
  state.automations = { definitions: [], runs: [] };
  state.approvals = [];
  state.profile = {};
  state.profileFails = false;
  api.bots.setProfile.mockClear();
  api.bots.resolveApproval.mockClear();
  api.bots.fetchCatalog.mockClear();
  api.bots.previewImport.mockClear();
  state.voice = true;
  openBotChat.mockClear();
  useBotCallStore.getState().close();
});

const makeApproval = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  botId: "scout",
  threadId: "t-scout",
  kind: "email",
  title: `Reply ${id}`,
  body: "Hi Dana,\n\nThe refund is on its way.",
  recipient: "dana@example.com",
  status: "pending",
  createdAt: "2026-12-02T10:00:00.000Z",
  resolvedAt: null,
  finalBody: null,
  ...overrides,
});

describe("BotsHomeScreen", () => {
  it("Business profile shows what was saved and saves the edits for every bot", async () => {
    state.profile = { site: "https://mugs.example", tone: "Warm" };
    const toasted = vi.spyOn(toastManager, "add").mockImplementation(() => "toast");
    await renderScreen();
    await page.getByRole("button", { name: "Business profile" }).click();
    const dialog = page.getByRole("dialog", { name: "Business profile" });
    await expect
      .element(dialog.getByRole("textbox", { name: "Website" }))
      .toHaveValue("https://mugs.example");
    await expect
      .element(dialog.getByRole("textbox", { name: "Tone of voice" }))
      .toHaveValue("Warm");
    await dialog.getByRole("textbox", { name: "Customers" }).fill("  Cafés in Toronto ");
    await dialog.getByRole("textbox", { name: "Tone of voice" }).fill("");
    await dialog.getByRole("button", { name: "Save" }).click();
    // Empty fields are left out, so clearing one clears it.
    expect(api.bots.setProfile).toHaveBeenCalledWith({
      site: "https://mugs.example",
      customers: "Cafés in Toronto",
    });
    await vi.waitFor(() =>
      expect(toasted).toHaveBeenCalledWith({
        type: "success",
        title: "Saved. Every buddy uses it from its next message.",
      }),
    );
    await expect
      .element(page.getByRole("dialog", { name: "Business profile" }))
      .not.toBeInTheDocument();
    toasted.mockRestore();
  });

  it("a business profile that can't be saved says so and keeps what was typed", async () => {
    api.bots.setProfile.mockRejectedValueOnce(
      new Error("Saved, but 1 of your bots couldn't be updated. Save again to retry."),
    );
    await renderScreen();
    await page.getByRole("button", { name: "Business profile" }).click();
    const dialog = page.getByRole("dialog", { name: "Business profile" });
    await dialog.getByRole("textbox", { name: "What the business does" }).fill("Handmade mugs");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect
      .element(dialog.getByRole("alert"))
      .toHaveTextContent("Couldn't save the business profile");
    await expect.element(dialog.getByRole("alert")).toHaveTextContent("Save again to retry.");
    await expect
      .element(dialog.getByRole("textbox", { name: "What the business does" }))
      .toHaveValue("Handmade mugs");
  });

  it("a business profile that can't be loaded can't be saved over", async () => {
    state.profileFails = true;
    await renderScreen();
    await page.getByRole("button", { name: "Business profile" }).click();
    const dialog = page.getByRole("dialog", { name: "Business profile" });
    await expect
      .element(dialog.getByRole("alert"))
      .toHaveTextContent("Couldn't load the business profile");
    await expect.element(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("Needs you counts pending drafts and approves the edited text", async () => {
    state.bots = [makeBot("scout", "Scout")];
    state.approvals = [
      makeApproval("a1", { title: "Reply to Dana" }),
      makeApproval("a2", { kind: "post", title: "Launch post", recipient: null }),
    ];
    await renderScreen();
    const tab = page.getByRole("tab", { name: /Needs you/ });
    await expect.element(tab).toHaveTextContent("2");
    await tab.click();
    const card = page.getByRole("article", { name: "Reply to Dana" });
    await expect.element(card.getByText("Scout", { exact: true })).toBeVisible();
    await expect.element(card.getByText("Email", { exact: true })).toBeVisible();
    await expect.element(card.getByText("To: dana@example.com")).toBeVisible();
    const body = card.getByRole("textbox", { name: "Text to send" });
    await expect.element(body).toHaveValue("Hi Dana,\n\nThe refund is on its way.");
    await body.fill("Hi Dana, your refund went out today.");
    await card.getByRole("button", { name: "Approve" }).click();
    expect(api.bots.resolveApproval).toHaveBeenCalledWith({
      id: "a1",
      action: "approve",
      body: "Hi Dana, your refund went out today.",
    });
    await expect.element(tab).toHaveTextContent("1");
    expect(page.getByRole("article", { name: "Reply to Dana" }).elements()).toHaveLength(0);
    // The answered draft moves to the recent list.
    await expect.element(page.getByText("Approved", { exact: true })).toBeVisible();
  });

  it("Skip sends no text, and an unedited approve sends no body", async () => {
    state.bots = [makeBot("scout", "Scout")];
    state.approvals = [makeApproval("a1", { title: "Reply to Dana" }), makeApproval("a2")];
    await renderScreen();
    await page.getByRole("tab", { name: /Needs you/ }).click();
    await page
      .getByRole("article", { name: "Reply to Dana" })
      .getByRole("button", { name: "Skip" })
      .click();
    expect(api.bots.resolveApproval).toHaveBeenLastCalledWith({ id: "a1", action: "skip" });
    await page
      .getByRole("article", { name: "Reply a2" })
      .getByRole("button", { name: "Approve" })
      .click();
    expect(api.bots.resolveApproval).toHaveBeenLastCalledWith({ id: "a2", action: "approve" });
    await expect.element(page.getByText("Nothing is waiting for you")).toBeVisible();
  });

  it("a draft answered elsewhere says so and leaves the list", async () => {
    state.bots = [makeBot("scout", "Scout")];
    state.approvals = [makeApproval("a1", { title: "Reply to Dana" })];
    await renderScreen();
    await page.getByRole("tab", { name: /Needs you/ }).click();
    const card = page.getByRole("article", { name: "Reply to Dana" });
    await expect.element(card).toBeVisible();
    state.approvals[0]!.status = "approved";
    await card.getByRole("button", { name: "Approve" }).click();
    await expect.element(page.getByText("Nothing is waiting for you")).toBeVisible();
  });

  it("empty state invites creating the first bot", async () => {
    await renderScreen();
    await expect.element(page.getByRole("heading", { name: "Your team" })).toBeVisible();
    await expect.element(page.getByText("No buddies yet")).toBeVisible();
    await page.getByRole("button", { name: "Create your first buddy" }).click();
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

  it("This week shows each bot's runs, what needs attention and its latest headline", async () => {
    state.bots = [makeBot("scout", "Scout"), makeBot("ada", "Ada")];
    const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const run = (id: string, at: string, result: Record<string, unknown> | null) => ({
      id,
      automationId: "routine-1",
      projectId: "p-scout",
      status: "succeeded",
      scheduledFor: at,
      startedAt: at,
      finishedAt: at,
      result: result && { summary: "S.", unread: true, archivedAt: null, ...result },
    });
    state.automations = {
      definitions: [],
      runs: [
        run("r1", ago(10), { outcome: "findings", headline: "Too old" }),
        run("r2", ago(3), {
          outcome: "needs-attention",
          severity: "warning",
          headline: "2 invoices overdue",
        }),
        run("r3", ago(1), { outcome: "findings", headline: "5 new leads" }),
      ],
    };
    await renderScreen();
    const week = page.getByRole("region", { name: "This week" });
    await expect.element(week.getByText("Scout")).toBeVisible();
    await expect.element(week.getByText("2 runs")).toBeVisible();
    await expect.element(week.getByText("1 needs attention")).toBeVisible();
    await expect.element(week.getByText("5 new leads")).toBeVisible();
    // Ada ran nothing this week, so it has no line.
    expect(week.getByText("Ada").elements()).toHaveLength(0);
  });

  it("This week is hidden when no routine ran", async () => {
    state.bots = [makeBot("scout", "Scout")];
    await renderScreen();
    await expect.element(page.getByText("Scout", { exact: true })).toBeVisible();
    expect(page.getByRole("region", { name: "This week" }).elements()).toHaveLength(0);
  });

  it("Mine lists pinned bots first and hidden bots last, like the roster", async () => {
    state.bots = [
      { ...makeBot("a", "Ghost"), hidden: true },
      makeBot("b", "Scout"),
      { ...makeBot("c", "Star"), pinned: true },
    ];
    await renderScreen();
    await expect.element(page.getByText("Ghost", { exact: true })).toBeVisible();
    const names = page
      .getByTestId("bot-card")
      .elements()
      .map((card) => card.textContent?.match(/Ghost|Scout|Star/)?.[0]);
    expect(names).toEqual(["Star", "Scout", "Ghost"]);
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

  it("Templates tab lists the 13 templates", async () => {
    await renderScreen();
    await page.getByRole("tab", { name: "Templates" }).click();
    await expect.element(page.getByTestId("bot-template").first()).toBeVisible();
    expect(page.getByTestId("bot-template").elements()).toHaveLength(13);
  });

  it("a template card opens the dialog on that template", async () => {
    await renderScreen();
    await page.getByRole("tab", { name: "Templates" }).click();
    await page.getByRole("button", { name: /^Translator/ }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Translator");
  });

  it("New group with buddies shows from two bots and opens the picker", async () => {
    state.bots = [makeBot("a", "Scout")];
    await renderScreen();
    await expect.element(page.getByText("Scout", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "New group with buddies" }).elements()).toHaveLength(0);
    await cleanup();
    state.bots = [makeBot("a", "Scout"), makeBot("b", "Quill")];
    await renderScreen();
    await page.getByRole("button", { name: "New group with buddies" }).click();
    await expect.element(page.getByRole("checkbox", { name: "Quill" })).toBeVisible();
  });

  it("Import opens the import dialog", async () => {
    await renderScreen();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect.element(page.getByRole("tab", { name: "Paste" })).toBeVisible();
  });

  it("Gallery entry opens the import review with its url", async () => {
    state.catalog = { version: 1, bots: [catalogEntry("scout")] };
    await renderScreen();
    await page.getByRole("tab", { name: "Gallery" }).click();
    await expect.element(page.getByText("Gallery scout", { exact: true })).toBeVisible();
    await expect.element(page.getByText("scout from the gallery.", { exact: true })).toBeVisible();
    await expect.element(page.getByText("By ana", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Add Gallery scout" }).click();
    await expect
      .element(page.getByText("Someone else made this buddy.", { exact: false }))
      .toBeVisible();
    expect(api.bots.previewImport).toHaveBeenCalledWith({
      kind: "url",
      url: "https://github.com/Anthonysu798/djl-bots/blob/main/bots/scout.djlbot.md",
    });
  });

  it("Gallery category chips filter the entries", async () => {
    state.catalog = {
      version: 1,
      bots: [catalogEntry("scout"), catalogEntry("quill", { category: "Writing" })],
    };
    await renderScreen();
    await page.getByRole("tab", { name: "Gallery" }).click();
    await expect.element(page.getByTestId("bot-gallery-entry").first()).toBeVisible();
    expect(page.getByTestId("bot-gallery-entry").elements()).toHaveLength(2);
    await page.getByRole("button", { name: "Writing", exact: true }).click();
    await expect.poll(() => page.getByTestId("bot-gallery-entry").elements().length).toBe(1);
    await expect.element(page.getByText("Gallery quill", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect.poll(() => page.getByTestId("bot-gallery-entry").elements().length).toBe(2);
  });

  it("Gallery shows entry text as plain text", async () => {
    state.catalog = {
      version: 1,
      bots: [catalogEntry("x", { name: "<b>Bold</b>", description: "<img src=x onerror=1>" })],
    };
    await renderScreen();
    await page.getByRole("tab", { name: "Gallery" }).click();
    await expect.element(page.getByText("<b>Bold</b>", { exact: true })).toBeVisible();
    await expect.element(page.getByText("<img src=x onerror=1>", { exact: true })).toBeVisible();
  });

  it("an unreachable gallery says so and shows the bundled templates", async () => {
    api.bots.fetchCatalog.mockRejectedValueOnce(new Error("offline"));
    await renderScreen();
    await page.getByRole("tab", { name: "Gallery" }).click();
    await expect
      .element(page.getByText("The gallery isn't reachable right now.", { exact: true }))
      .toBeVisible();
    expect(page.getByTestId("bot-template").elements()).toHaveLength(13);
  });
});
