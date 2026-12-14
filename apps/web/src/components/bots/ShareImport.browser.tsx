import { type Bot, type BotCreateInput, BotId, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { ImportBotDialog } from "./ImportBotDialog";
import { ShareBotDialog } from "./ShareBotDialog";
import "../../index.css";

const download = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({
  exportResult: {
    fileName: "scout.djlbot.md",
    text: "---\ndjl-bot: 1\n---\n",
    secretFindings: [] as unknown[],
  },
  preview: null as unknown,
}));
const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: [] })),
    exportBot: vi.fn(async () => state.exportResult),
    previewImport: vi.fn(async () => state.preview),
    create: vi.fn(async (input: BotCreateInput) => ({ ...input, id: "bot-new" })),
  },
  provider: {
    listSkillsCatalog: vi.fn(async () => ({
      skills: [{ name: "djl-research", path: "/skills/djl-research/SKILL.md", enabled: true }],
    })),
  },
  shell: { openExternal: vi.fn(async (_url: string) => {}) },
  harnesses: {
    listAccounts: vi.fn(async () => ({
      accounts: [{ id: "claudeAgent", installed: true, enabled: true, status: "ready" }],
    })),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/lib/browserDownload", () => ({ downloadBlob: download }));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: () => <span data-testid="model-picker" />,
}));
vi.mock("~/bots/useDefaultBotModelSelection", () => ({
  useDefaultBotModelSelection: () => ({ provider: "claudeAgent", model: "claude-sonnet-5" }),
}));

const scout: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/tmp/bots/scout",
  name: "Scout",
  description: "Finds facts.",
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

const withQuery = (node: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
);

const importedPackage = {
  name: "Helper",
  description: "Helps.",
  avatar: { emoji: "🦊", color: "#D97706" },
  soul: "## What I do\nHelp.",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: true,
  skillNames: ["djl-research", "mystery-skill"],
  starters: ["Hi"],
};

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
  download.mockClear();
  api.shell.openExternal.mockClear();
  api.bots.exportBot.mockClear();
  api.bots.create.mockClear();
  state.exportResult = {
    fileName: "scout.djlbot.md",
    text: "---\ndjl-bot: 1\n---\n",
    secretFindings: [],
  };
});

describe("ShareBotDialog", () => {
  it("share with a key-like line disables saving", async () => {
    state.exportResult = { ...state.exportResult, secretFindings: [{ line: 3, kind: "api-key" }] };
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await expect
      .element(page.getByText("Line 3 of the soul looks like a key. Remove it to share."))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Save file" })).toBeDisabled();
  });

  it("Save file downloads scout.djlbot.md", async () => {
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await page.getByRole("button", { name: "Save file" }).click();
    expect(download).toHaveBeenCalledWith(expect.any(Blob), "scout.djlbot.md");
  });
});

describe("Publish to the gallery", () => {
  it("copies the file, saves it, explains, then opens GitHub's new-file page", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await page.getByRole("button", { name: "Publish to the gallery" }).click();
    await expect
      .element(
        page.getByText(
          "Your buddy file is copied. GitHub opens so you can paste it and propose it to the gallery. Nothing is posted until you submit it there.",
        ),
      )
      .toBeVisible();
    expect(api.bots.exportBot.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(writeText).toHaveBeenCalledWith("---\ndjl-bot: 1\n---\n");
    expect(download).toHaveBeenCalledWith(expect.any(Blob), "scout.djlbot.md");
    expect(api.shell.openExternal).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Open GitHub" }).click();
    await vi.waitFor(() =>
      expect(api.shell.openExternal).toHaveBeenCalledWith(
        "https://github.com/Anthonysu798/djl-bots/new/main/bots?filename=scout.djlbot.md",
      ),
    );
  });

  it("stops and shows the finding when the fresh export has a key", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await expect
      .element(page.getByRole("button", { name: "Publish to the gallery" }))
      .toBeEnabled();
    state.exportResult = { ...state.exportResult, secretFindings: [{ line: 2, kind: "api-key" }] };
    await page.getByRole("button", { name: "Publish to the gallery" }).click();
    await expect
      .element(page.getByText("Line 2 of the soul looks like a key. Remove it to share."))
      .toBeVisible();
    expect(writeText).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
    expect(api.shell.openExternal).not.toHaveBeenCalled();
    expect(page.getByRole("button", { name: "Open GitHub" }).elements()).toHaveLength(0);
  });

  it("is disabled while the soul has a key", async () => {
    state.exportResult = { ...state.exportResult, secretFindings: [{ line: 3, kind: "api-key" }] };
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await expect
      .element(page.getByRole("button", { name: "Publish to the gallery" }))
      .toBeDisabled();
  });
});

