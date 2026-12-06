import "../../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

const api = vi.hoisted(() => ({ stats: { getRecentStartups: vi.fn() } }));
vi.mock("~/nativeApi", () => ({ ensureNativeApi: () => api, readNativeApi: () => api }));

const startup = (acceptedAt: string, readyMs: number, hooks: unknown[]) => ({
  id: `activity-${acceptedAt}`,
  timing: timing(acceptedAt, readyMs, hooks),
});
const timing = (acceptedAt: string, readyMs: number, hooks: unknown[]) => ({
  provider: "claudeAgent",
  start: "cold",
  acceptedAt,
  sessionMs: 0,
  spawnMs: 100,
  hooksMs: 1000,
  readyMs,
  sentMs: readyMs + 50,
  firstTokenMs: readyMs + 900,
  doneMs: readyMs + 1500,
  hooks,
});

async function mount() {
  const { ClaudeStartupsPanel } = await import("./ClaudeStartupsPanel");
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <div className="bg-background p-6 text-foreground">
        <ClaudeStartupsPanel />
      </div>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("shows the typical Claude startup and the plugin hooks that slow it most", async () => {
  api.stats.getRecentStartups.mockResolvedValue({
    startups: [
      startup("2026-12-06T10:05:00.000Z", 4100, [
        { ms: 5000, source: "plugin", name: "security-guidance", async: true },
        { ms: 3200, source: "plugin", name: "stripe" },
        { ms: 400, source: "settings" },
      ]),
      startup("2026-12-06T10:00:00.000Z", 2100, [{ ms: 1000, source: "plugin", name: "stripe" }]),
    ],
  });
  await mount();
  await expect.element(page.getByText("Recent Claude startups")).toBeVisible();
  expect(api.stats.getRecentStartups).toHaveBeenCalledWith({ provider: "claudeAgent" });
  await expect.element(page.getByText("Typical startup: 3.0s")).toBeVisible();
  await expect.element(page.getByText("average 2.1s, slowest 3.2s")).toBeVisible();
  await expect.element(page.getByText("a hook in your settings")).toBeVisible();
  // A hook that ran in the background still costs CPU, so it stays listed, marked as such.
  await expect
    .element(page.getByText("average 5.0s, slowest 5.0s · runs in the background"))
    .toBeVisible();
  await expect
    .element(page.getByText("4.0s to start · stripe 3.2s · Started in 5.0s"))
    .toBeVisible();
});

it("says when no startup has been recorded yet", async () => {
  api.stats.getRecentStartups.mockResolvedValue({ startups: [] });
  await mount();
  await expect.element(page.getByText(/No Claude startups recorded yet/)).toBeVisible();
});
