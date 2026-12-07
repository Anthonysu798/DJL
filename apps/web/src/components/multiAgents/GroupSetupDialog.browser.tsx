import "../../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { GroupSetupDialog } from "~/multiAgents/GroupSetupDialog";

// A provider check from long ago: opening the picker checks again in the background.
const OLD = "2000-01-01T00:00:00.000Z";

const api = vi.hoisted(() => ({
  server: { getConfig: vi.fn(), refreshProviders: vi.fn() },
  harnesses: { listAccounts: vi.fn() },
  bots: { list: vi.fn() },
  groups: { create: vi.fn() },
}));
vi.mock("~/nativeApi", () => ({ ensureNativeApi: () => api, readNativeApi: () => api }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));

const status = (provider: string, available: boolean, authStatus: string, checkedAt = OLD) => ({
  provider,
  status: authStatus === "authenticated" ? "ready" : "warning",
  available,
  authStatus,
  checkedAt,
});

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GroupSetupDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("GroupSetupDialog", () => {
  it("offers the agents the last provider check found ready, without probing every CLI again", async () => {
    api.bots.list.mockResolvedValue({ bots: [] });
    api.server.getConfig.mockResolvedValue({
      providers: [
        status("codex", true, "authenticated"),
        status("claudeAgent", true, "authenticated"),
        status("grok", true, "unauthenticated"),
        status("gemini", false, "unknown"),
      ],
    });
    // A fresh check runs in the background; its answer arrives later.
    api.server.refreshProviders.mockReturnValue(new Promise(() => undefined));
    api.harnesses.listAccounts.mockReturnValue(new Promise(() => undefined));
    renderDialog();

    await expect.element(page.getByRole("checkbox", { name: "Claude" })).toBeEnabled();
    await expect.element(page.getByRole("checkbox", { name: "Codex" })).toBeEnabled();
    expect(page.getByRole("checkbox", { name: "Grok" }).elements()).toHaveLength(0);
    await expect.element(page.getByRole("button", { name: "Gemini" })).toBeVisible();
    expect(api.harnesses.listAccounts).not.toHaveBeenCalled();
    expect(api.server.refreshProviders).toHaveBeenCalledOnce();
  });

  it("shows every agent as checking until the first provider check", async () => {
    api.bots.list.mockResolvedValue({ bots: [] });
    api.server.getConfig.mockResolvedValue({ providers: [] });
    api.server.refreshProviders.mockReturnValue(new Promise(() => undefined));
    api.harnesses.listAccounts.mockReturnValue(new Promise(() => undefined));
    renderDialog();

    await expect.element(page.getByRole("checkbox", { name: "Claude" })).toBeDisabled();
    expect(page.getByText("Not set up yet").elements()).toHaveLength(0);
  });

  it("does not check every CLI again when the last check is recent", async () => {
    const now = new Date().toISOString();
    api.bots.list.mockResolvedValue({ bots: [] });
    api.server.getConfig.mockResolvedValue({
      providers: [status("codex", true, "authenticated", now)],
    });
    renderDialog();

    await expect.element(page.getByRole("checkbox", { name: "Codex" })).toBeEnabled();
    expect(api.server.refreshProviders).not.toHaveBeenCalled();
  });

  it("drops a picked agent that the background check finds is no longer ready", async () => {
    let finishCheck!: (result: unknown) => void;
    api.bots.list.mockResolvedValue({ bots: [] });
    api.groups.create.mockResolvedValue({ id: "g1" });
    api.server.getConfig.mockResolvedValue({
      providers: [
        status("codex", true, "authenticated"),
        status("claudeAgent", true, "authenticated"),
      ],
    });
    api.server.refreshProviders.mockReturnValue(
      new Promise((resolve) => {
        finishCheck = resolve;
      }),
    );
    renderDialog();

    await page.getByRole("checkbox", { name: "Codex" }).click();
    await page.getByRole("checkbox", { name: "Claude" }).click();
    const now = new Date().toISOString();
    finishCheck({
      providers: [
        status("codex", true, "unauthenticated", now),
        status("claudeAgent", true, "authenticated", now),
      ],
    });
    await expect.element(page.getByRole("button", { name: "Codex" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Create group" }).click();

    await vi.waitFor(() =>
      expect(api.groups.create).toHaveBeenCalledWith(
        expect.objectContaining({ members: [{ provider: "claudeAgent" }] }),
      ),
    );
  });
});
