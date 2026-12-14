import { type AutomationCreateInput, type Bot, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotRoutinesSection } from "./BotRoutinesSection";
import "../../index.css";

type Definition = AutomationCreateInput & {
  id: string;
  nextRunAt: string | null;
  createdAt: string;
};
const state = vi.hoisted(() => ({
  definitions: [] as Definition[],
  runs: [] as unknown[],
  hooks: new Set<string>(),
}));
const api = vi.hoisted(() => ({
  automation: {
    list: vi.fn(async () => ({ definitions: state.definitions, runs: state.runs })),
    onEvent: vi.fn(() => () => {}),
    // Stores the definition like the server does; the list refetch after a create returns it.
    create: vi.fn(async (input: AutomationCreateInput) => {
      const definition: Definition = {
        ...input,
        id: `auto-${state.definitions.length + 1}`,
        nextRunAt: "2026-12-02T00:00:00.000Z",
        createdAt: new Date().toISOString(),
      };
      state.definitions = [...state.definitions, definition];
      return definition;
    }),
    update: vi.fn(async (input: { id: string; enabled?: boolean }) => {
      state.definitions = state.definitions.map((entry) =>
        entry.id === input.id ? { ...entry, ...input } : entry,
      );
      return state.definitions.find((entry) => entry.id === input.id);
    }),
    delete: vi.fn(async (input: { id: string }) => {
      state.definitions = state.definitions.filter((entry) => entry.id !== input.id);
    }),
    runNow: vi.fn(async () => ({ run: { threadId: null } })),
    webhookStatus: vi.fn(async (input: { id: string }) => ({
      enabled: state.hooks.has(input.id),
    })),
    webhookEnable: vi.fn(async (input: { id: string }) => {
      const token = `token-${state.hooks.size + 1}`;
      state.hooks.add(input.id);
      return { url: `/hooks/automation/${token}`, token };
    }),
    webhookDisable: vi.fn(async (input: { id: string }) => {
      state.hooks.delete(input.id);
    }),
  },
  orchestration: { dispatchCommand: vi.fn(async () => ({ sequence: 1 })) },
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
  permission: "ask",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

const existing = (index: number): Definition => ({
  id: `old-${index}`,
  projectId: scout.projectId,
  name: `Routine ${index}`,
  prompt: `Routine ${index}`,
  schedule: { type: "daily", timeOfDay: "09:00", timezone: "UTC" },
  enabled: true,
  modelSelection: scout.modelSelection,
  mode: "heartbeat",
  nextRunAt: "2026-12-02T09:00:00.000Z",
  createdAt: `2026-11-30T10:00:${String(index).padStart(2, "0")}.000Z`,
});

const renderSection = (bot: Bot = scout) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotRoutinesSection bot={bot} />
    </QueryClientProvider>,
  );

const FULL_ACCESS = "Scheduled full-access runs can make changes without per-step approval.";
const LINK_WARNING =
  "Anyone with this link can start this routine and send it text. The text is treated as data, but the routine still runs with its permissions.";
const LINK_FULL_ACCESS =
  "This routine runs with full access, so a call to the link can make changes without asking.";

afterEach(async () => {
  await cleanup();
  state.definitions = [];
  state.runs = [];
  state.hooks.clear();
  for (const group of [api.automation, api.orchestration]) {
    for (const fn of Object.values(group)) fn.mockClear();
  }
});

describe("BotRoutinesSection", () => {
  it("New routine creates an automation and it appears with a pause switch", async () => {
    await renderSection();
    await page.getByRole("button", { name: "New routine" }).click();
    await page.getByRole("textbox", { name: "What should Scout do?" }).fill("Check the news");
    // Scout asks before acting, so there is no full-access warning.
    expect(page.getByText(FULL_ACCESS).elements()).toHaveLength(0);
    await page.getByRole("button", { name: "Add routine" }).click();

    // With no chat yet, the bot gets a real chat in its home for the routine to post into.
    await vi.waitFor(() => expect(api.automation.create).toHaveBeenCalledTimes(1));
    const command = (api.orchestration.dispatchCommand.mock.calls[0] as unknown[])[0] as {
      type: string;
      threadId: string;
      projectId: string;
      envMode: string;
    };
    expect(command).toMatchObject({
      type: "thread.create",
      projectId: "p-scout",
      envMode: "local",
    });
    const input = (api.automation.create.mock.calls[0] as unknown[])[0] as AutomationCreateInput;
    expect(input).toMatchObject({
      projectId: "p-scout",
      mode: "heartbeat",
      targetThreadId: command.threadId,
      name: "Check the news",
      runtimeMode: "approval-required",
      schedule: { type: "daily", timeOfDay: "09:00" },
      acknowledgedRisks: [],
    });

    const toggle = page.getByRole("switch", { name: "Check the news runs on schedule" });
    await expect.element(toggle).toBeChecked();
    await toggle.click();
    await vi.waitFor(() =>
      expect(api.automation.update).toHaveBeenCalledWith({ id: "auto-1", enabled: false }),
    );
  });

  it("a routine can wait for a GitHub event instead of a clock", async () => {
    await renderSection();
    await page.getByRole("button", { name: "New routine" }).click();
    await page.getByRole("textbox", { name: "What should Scout do?" }).fill("Review the merge");
    await page.getByRole("combobox", { name: "When" }).click();
    await page.getByRole("option", { name: "On GitHub, when" }).click();
    const add = page.getByRole("button", { name: "Add routine" });
    // An empty repository is still being typed: no error yet, but nothing to add.
    await expect.element(add).toBeDisabled();
    await page.getByRole("textbox", { name: "Repository" }).fill("site");
    await expect.element(page.getByText("Use owner/repo, like acme/website.")).toBeVisible();
    await page.getByRole("textbox", { name: "Repository" }).fill("acme/site");
    await add.click();

    await vi.waitFor(() => expect(api.automation.create).toHaveBeenCalledTimes(1));
    const input = (api.automation.create.mock.calls[0] as unknown[])[0] as AutomationCreateInput;
    expect(input.schedule).toEqual({
      type: "event",
      event: { source: "github", repo: "acme/site", on: "pr-merged" },
    });
    await expect
      .element(page.getByText("When a pull request merges in acme/site · Watching"))
      .toBeVisible();
  });

  it("a routine can run when a file lands in a folder", async () => {
    await renderSection();
    await page.getByRole("button", { name: "New routine" }).click();
    await page.getByRole("textbox", { name: "What should Scout do?" }).fill("File the invoice");
    await page.getByRole("combobox", { name: "When" }).click();
    await page.getByRole("option", { name: "When a file lands in" }).click();
    await page.getByRole("textbox", { name: "Folder" }).fill("~/Downloads");
    await page.getByRole("button", { name: "Add routine" }).click();

    await vi.waitFor(() => expect(api.automation.create).toHaveBeenCalledTimes(1));
    const input = (api.automation.create.mock.calls[0] as unknown[])[0] as AutomationCreateInput;
    expect(input.schedule).toEqual({
      type: "event",
      event: { source: "folder", path: "~/Downloads" },
    });
  });

  it("refuses a 21st routine with a clear message", async () => {
    state.definitions = Array.from({ length: 20 }, (_, index) => existing(index));
    await renderSection();
    await expect.element(page.getByText("Routine 19", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "New routine" }).click();
    await expect
      .element(page.getByText("This buddy has 20 routines. Delete one to add another."))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add routine" })).toBeDisabled();
  });

  it("Run now and Delete (after a confirm) act on the routine", async () => {
    state.definitions = [existing(1)];
    await renderSection();
    await page.getByRole("button", { name: "Run Routine 1 now" }).click();
    await vi.waitFor(() =>
      expect(api.automation.runNow).toHaveBeenCalledWith({ automationId: "old-1" }),
    );
    await page.getByRole("button", { name: "Delete Routine 1" }).click();
    expect(api.automation.delete).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await vi.waitFor(() => expect(api.automation.delete).toHaveBeenCalledWith({ id: "old-1" }));
    await expect.element(page.getByText("Routine 1", { exact: true })).not.toBeInTheDocument();
  });

  it("an auto bot's dialog warns about full access, and adding confirms it", async () => {
    await renderSection({ ...scout, permission: "auto" });
    await page.getByRole("button", { name: "New routine" }).click();
    await expect.element(page.getByText(FULL_ACCESS)).toBeVisible();
    await page.getByRole("textbox", { name: "What should Scout do?" }).fill("Water the plants");
    await page.getByRole("button", { name: "Add routine" }).click();
    await vi.waitFor(() => expect(api.automation.create).toHaveBeenCalledTimes(1));
    expect(api.automation.create.mock.calls[0]![0]).toMatchObject({
      runtimeMode: "full-access",
      acknowledgedRisks: ["full-access"],
    });
  });

  it("Run from a link: warning, confirm, the link once, then only a new one", async () => {
    state.definitions = [existing(1)];
    await renderSection();
    await page.getByRole("button", { name: "Run Routine 1 from a link" }).click();

    // Nothing is made until the person reads the warning and confirms.
    await expect.element(page.getByText(LINK_WARNING)).toBeVisible();
    expect(page.getByText(LINK_FULL_ACCESS).elements()).toHaveLength(0);
    expect(api.automation.webhookEnable).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Turn on link" }).click();
    await vi.waitFor(() =>
      expect(api.automation.webhookEnable).toHaveBeenCalledWith({
        id: "old-1",
        acknowledgeOutsideInput: true,
      }),
    );

    const link = page.getByRole("textbox", { name: "Link", exact: true });
    await expect.element(link).toHaveValue(`${window.location.origin}/hooks/automation/token-1`);
    await expect.element(page.getByRole("button", { name: "Copy" })).toBeVisible();

    // Closed and reopened, the link can't be shown again; only a new one can be made.
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Run Routine 1 from a link" }).click();
    await expect.element(page.getByRole("button", { name: "Make a new link" })).toBeVisible();
    expect(page.getByRole("textbox", { name: "Link", exact: true }).elements()).toHaveLength(0);
    await page.getByRole("button", { name: "Make a new link" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Link", exact: true }))
      .toHaveValue(`${window.location.origin}/hooks/automation/token-2`);

    await page.getByRole("button", { name: "Turn off" }).click();
    await vi.waitFor(() =>
      expect(api.automation.webhookDisable).toHaveBeenCalledWith({ id: "old-1" }),
    );
    await expect.element(page.getByRole("button", { name: "Turn on link" })).toBeVisible();
  });

  it("each routine shows its latest result with the change since earlier runs", async () => {
    const reported = (at: string, result: Record<string, unknown>) => ({
      id: `run-${at}`,
      automationId: "old-1",
      projectId: scout.projectId,
      trigger: { type: "scheduled" },
      status: "succeeded",
      scheduledFor: at,
      startedAt: at,
      finishedAt: at,
      result: {
        outcome: "findings",
        summary: "Summary.",
        unread: true,
        archivedAt: null,
        ...result,
      },
    });
    state.definitions = [existing(1), existing(2)];
    state.runs = [
      reported("2026-12-01T09:00:00.000Z", {
        headline: "Older",
        metrics: [{ label: "Refunds", value: 4 }],
      }),
      reported("2026-12-02T09:00:00.000Z", {
        headline: "Yesterday",
        metrics: [{ label: "Leads", value: 10 }],
      }),
      reported("2026-12-03T09:00:00.000Z", {
        outcome: "needs-attention",
        severity: "error",
        headline: "12 leads, 2 refunds",
        summary: "Two customers asked for refunds.",
        metrics: [
          { label: "Leads", value: 12 },
          { label: "Refunds", value: 2 },
          { label: "Revenue", value: 900, unit: "USD" },
        ],
      }),
    ];
    await renderSection();

    const card = page.getByRole("region", { name: "Latest result of Routine 1" });
    await expect.element(card.getByText("12 leads, 2 refunds")).toBeVisible();
    await expect.element(card.getByText("Two customers asked for refunds.")).toBeVisible();
    await expect.element(card.getByText("Alert")).toBeVisible();
    expect(card.element().getAttribute("data-severity")).toBe("error");
    // Leads against yesterday, Refunds against the run before that, Revenue is new.
    await expect.element(card.getByText("Up 20% since the last run")).toBeInTheDocument();
    await expect.element(card.getByText("Down 50% since the last run")).toBeInTheDocument();
    expect(card.getByText(/since the last run/).elements()).toHaveLength(2);
    await expect.element(card.getByText("900 USD")).toBeVisible();
    expect(card.getByText("From a webhook").elements()).toHaveLength(0);
    // A routine that reported nothing shows no card.
    expect(
      page.getByRole("region", { name: "Latest result of Routine 2" }).elements(),
    ).toHaveLength(0);
  });

  it("a routine with a link says so, and a run started by it reads From a webhook", async () => {
    state.definitions = [existing(1), existing(2)];
    state.hooks.add("old-1");
    state.runs = [
      {
        id: "run-hook",
        automationId: "old-1",
        projectId: scout.projectId,
        trigger: { type: "webhook" },
        status: "succeeded",
        scheduledFor: "2026-12-03T09:00:00.000Z",
        startedAt: "2026-12-03T09:00:00.000Z",
        finishedAt: "2026-12-03T09:00:00.000Z",
        result: {
          outcome: "needs-attention",
          severity: "error",
          headline: "Payment failed",
          summary: "A card was declined.",
          unread: true,
          archivedAt: null,
        },
      },
    ];
    await renderSection();

    const rows = page.getByRole("listitem");
    await expect.element(rows.nth(0).getByText(/Has a link/)).toBeVisible();
    expect(
      rows
        .nth(1)
        .getByText(/Has a link/)
        .elements(),
    ).toHaveLength(0);
    const card = page.getByRole("region", { name: "Latest result of Routine 1" });
    await expect.element(card.getByText("From a webhook")).toBeVisible();

    // Turning a link on shows it on the row without a reload.
    await page.getByRole("button", { name: "Run Routine 2 from a link" }).click();
    await page.getByRole("button", { name: "Turn on link" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(rows.nth(1).getByText(/Has a link/)).toBeVisible();
  });

  it("the link dialog shows how to point a Stripe failed-payment webhook at it", async () => {
    state.definitions = [existing(1)];
    await renderSection();
    await page.getByRole("button", { name: "Run Routine 1 from a link" }).click();
    await expect
      .element(page.getByText(/Stripe → Developers → Webhooks/))
      .toHaveTextContent(/payment_intent\.payment_failed/);
  });

  it("a full-access routine's link warning says so", async () => {
    state.definitions = [{ ...existing(1), runtimeMode: "full-access" }];
    await renderSection();
    await page.getByRole("button", { name: "Run Routine 1 from a link" }).click();
    await expect.element(page.getByText(LINK_FULL_ACCESS)).toBeVisible();
  });
});
