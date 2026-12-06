import "../../index.css";

import { DEFAULT_SERVER_SETTINGS } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

const AT = "2099-04-08T18:00:00.000Z";
const RESET = "2099-04-09T01:00:00.000Z";

const api = vi.hoisted(() => ({
  cloud: { getStatus: vi.fn() },
  server: { listProviderUsage: vi.fn(), getConfig: vi.fn(), getSettings: vi.fn() },
  cliAccounts: { usage: vi.fn() },
}));
vi.mock("~/nativeApi", () => ({ ensureNativeApi: () => api, readNativeApi: () => api }));

function snapshot(provider: string, usedPercent: number) {
  return {
    provider,
    updatedAt: AT,
    source: "live",
    status: "ok",
    usageLines: [],
    limits: [{ window: "5h", usedPercent, resetsAt: RESET, windowDurationMins: 300 }],
  };
}

async function mount(
  cliAccounts: unknown,
  usage: ReadonlyArray<Record<string, unknown>> = [
    snapshot("claudeAgent", 92),
    snapshot("codex", 40),
  ],
  aiUsage: ReadonlyArray<Record<string, unknown>> = [
    { accountId: "default", provider: "claudeAgent", snapshot: snapshot("claudeAgent", 92) },
    { accountId: "claude-work", provider: "claudeAgent", snapshot: snapshot("claudeAgent", 30) },
  ],
  providers: ReadonlyArray<Record<string, unknown>> = [],
) {
  api.cloud.getStatus.mockResolvedValue({
    signedIn: false,
    apiBaseUrl: "https://api.test",
    checkedAt: AT,
  });
  api.server.listProviderUsage.mockResolvedValue(usage);
  api.server.getConfig.mockResolvedValue({ providers });
  api.server.getSettings.mockResolvedValue({ ...DEFAULT_SERVER_SETTINGS, cliAccounts });
  api.cliAccounts.usage.mockResolvedValue({ usage: aiUsage });
  const { ProviderUsageSettingsPanel } = await import("./ProviderUsageSettingsPanel");
  const root = createRootRoute({ component: () => <ProviderUsageSettingsPanel /> });
  const settings = createRoute({ getParentRoute: () => root, path: "/settings" });
  const router = createRouter({
    routeTree: root.addChildren([settings]),
    history: createMemoryHistory({ initialEntries: ["/settings"] }),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <div className="dark bg-background p-6 text-foreground">
        <RouterProvider router={router} />
      </div>
    </QueryClientProvider>,
  );
  return router;
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

it("shows each extra AI account next to its provider and marks the one in use", async () => {
  await mount({
    accounts: [{ id: "claude-work", provider: "claudeAgent", name: "Work", dir: "/tmp/work" }],
    active: { claudeAgent: "claude-work" },
  });
  await expect.element(page.getByText("Claude · Work", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Claude · Main account", { exact: true })).toBeVisible();
  await expect.element(page.getByText("70% left")).toBeVisible();
  expect(page.getByText("In use", { exact: true }).elements()).toHaveLength(1);
  // Codex has no extra accounts, so its card keeps its plain name.
  await expect.element(page.getByText("Codex", { exact: true })).toBeVisible();
});

it("says when an extra account is signed in as the main login again", async () => {
  await mount(
    {
      accounts: [{ id: "claude-work", provider: "claudeAgent", name: "Work", dir: "/tmp/work" }],
      active: {},
    },
    undefined,
    [
      { accountId: "default", provider: "claudeAgent", snapshot: snapshot("claudeAgent", 92) },
      {
        accountId: "claude-work",
        provider: "claudeAgent",
        snapshot: snapshot("claudeAgent", 92),
        sameLoginAs: "default",
      },
    ],
  );
  await expect.element(page.getByText("Same login as Main account")).toBeVisible();
});

it("does not ask for account usage when there are no extra accounts", async () => {
  await mount({ accounts: [], active: {} });
  await expect.element(page.getByText("Claude", { exact: true })).toBeVisible();
  expect(page.getByText("In use", { exact: true }).elements()).toHaveLength(0);
  expect(api.cliAccounts.usage).not.toHaveBeenCalled();
});

it("offers a Sign in button instead of a terminal command when an account is signed out", async () => {
  const router = await mount(
    { accounts: [], active: {} },
    [
      {
        provider: "cursor",
        updatedAt: AT,
        source: "cursor",
        status: "needs-auth",
        detail: "Sign in with `cursor-agent login` to see usage.",
        usageLines: [],
        limits: [],
      },
    ],
    undefined,
    // Cursor's own CLI check says signed out; without one the card says Checking.
    [
      {
        provider: "cursor",
        status: "warning",
        available: true,
        authStatus: "unauthenticated",
        checkedAt: AT,
      },
    ],
  );
  await expect
    .element(page.getByText("Sign in to Cursor to see what you have left."))
    .toBeVisible();
  expect(page.getByText(/cursor-agent login/).elements()).toHaveLength(0);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect
    .poll(() => (router.state.location.search as Record<string, unknown>).section)
    .toBe("accounts");
});

it("says only Checking while the CLI's own sign-in check has not answered", async () => {
  await mount({ accounts: [], active: {} }, [
    {
      provider: "cursor",
      updatedAt: AT,
      source: "cursor",
      status: "needs-auth",
      usageLines: [],
      limits: [],
    },
  ]);
  await expect.element(page.getByText("Checking…")).toBeVisible();
  expect(page.getByText(/You're signed in to Cursor/).elements()).toHaveLength(0);
  expect(page.getByText(/Sign in to Cursor/).elements()).toHaveLength(0);
});

it("calls a signed-out extra account Not signed in, with no numbers", async () => {
  const router = await mount(
    {
      accounts: [{ id: "codex-work", provider: "codex", name: "Work", dir: "/tmp/codex-work" }],
      active: {},
    },
    undefined,
    [
      { accountId: "default", provider: "codex", snapshot: snapshot("codex", 40) },
      {
        accountId: "codex-work",
        provider: "codex",
        snapshot: { ...snapshot("codex", 0), status: "needs-auth", limits: [] },
        signedIn: false,
      },
    ],
  );
  const title = page.getByText("Codex · Work", { exact: true });
  await expect.element(title).toBeVisible();
  await expect.element(page.getByText("Sign in to Codex to see what you have left.")).toBeVisible();
  const workCard = title.element().closest(".p-4");
  expect(workCard?.textContent).toContain("Not signed in");
  expect(workCard?.textContent).not.toContain("isn't available");
  expect(workCard?.querySelector("[role='progressbar']")).toBeNull();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect
    .poll(() => (router.state.location.search as Record<string, unknown>).section)
    .toBe("accounts");
});