describe("ImportBotDialog", () => {
  const pasteAndContinue = async () => {
    await page.getByRole("tab", { name: "Paste" }).click();
    await page.getByRole("textbox", { name: "Paste the text of a .djlbot.md file" }).fill("---");
    await page.getByRole("button", { name: "Continue" }).click();
  };

  it("pasting a newer file explains it", async () => {
    state.preview = { ok: false, reason: "newer-version", detail: "djl-bot: 2" };
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await expect
      .element(page.getByText("This buddy was made with a newer DJL. Update DJL, then try again."))
      .toBeVisible();
  });

  it("pasted bot shows the review with safety banner and skipped skills", async () => {
    state.preview = { ok: true, package: importedPackage, ignoredKeys: [], source: "pasted text" };
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await expect
      .element(page.getByText("Someone else made this buddy.", { exact: false }))
      .toBeVisible();
    await expect
      .element(page.getByText("Not on this computer, skipped: mystery-skill"))
      .toBeVisible();
  });

  it("the review shows the file's suggested permission and that the bot starts asking", async () => {
    state.preview = {
      ok: true,
      package: { ...importedPackage, permission: "auto" },
      ignoredKeys: [],
      source: "pasted text",
    };
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await expect
      .element(
        page.getByText(
          "Suggested: acts without asking. Starts as Ask before acting; change it in Details.",
        ),
      )
      .toBeVisible();
  });

  it("a file without a suggestion still says the bot starts asking", async () => {
    state.preview = { ok: true, package: importedPackage, ignoredKeys: [], source: "pasted text" };
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await expect
      .element(
        page.getByText("Starts as Ask before acting; change it in Details.", { exact: true }),
      )
      .toBeVisible();
  });

  it("imported bot starts with computer use off and falls back to a ready AI", async () => {
    state.preview = { ok: true, package: importedPackage, ignoredKeys: [], source: "pasted text" };
    const onImported = vi.fn();
    await render(
      withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={onImported} />),
    );
    await pasteAndContinue();
    await page.getByRole("button", { name: "Add buddy" }).click();
    await vi.waitFor(() => expect(onImported).toHaveBeenCalled());
    expect(api.bots.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Helper",
        computerUse: false,
        modelSelection: { provider: "claudeAgent", model: "claude-sonnet-5" },
        skills: [{ name: "djl-research", path: "/skills/djl-research/SKILL.md" }],
        avatar: { emoji: "🦊", color: "#D97706", image: null },
        importedFrom: "pasted text",
        presetId: null,
      }),
    );
  });
  it("a failed add says so", async () => {
    state.preview = { ok: true, package: importedPackage, ignoredKeys: [], source: "pasted text" };
    api.bots.create.mockRejectedValueOnce(new Error("boom"));
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await page.getByRole("button", { name: "Add buddy" }).click();
    await expect
      .element(page.getByText("Couldn't save the buddy. Try again.", { exact: true }))
      .toBeVisible();
  });

  it("the file tab offers a plain Choose file button", async () => {
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await expect
      .element(page.getByRole("button", { name: "Choose a .djlbot.md file", exact: true }))
      .toBeVisible();
  });
  it("a key outside the soul gets its own message", async () => {
    state.exportResult = {
      ...state.exportResult,
      secretFindings: [{ line: 1, kind: "api-key", field: "profile" }],
    };
    await render(withQuery(<ShareBotDialog bot={scout} open onOpenChange={() => {}} />));
    await expect
      .element(
        page.getByText(
          "The name, description or Try asking questions look like they hold a key. Remove it to share.",
        ),
      )
      .toBeVisible();
  });

  it("pasted text that is too big is refused before sending", async () => {
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await page.getByRole("tab", { name: "Paste" }).click();
    const box = page.getByRole("textbox", { name: "Paste the text of a .djlbot.md file" });
    (box.element() as HTMLTextAreaElement).value = "";
    await box.fill("a".repeat(262_145));
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText("That file is too big to be a buddy.")).toBeVisible();
  });

  it("a preview that fails to reach DJL says so", async () => {
    api.bots.previewImport.mockRejectedValueOnce(new Error("offline"));
    await render(withQuery(<ImportBotDialog open onOpenChange={() => {}} onImported={() => {}} />));
    await pasteAndContinue();
    await expect
      .element(page.getByText("Couldn't read that buddy file. Try again.", { exact: true }))
      .toBeVisible();
  });
});
