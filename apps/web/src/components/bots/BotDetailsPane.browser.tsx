import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotDetailsPane } from "./BotDetailsPane";
import "../../index.css";

const state = vi.hoisted(() => ({
  bots: [] as unknown[],
  // While set, bot list fetches wait on it: the refetch after a save has not landed yet.
  listGate: null as Promise<void> | null,
}));
const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => {
      if (state.listGate) await state.listGate;
      return { bots: state.bots };
    }),
    readHome: vi.fn(async () => ({
      botId: "scout",
      homePath: "/Users/me/bots/scout",
      soul: "You find facts and cite them.",
      memory: "2026-11-30: likes tea\n",
    })),
    memoryHistory: vi.fn(async () => ({
      entries: [
        {
          ref: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
          at: "2026-11-30T09:00:00.000Z",
          added: 1,
          removed: 0,
        },
      ],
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
    // Saves like the server does: the patch lands on the stored bot, which the next list returns.
    update: vi.fn(async (input: { botId: string }) => {
      const { botId, ...patch } = input;
      state.bots = state.bots.map((entry) =>
        (entry as { id: string }).id === botId ? { ...(entry as object), ...patch } : entry,
      );
      return state.bots.find((entry) => (entry as { id: string }).id === botId);
    }),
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
// Routines and the tidy-up switch have their own tests (BotRoutinesSection, BotMemorySheet).
vi.mock("./BotRoutinesSection", () => ({ BotRoutinesSection: () => null }));
vi.mock("~/bots/useBotRoutines", () => ({
  useBotRoutines: () => ({ routines: [], tidy: null }),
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

/** Holds bot list refetches until the returned function runs. */
function holdListRefetches(): () => void {
  let open!: () => void;
  state.listGate = new Promise<void>((resolve) => {
    open = resolve;
  });
  return () => {
    state.listGate = null;
    open();
  };
}

/** Sets a range input the way a drag does, then lets go. */
function dragSlider(input: HTMLInputElement, value: number) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  setValue.call(input, String(value));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
}

afterEach(async () => {
  state.listGate = null;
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

  it("Ask before acting says it reaches the bot's routines too", async () => {
    state.bots = [scout];
    await renderPane();
    await expect
      .element(
        page.getByText(
          "Scout asks you before it changes files or runs commands. Applies to new chats and to its routines.",
        ),
      )
      .toBeVisible();
  });

  it("the status line reads like the roster, and the big avatar does not repeat it", async () => {
    state.bots = [scout];
    await renderPane();
    await expect.element(page.getByText("No chats yet", { exact: true })).toBeVisible();
    expect(page.getByRole("img", { name: "Ready" }).elements()).toHaveLength(0);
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
      .toHaveTextContent("Couldn't save the buddy. Try again.");
    // The switch goes back to what was saved.
    await expect
      .element(page.getByRole("switch", { name: "Read replies aloud" }))
      .not.toBeChecked();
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

  it("on a remote machine the library offers no open or show-in-folder buttons", async () => {
    vi.stubGlobal("desktopBridge", {
      machines: {
        getState: async () => ({
          activeId: "vps",
          machines: [
            {
              id: "vps",
              name: "hk-vps",
              kind: "ssh",
              serverId: "srv-hk",
              endpoint: null,
              version: "0.8.0",
              status: "connected",
              message: null,
            },
          ],
        }),
        onState: () => () => {},
      },
    });
    try {
      state.bots = [scout];
      await renderPane();
      await expect.element(page.getByText("report.pdf", { exact: true })).toBeVisible();
      await expect
        .element(page.getByRole("button", { name: "Show report.pdf in folder" }))
        .not.toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Open report.pdf" }))
        .not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("the Memory card opens the memory sheet with its history", async () => {
    state.bots = [scout];
    await renderPane();
    await page.getByRole("button", { name: /^Memory/ }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Memory" }))
      .toHaveValue("2026-11-30: likes tea\n");
    await expect.element(page.getByText("+1 −0")).toBeVisible();
  });

  it("a Claude bot says Claude always asks before risky steps; others don't", async () => {
    state.bots = [scout];
    await renderPane();
    await expect.element(page.getByRole("switch", { name: "Ask before acting" })).toBeVisible();
    expect(page.getByText("Claude always asks before risky steps in DJL.").elements()).toHaveLength(
      0,
    );
    await cleanup();
    state.bots = [
      { ...scout, modelSelection: { provider: "claudeAgent", model: "claude-sonnet-5" } },
    ];
    await renderPane();
    await expect
      .element(page.getByText("Claude always asks before risky steps in DJL."))
      .toBeVisible();
  });

  it("deleted bot shows This buddy was deleted", async () => {
    state.bots = [];
    await renderPane();
    await expect.element(page.getByText("This buddy was deleted.")).toBeVisible();
  });

  it("two quick app toggles keep both", async () => {
    state.bots = [scout];
    await renderPane();
    await expect.element(page.getByRole("checkbox", { name: "Website" })).toBeChecked();
    const release = holdListRefetches();
    await page.getByRole("checkbox", { name: "Website" }).click();
    await page.getByRole("checkbox", { name: "GitHub" }).click();
    release();
    await vi.waitFor(() => expect(api.bots.update).toHaveBeenCalledTimes(2));
    expect(api.bots.update.mock.calls.map(([input]) => input)).toEqual([
      { botId: "scout", appIds: ["github"] },
      { botId: "scout", appIds: [] },
    ]);
    await expect.element(page.getByRole("checkbox", { name: "GitHub" })).not.toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Website" })).not.toBeChecked();
  });

  it("autoRead toggle then rate change keeps autoRead", async () => {
    state.bots = [scout];
    await renderPane();
    const slider = page.getByRole("slider", { name: "Speed" });
    await expect.element(slider).toBeVisible();
    const release = holdListRefetches();
    await page.getByRole("switch", { name: "Read replies aloud" }).click();
    dragSlider(slider.element() as HTMLInputElement, 1.5);
    // Letting go fires blur too; that must not send the same speed again.
    (slider.element() as HTMLInputElement).dispatchEvent(new FocusEvent("blur"));
    release();
    await vi.waitFor(() => expect(api.bots.update).toHaveBeenCalledTimes(2));
    expect(api.bots.update).toHaveBeenLastCalledWith({
      botId: "scout",
      voice: { autoRead: true, voiceName: null, rate: 1.5 },
    });
    await expect.element(page.getByRole("switch", { name: "Read replies aloud" })).toBeChecked();
  });

  it("the voice picker lists system voices once they load and saves the name", async () => {
    // Voices arrive after a voiceschanged event, as in Chrome and Electron.
    const synth = Object.assign(new EventTarget(), {
      voices: [] as Array<{ name: string }>,
      getVoices() {
        return this.voices;
      },
      speak: vi.fn(),
      cancel: vi.fn(),
    });
    vi.stubGlobal("speechSynthesis", synth);
    vi.stubGlobal("SpeechSynthesisUtterance", EventTarget);
    try {
      state.bots = [{ ...scout, voice: { autoRead: true, voiceName: null, rate: 1.5 } }];
      await renderPane();
      const picker = page.getByRole("combobox", { name: "Voice" });
      await expect.element(picker).toHaveTextContent("System voice");
      synth.voices = [{ name: "Samantha" }, { name: "Daniel" }];
      synth.dispatchEvent(new Event("voiceschanged"));
      await picker.click();
      await page.getByRole("option", { name: "Daniel" }).click();
      await vi.waitFor(() =>
        expect(api.bots.update).toHaveBeenCalledWith({
          botId: "scout",
          voice: { autoRead: true, voiceName: "Daniel", rate: 1.5 },
        }),
      );
      await expect.element(picker).toHaveTextContent("Daniel");
      await picker.click();
      await page.getByRole("option", { name: "System voice" }).click();
      await vi.waitFor(() =>
        expect(api.bots.update).toHaveBeenLastCalledWith({
          botId: "scout",
          voice: { autoRead: true, voiceName: null, rate: 1.5 },
        }),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("double-click a switch ends on the toggled-back value", async () => {
    state.bots = [scout];
    await renderPane();
    const ask = page.getByRole("switch", { name: "Ask before acting" });
    await expect.element(ask).not.toBeChecked();
    const release = holdListRefetches();
    await ask.click();
    await ask.click();
    release();
    await vi.waitFor(() => expect(api.bots.update).toHaveBeenCalledTimes(2));
    expect(api.bots.update).toHaveBeenLastCalledWith({ botId: "scout", permission: "auto" });
    await expect.element(ask).not.toBeChecked();
  });

  it("a file that can't be shown says so", async () => {
    state.bots = [scout];
    api.shell.showInFolder.mockRejectedValueOnce(new Error("ENOENT"));
    await renderPane();
    await page.getByRole("button", { name: "Show report.pdf in folder" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't open this file. It may have been moved or deleted.");
  });

  it("a server that was removed reads Removed server", async () => {
    state.bots = [{ ...scout, serverId: "server-gone" }];
    await renderPane();
    await expect
      .element(page.getByRole("combobox", { name: "Runs on" }))
      .toHaveTextContent("Removed server");
  });
});
