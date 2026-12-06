import "../../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { GroupSetupDialog } from "~/multiAgents/GroupSetupDialog";

const AT = "2099-04-08T18:00:00.000Z";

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

const status = (provider: string, available: boolean, authStatus: string) => ({
  provider,
  status: authStatus === "authenticated" ? "ready" : "warning",
  available,
  authStatus,
  checkedAt: AT,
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
});
