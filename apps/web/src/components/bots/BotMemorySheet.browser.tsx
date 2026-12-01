import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { TIDY_MEMORY_PROMPT } from "~/bots/botRoutines";

import { BotMemorySheet } from "./BotMemorySheet";
import "../../index.css";

const OLD_REF = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
const NEW_REF = "f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5";

type Entry = { ref: string; at: string; added: number; removed: number };
const state = vi.hoisted(() => ({
  memory: "",
  entries: [] as Entry[],
  // Like the server, reading the home saves the memory as a new version (after a short delay).
  snapshotOnRead: null as Entry | null,
  // While set, restores wait on it.
  restoreGate: null as Promise<void> | null,
  definitions: [] as Array<Record<string, unknown> & { id: string }>,
  // While set, automation list fetches wait on it.
  listGate: null as Promise<void> | null,
}));
const api = vi.hoisted(() => ({
  bots: {
    readHome: vi.fn(async () => {
      const snapshot = state.snapshotOnRead;
      if (snapshot) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        state.snapshotOnRead = null;
        state.entries = [snapshot, ...state.entries];
      }
      return {
        botId: "scout",
        homePath: "/Users/me/bots/scout",
        soul: "You find facts.",
        memory: state.memory,
      };
    }),
    memoryHistory: vi.fn(async () => ({ entries: state.entries })),
    writeMemory: vi.fn(async (input: { botId: string; memory: string }) => {
      state.memory = input.memory;
      return { botId: "scout", homePath: "/Users/me/bots/scout", soul: "", memory: input.memory };
    }),
    restoreMemory: vi.fn(async (_input: { botId: string; ref: string }) => {
      if (state.restoreGate) await state.restoreGate;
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
  automation: {
    list: vi.fn(async () => {
      if (state.listGate) await state.listGate;
      return { definitions: state.definitions, runs: [] };
    }),
    onEvent: vi.fn(() => () => {}),
    create: vi.fn(async (input: Record<string, unknown>) => {
      const definition = {
        ...input,
        id: `auto-${state.definitions.length + 1}`,
        createdAt: "2026-12-01T00:00:00.000Z",
      };
      state.definitions = [...state.definitions, definition];
      return definition;
    }),
    delete: vi.fn(async (input: { id: string }) => {
      state.definitions = state.definitions.filter((entry) => entry.id !== input.id);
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
  permission: "auto",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

let client = new QueryClient();
const renderSheet = (bot: Bot = scout, onOpenChange: (open: boolean) => void = () => {}) => {
  client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <BotMemorySheet bot={bot} open onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  );
};
/** The bot wrote MEMORY.md while the sheet was open, and the home is read again. */
const botWrites = async (memory: string) => {
  state.memory = memory;
  await client.invalidateQueries({ queryKey: ["bots", "scout", "home"] });
};

const editor = () => page.getByRole("textbox", { name: "Memory" });
/** Whether the sheet asked its owner to close. */
const closed = (onOpenChange: ReturnType<typeof vi.fn>) =>
  onOpenChange.mock.calls.some(([open]) => open === false);

afterEach(async () => {
  await cleanup();
  state.memory = "";
  state.entries = [];
  state.snapshotOnRead = null;
  state.restoreGate = null;
  state.definitions = [];
  state.listGate = null;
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
    await expect.element(page.getByText("3 lines added, 1 removed")).toBeInTheDocument();
    await expect.element(page.getByText("1 line added, 0 removed")).not.toBeInTheDocument();
    await expect.element(page.getByText("2 lines added, 0 removed")).toBeInTheDocument();
    expect(page.getByText("+3 −1").element().getAttribute("aria-hidden")).toBe("true");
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
    expect(page.getByText("Your unsaved changes will be lost.").elements()).toHaveLength(0);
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

  it("closing with unsaved edits asks first: Keep editing stays, Discard closes", async () => {
    state.memory = "likes tea\n";
    const onOpenChange = vi.fn();
    await renderSheet(scout, onOpenChange);
    await expect.element(editor()).toHaveValue("likes tea\n");
    await editor().fill("likes green tea\n");
    await page.getByRole("textbox", { name: "Memory" }).click();
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    await expect.element(page.getByText("Discard your changes?")).toBeVisible();
    expect(closed(onOpenChange)).toBe(false);

    await page.getByRole("button", { name: "Keep editing" }).click();
    await expect.element(page.getByText("Discard your changes?")).not.toBeInTheDocument();
    await expect.element(editor()).toHaveValue("likes green tea\n");
    expect(closed(onOpenChange)).toBe(false);

    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    await page.getByRole("button", { name: "Discard", exact: true }).click();
    expect(closed(onOpenChange)).toBe(true);
  });

  it("closing a clean editor does not ask", async () => {
    state.memory = "likes tea\n";
    const onOpenChange = vi.fn();
    await renderSheet(scout, onOpenChange);
    await expect.element(editor()).toHaveValue("likes tea\n");
    await page.getByRole("textbox", { name: "Memory" }).click();
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => expect(closed(onOpenChange)).toBe(true));
    expect(page.getByText("Discard your changes?").elements()).toHaveLength(0);
  });

  it("a clean editor picks up a refetch", async () => {
    state.memory = "likes tea\n";
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    await botWrites("likes tea\nbakes bread\n");
    await expect.element(editor()).toHaveValue("likes tea\nbakes bread\n");
    expect(page.getByText("Memory changed since you opened it.").elements()).toHaveLength(0);
  });

  it("a dirty editor shows the notice, keeps the typed text, and loads the new one on confirm", async () => {
    state.memory = "likes tea\n";
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    await editor().fill("likes green tea\n");
    await botWrites("likes tea\nbakes bread\n");
    await expect.element(page.getByText("Memory changed since you opened it.")).toBeVisible();
    await expect.element(editor()).toHaveValue("likes green tea\n");
    await page.getByRole("button", { name: "Load the new version" }).click();
    await expect.element(page.getByText("Your unsaved changes will be lost.")).toBeVisible();
    await page.getByRole("button", { name: "Load", exact: true }).click();
    await expect.element(editor()).toHaveValue("likes tea\nbakes bread\n");
    await expect
      .element(page.getByText("Memory changed since you opened it."))
      .not.toBeInTheDocument();
  });

  it("restoring over unsaved edits warns they will be lost", async () => {
    state.memory = "likes tea\n";
    state.entries = [{ ref: OLD_REF, at: "2026-11-20T09:00:00.000Z", added: 1, removed: 0 }];
    await renderSheet();
    await expect.element(editor()).toHaveValue("likes tea\n");
    await editor().fill("likes green tea\n");
    await page.getByRole("button", { name: /^Restore this version/ }).click();
    await expect
      .element(page.getByText("The current memory is saved in history first."))
      .toBeVisible();
    await expect.element(page.getByText("Your unsaved changes will be lost.")).toBeVisible();
  });

  it("Cancel is disabled while a restore runs", async () => {
    state.memory = "likes tea\n";
    state.entries = [{ ref: OLD_REF, at: "2026-11-20T09:00:00.000Z", added: 1, removed: 0 }];
    let release!: () => void;
    state.restoreGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await renderSheet();
    await page.getByRole("button", { name: /^Restore this version/ }).click();
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect.element(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
    release();
    await expect.element(editor()).toHaveValue("likes coffee\n");
  });

  it("the version saved when the sheet opens shows up in the history", async () => {
    state.memory = "likes tea\n";
    state.snapshotOnRead = {
      ref: NEW_REF,
      at: "2026-12-01T08:00:00.000Z",
      added: 4,
      removed: 2,
    };
    await renderSheet();
    await expect.element(page.getByText("+4 −2")).toBeVisible();
  });

  it("Tidy memory every night creates the nightly tidy-up; turning it off deletes it", async () => {
    await renderSheet();
    const tidy = page.getByRole("switch", { name: "Tidy memory every night" });
    await expect.element(tidy).not.toBeChecked();
    await tidy.click();
    await vi.waitFor(() => expect(api.automation.create).toHaveBeenCalledTimes(1));
    expect(api.automation.create.mock.calls[0]![0]).toMatchObject({
      projectId: "p-scout",
      name: "Tidy memory",
      prompt: TIDY_MEMORY_PROMPT,
      mode: "heartbeat",
      schedule: { type: "daily", timeOfDay: "03:00" },
      // Scout acts on its own; the warning was on screen when the switch went on.
      runtimeMode: "full-access",
      acknowledgedRisks: ["full-access"],
    });
    await expect.element(tidy).toBeChecked();
    await tidy.click();
    await vi.waitFor(() => expect(api.automation.delete).toHaveBeenCalledWith({ id: "auto-1" }));
    await expect.element(tidy).not.toBeChecked();
  });

  it("the tidy-up warns about full access only for a bot that acts on its own", async () => {
    await renderSheet();
    await expect
      .element(
        page.getByText("Scheduled full-access runs can make changes without per-step approval."),
      )
      .toBeVisible();
    await cleanup();
    await renderSheet({ ...scout, permission: "ask" });
    await expect
      .element(page.getByRole("switch", { name: "Tidy memory every night" }))
      .toBeVisible();
    expect(
      page
        .getByText("Scheduled full-access runs can make changes without per-step approval.")
        .elements(),
    ).toHaveLength(0);
  });

  it("the tidy switch waits for the routines to load", async () => {
    let release!: () => void;
    state.listGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await renderSheet();
    const tidy = page.getByRole("switch", { name: "Tidy memory every night" });
    await expect.element(tidy).toBeDisabled();
    release();
    await expect.element(tidy).toBeEnabled();
  });
});
