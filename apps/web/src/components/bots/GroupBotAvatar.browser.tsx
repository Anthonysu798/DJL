import { BotId, ProjectId, type Bot } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { GroupAgentAvatar } from "~/multiAgents/GroupAgentAvatar";
import "../../index.css";

const bot: Bot = {
  id: BotId.makeUnsafe("b1"),
  projectId: ProjectId.makeUnsafe("p-b1"),
  homePath: "/tmp/bots/b1",
  name: "Scout",
  description: "",
  avatar: { emoji: "🦊", color: "#2563EB", image: null },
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

const api = vi.hoisted(() => ({ bots: { list: vi.fn(async () => ({ bots: [] as Bot[] })) } }));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));

afterEach(async () => {
  await cleanup();
});

const renderAvatar = (botId: string | undefined) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <div data-testid="host">
        <GroupAgentAvatar provider="codex" {...(botId ? { botId: BotId.makeUnsafe(botId) } : {})} />
      </div>
    </QueryClientProvider>,
  );

describe("GroupAgentAvatar for a bot member", () => {
  it("draws the bot's avatar when the bot exists", async () => {
    api.bots.list.mockResolvedValue({ bots: [bot] });
    await renderAvatar("b1");
    await expect.element(page.getByTestId("bot-avatar-tile")).toBeVisible();
    await expect.element(page.getByTestId("host")).toHaveTextContent("🦊");
  });

  it("falls back to the provider look when the bot is gone", async () => {
    api.bots.list.mockResolvedValue({ bots: [] });
    await renderAvatar("b-gone");
    await vi.waitFor(() => expect(api.bots.list).toHaveBeenCalled());
    await vi.waitFor(() =>
      expect(page.getByTestId("host").element().querySelector("svg")).not.toBeNull(),
    );
    expect(page.getByTestId("bot-avatar-tile").elements()).toHaveLength(0);
  });

  it("a provider member stays a provider tile", async () => {
    api.bots.list.mockClear();
    await renderAvatar(undefined);
    expect(page.getByTestId("bot-avatar-tile").elements()).toHaveLength(0);
    expect(api.bots.list).not.toHaveBeenCalled();
  });
});
