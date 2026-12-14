import "../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { serverQueryKeys } from "~/lib/serverReactQuery";
import { useStore } from "~/store";

import { UsageRingButton } from "./UsageRingButton";

const AT = "2099-04-08T18:00:00.000Z";

const api = vi.hoisted(() => ({
  cloud: { getStatus: vi.fn() },
  server: { listProviderUsage: vi.fn(), getConfig: vi.fn(), getSettings: vi.fn() },
  cliAccounts: { usage: vi.fn() },
}));
vi.mock("~/nativeApi", () => ({ ensureNativeApi: () => api }));

const signedOut = { signedIn: false, apiBaseUrl: "https://api.test", checkedAt: AT };
const signedIn = {
  signedIn: true,
  apiBaseUrl: "https://api.test",
  email: "me@test.invalid",
  credits: {
    orgId: "o1",
    balances: { trial: "0", plan: "2000000000", topup: "0" },
    total: "2000000000",
    display: { total: "2000.00", trial: "0.00", plan: "2000.00", topup: "0.00" },
  },
  usage: {
    planId: "starter",
    windows: {
      fiveHour: {
        kind: "five_hour",
        limit: "1000000",
        used: "250000",
        remaining: "750000",
        resetsAt: null,
      },
      week: {
        kind: "week",
        limit: "2000000",
        used: "1000000",
        remaining: "1000000",
        resetsAt: "2099-04-14T18:00:00.000Z",
      },
    },
    banks: { count: 0, nextExpiresAt: null },
  },
  checkedAt: AT,
};

function snapshot(provider: string, overrides: Record<string, unknown> = {}) {
  return {
    provider,
    updatedAt: AT,
    limits: [],
    usageLines: [],
    source: `${provider}-source`,
    ...overrides,
  };
}

const connected = [
  snapshot("codex", {
    planName: "Pro",
    limits: [
      { window: "5h", usedPercent: 40 },
      { window: "Weekly", usedPercent: 30 },
    ],
    usageLines: [{ label: "Credits", value: "12.50" }],
  }),
  snapshot("claudeAgent", {
    planName: "Max",
    limits: [
      { window: "5h", usedPercent: 10 },
      { window: "Weekly", usedPercent: 88 },
    ],
  }),
  snapshot("cursor", { status: "needs-auth" }),
  snapshot("gemini", { status: "error" }),
];

function providerStatus(provider: string, authStatus = "authenticated") {
  return { provider, status: "ready", available: true, authStatus, checkedAt: AT };
}

// Each provider's usage is its own query: every one of them asks once.
const EVERY_PROVIDER = [
  [{ provider: "codex" }],
  [{ provider: "claudeAgent" }],
  [{ provider: "cursor" }],
  [{ provider: "gemini" }],
];

function renderRing(onManageUsage = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <div style={{ padding: 200 }}>
        <UsageRingButton onManageUsage={onManageUsage} />
      </div>
    </QueryClientProvider>,
  );
  const rings = page.getByTestId("usage-ring-button");
  return { client, onManageUsage, ring: rings.first(), rings };
}

function ringLabels() {
  return page
    .getByTestId("usage-ring-button")
    .elements()
    .map((ring) => ring.getAttribute("aria-label"));
}

// A provider's card in the popover; its accounts are regions inside it.
const card = (name: string) => page.getByRole("group", { name, exact: true });

function setTurn(provider: string, orchestrationStatus: string) {
  useStore.setState({
    threadSessionById: { t1: { provider, orchestrationStatus } },
  } as never);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  useStore.setState({ threadSessionById: {}, activityByThreadId: {} });
});

describe("UsageRingButton", () => {
  it("shows one ring per provider and lists every subscription", async () => {
    api.cloud.getStatus.mockResolvedValue(signedIn);
    api.server.listProviderUsage.mockResolvedValue(connected);
    api.server.getConfig.mockResolvedValue({
      providers: [
        providerStatus("codex"),
        providerStatus("opencode"),
        providerStatus("cursor", "unauthenticated"),
      ],
    });
    const { onManageUsage } = renderRing();

    // DJL Cloud, Codex and Claude report limits; Cursor is signed out and Gemini failed.
    await expect
      .poll(ringLabels)
      .toEqual([
        "DJL Cloud · Weekly · 50% left",
        "Codex · 5h · 60% left",
        "Claude · Weekly · 12% left",
      ]);
    const claude = page.getByRole("button", { name: "Claude · Weekly · 12% left" });
    // The provider's logo inside a track and a gradient arc in its tone.
    const svg = claude.element().querySelector("svg");
    expect(svg?.querySelectorAll("circle")).toHaveLength(2);
    expect(svg?.querySelector("stop")?.getAttribute("style")).toContain(
      "--usage-ring-warning-from",
    );
    expect(claude.element().querySelectorAll("svg")).toHaveLength(2);

    // Hovering a ring opens the card with every provider.
    await claude.hover();
    await expect.element(page.getByRole("button", { name: "Manage usage" })).toBeVisible();
    await expect.element(page.getByRole("dialog").getByText("Claude · 12% left")).toBeVisible();
    const block = (name: string) => page.getByRole("region", { name, exact: true });
    await expect
      .element(block("DJL Cloud").getByRole("progressbar", { name: "5h: 75% left" }))
      .toBeVisible();
    await expect
      .element(block("DJL Cloud").getByRole("progressbar", { name: "Weekly: 50% left" }))
      .toBeVisible();
    await expect.element(card("DJL Cloud").getByText("starter")).toBeVisible();
    await expect.element(block("DJL Cloud").getByText("2000.00 credits available")).toBeVisible();
    await expect
      .element(block("Codex").getByRole("progressbar", { name: "Weekly: 70% left" }))
      .toBeVisible();
    await expect.element(card("Codex").getByText("Pro")).toBeVisible();
    // Token totals, credits lines and the source stay in Settings → Usage.
    expect(block("Codex").getByText("12.50").elements()).toHaveLength(0);
    expect(page.getByText(/Usage source/).elements()).toHaveLength(0);
    await expect
      .element(block("Claude").getByRole("progressbar", { name: "Weekly: 12% left" }))
      .toHaveAttribute("aria-valuenow", "12");
    await expect.element(card("Cursor").getByText("Not signed in")).toBeVisible();
    await expect.element(card("Gemini").getByText("Unavailable")).toBeVisible();
    await expect.element(block("DJL").getByText("No limit data")).toBeVisible();
    expect(block("Cursor").getByRole("progressbar").elements()).toHaveLength(0);

    await page.getByRole("button", { name: "Manage usage" }).click();
    expect(onManageUsage).toHaveBeenCalledOnce();
    await expect
      .element(page.getByRole("button", { name: "Manage usage" }))
      .not.toBeInTheDocument();
  });

  it("as the status bar, shows each provider's limits in a row and refreshes them all", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2099-04-08T18:00:00.000Z"));
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.getConfig.mockResolvedValue({ providers: [providerStatus("codex")] });
    api.server.listProviderUsage.mockResolvedValue([
      snapshot("codex", {
        limits: [
          { window: "5h", usedPercent: 40, resetsAt: "2099-04-08T20:48:00.000Z" },
          { window: "Weekly", usedPercent: 30, resetsAt: "2099-04-12T23:00:00.000Z" },
        ],
      }),
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <UsageRingButton variant="statusbar" onManageUsage={vi.fn()} />
      </QueryClientProvider>,
    );

    const codex = page.getByRole("button", { name: "Codex · 5h · 60% left" });
    // Logo, a bar for the tightest limit, then every limit with the time until it resets.
    await expect.element(codex).toHaveTextContent("60% 2h 48m·70% 4d 5h");
    vi.useRealTimers();

    await page.getByRole("button", { name: "Refresh" }).click();
    await expect
      .poll(() => api.server.listProviderUsage.mock.calls.filter(([input]) => input?.forceRefresh))
      .toHaveLength(EVERY_PROVIDER.length);
  });

  it("shows limits an agent reported mid-turn when they are newer than the server's", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue(connected);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    renderRing();
    await expect.poll(ringLabels).toEqual(["Codex · 5h · 60% left", "Claude · Weekly · 12% left"]);

    useStore.setState({
      activityByThreadId: {
        t1: {
          limits: {
            id: "limits",
            kind: "account.rate-limits.updated",
            tone: "info",
            summary: "Rate limits updated",
            turnId: null,
            createdAt: "2099-04-08T18:05:00.000Z",
            payload: {
              provider: "codex",
              rateLimits: {
                primary: { usedPercent: 97, windowDurationMins: 300, resetsAt: 4_102_444_800 },
                secondary: null,
              },
            },
          },
        },
      },
    } as never);

    await expect.poll(ringLabels).toEqual(["Codex · 5h · 3% left", "Claude · Weekly · 12% left"]);
  });

  it("shows the last known usage the moment it opens, while it refreshes", async () => {
    localStorage.setItem(
      "djl:last-known-usage:v1:claudeAgent",
      JSON.stringify([
        snapshot("claudeAgent", { limits: [{ window: "Weekly", usedPercent: 88 }] }),
      ]),
    );
    api.cloud.getStatus.mockReturnValue(new Promise(() => undefined));
    api.server.listProviderUsage.mockReturnValue(new Promise(() => undefined));
    api.server.getConfig.mockReturnValue(new Promise(() => undefined));
    const { ring } = renderRing();

    await expect.element(ring).toHaveAttribute("aria-label", "Claude · Weekly · 12% left");
    // Saved numbers may be out of date, so the ring is dimmed until fresh ones arrive.
    expect(ring.element().querySelector("span")?.className).toContain("opacity-60");
    await ring.click();
    await expect.element(page.getByRole("dialog").getByText("Refreshing…")).toBeVisible();
  });

  it("remembers what the server reports for the next launch", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockImplementation(async (input: { provider?: string }) =>
      connected.filter((entry) => entry.provider === input.provider),
    );
    api.server.getConfig.mockResolvedValue({ providers: [] });
    const { ring } = renderRing();

    await expect.poll(ringLabels).toContain("Codex · 5h · 60% left");
    // Only what the ring needs: no token totals, credits, spend or vendor detail.
    expect(JSON.parse(localStorage.getItem("djl:last-known-usage:v1:codex") ?? "[]")).toEqual([
      {
        provider: "codex",
        updatedAt: AT,
        limits: [
          { window: "5h", usedPercent: 40 },
          { window: "Weekly", usedPercent: 30 },
        ],
        usageLines: [],
        source: "last-known",
        planName: "Pro",
      },
    ]);
    expect(ring.element().querySelector("span")?.className).not.toContain("opacity-60");
  });

  it("forgets saved AI account usage once there are no extra accounts", async () => {
    localStorage.setItem("djl:last-known-usage:v1:aiAccounts", JSON.stringify({ usage: [] }));
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([]);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    api.server.getSettings.mockResolvedValue({ cliAccounts: { accounts: [], active: {} } });
    renderRing();

    await expect.poll(() => localStorage.getItem("djl:last-known-usage:v1:aiAccounts")).toBeNull();
  });

  it("never lets one slow provider hold back the others", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockImplementation((input: { provider?: string }) =>
      input.provider === "claudeAgent"
        ? new Promise(() => undefined)
        : Promise.resolve(connected.filter((entry) => entry.provider === input.provider)),
    );
    api.server.getConfig.mockResolvedValue({ providers: [] });
    renderRing();

    await expect.poll(ringLabels).toEqual(["Codex · 5h · 60% left"]);
  });

  it("says Checking, not Not signed in, before the agents' sign-in has been checked", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([snapshot("cursor", { status: "needs-auth" })]);
    api.server.getConfig.mockReturnValue(new Promise(() => undefined));
    const { ring } = renderRing();

    await ring.click();
    await expect.element(card("Cursor").getByText("Checking…")).toBeVisible();
    expect(card("Cursor").getByText("Not signed in").elements()).toHaveLength(0);
  });

  it("keeps a muted track while usage is loading", async () => {
    api.cloud.getStatus.mockReturnValue(new Promise(() => undefined));
    api.server.listProviderUsage.mockReturnValue(new Promise(() => undefined));
    api.server.getConfig.mockReturnValue(new Promise(() => undefined));
    const { ring } = renderRing();

    await expect.element(ring).toHaveAttribute("aria-label", "Loading provider usage…");
    expect(ringLabels()).toHaveLength(1);
    const svg = ring.element().querySelector("svg");
    expect(svg?.querySelectorAll("circle")).toHaveLength(1);
    await ring.click();
    await expect
      .element(page.getByRole("dialog").getByText("Loading provider usage…"))
      .toBeVisible();
  });

  it("stays muted with no limit data when nothing is connected and omits DJL Cloud when signed out", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([
      snapshot("codex", { status: "needs-auth", limits: [{ window: "Weekly", usedPercent: 99 }] }),
    ]);
    api.server.getConfig.mockResolvedValue({
      providers: [providerStatus("codex", "unauthenticated")],
    });
    const { ring } = renderRing();

    await expect.element(ring).toHaveAttribute("aria-label", "No limit data");
    expect(ring.element().querySelectorAll("circle")).toHaveLength(1);
    await ring.click();
    await expect.element(card("Codex").getByText("Not signed in")).toBeVisible();
    expect(page.getByRole("region", { name: "DJL Cloud" }).elements()).toHaveLength(0);
    expect(page.getByRole("progressbar").elements()).toHaveLength(0);
  });

  it("polls every five minutes when idle and refetches on open only when the data is over a minute old", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue(connected);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    const { client, ring } = renderRing();
    const key = serverQueryKeys.allProviderUsage("codex");

    await expect.poll(ringLabels).toContain("Claude · Weekly · 12% left");
    const pace = () =>
      client
        .getQueryCache()
        .find({ queryKey: key })
        ?.observers.map((observer) => [
          (observer.options.refetchInterval as () => number)(),
          observer.options.refetchIntervalInBackground,
        ]);
    expect(pace()).toEqual([[300_000, false]]);

    await ring.click();
    await expect.element(page.getByRole("button", { name: "Manage usage" })).toBeVisible();
    expect(api.server.listProviderUsage).toHaveBeenCalledTimes(4);
    await ring.click();
    await expect
      .element(page.getByRole("button", { name: "Manage usage" }))
      .not.toBeInTheDocument();

    client.setQueryData(key, connected, { updatedAt: Date.now() - 61_000 });
    await ring.click();
    await expect.element(page.getByRole("button", { name: "Manage usage" })).toBeVisible();
    await vi.waitFor(() => expect(api.server.listProviderUsage).toHaveBeenCalledTimes(5));
    expect(api.server.listProviderUsage.mock.calls).toEqual([
      ...EVERY_PROVIDER,
      [{ provider: "codex" }],
    ]);
  });

  it("asks the vendor again the moment a chat's turn ends", async () => {
    const codex = (usedPercent: number) => [
      snapshot("codex", { limits: [{ window: "Weekly", usedPercent }] }),
    ];
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    api.server.listProviderUsage.mockResolvedValue(codex(30));
    setTurn("codex", "running");
    const { ring } = renderRing();
    await expect.element(ring).toHaveAttribute("aria-label", "Codex · Weekly · 70% left");
    expect(api.server.listProviderUsage.mock.calls).toEqual(EVERY_PROVIDER);

    api.server.listProviderUsage.mockResolvedValue(codex(45));
    setTurn("codex", "ready");

    await expect.element(ring).toHaveAttribute("aria-label", "Codex · Weekly · 55% left");
    expect(api.server.listProviderUsage.mock.calls.slice(4)).toEqual([
      [{ forceRefresh: true, provider: "codex" }],
      ...EVERY_PROVIDER,
    ]);
    expect(api.cloud.getStatus).toHaveBeenCalledTimes(1);
  });

  it("re-reads the DJL Cloud balance when a DJL Cloud turn ends", async () => {
    api.cloud.getStatus.mockResolvedValue(signedIn);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    api.server.listProviderUsage.mockResolvedValue([]);
    setTurn("djlCloud", "running");
    const { ring } = renderRing();
    await expect.element(ring).toHaveAttribute("aria-label", "DJL Cloud · Weekly · 50% left");

    const week = { ...signedIn.usage.windows.week, used: "1800000", remaining: "200000" };
    api.cloud.getStatus.mockResolvedValue({
      ...signedIn,
      usage: { ...signedIn.usage, windows: { ...signedIn.usage.windows, week } },
    });
    setTurn("djlCloud", "ready");

    await expect.element(ring).toHaveAttribute("aria-label", "DJL Cloud · Weekly · 10% left");
    expect(
      api.server.listProviderUsage.mock.calls.some(([input]) => input.forceRefresh === true),
    ).toBe(false);
  });

  it("polls every minute while a turn runs and for a short while after", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue(connected);
    api.server.getConfig.mockResolvedValue({ providers: [] });
    setTurn("pi", "running");
    const { client } = renderRing();
    const pace = () =>
      client
        .getQueryCache()
        .find({ queryKey: serverQueryKeys.allProviderUsage("codex") })
        ?.observers.map((observer) => (observer.options.refetchInterval as () => number)());

    await expect.poll(ringLabels).toContain("Claude · Weekly · 12% left");
    expect(pace()).toEqual([60_000]);
    setTurn("pi", "ready");
    await expect.poll(() => api.server.listProviderUsage.mock.calls.length).toBe(8);
    expect(pace()).toEqual([60_000]);
  });

  it("lists every AI account and follows the one new chats use", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([
      snapshot("claudeAgent", { planName: "Max", limits: [{ window: "5h", usedPercent: 92 }] }),
    ]);
    api.server.getConfig.mockResolvedValue({ providers: [providerStatus("claudeAgent")] });
    api.server.getSettings.mockResolvedValue({
      cliAccounts: {
        accounts: [{ id: "claude-work", provider: "claudeAgent", name: "Work", dir: "/x" }],
        active: { claudeAgent: "claude-work" },
      },
    });
    api.cliAccounts.usage.mockResolvedValue({
      usage: [
        {
          accountId: "claude-work",
          provider: "claudeAgent",
          snapshot: snapshot("claudeAgent", { limits: [{ window: "5h", usedPercent: 30 }] }),
        },
      ],
    });
    const { ring } = renderRing();

    // The main login has 8% left, but new chats use Work, so the ring follows Work.
    await expect.element(ring).toHaveAttribute("aria-label", "Claude · Work · 5h · 70% left");
    await ring.click();
    await expect
      .element(page.getByRole("region", { name: "Claude · Main account", exact: true }))
      .toBeVisible();
    const work = page.getByRole("region", { name: "Claude · Work", exact: true });
    await expect.element(work.getByText("In use")).toBeVisible();
    await expect.element(work.getByRole("progressbar", { name: "5h: 70% left" })).toBeVisible();
  });

  it("shows an idle account as signed in, with when its usage comes back", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([
      snapshot("claudeAgent", { limits: [{ window: "5h", usedPercent: 30 }] }),
    ]);
    api.server.getConfig.mockResolvedValue({ providers: [providerStatus("claudeAgent")] });
    api.server.getSettings.mockResolvedValue({
      cliAccounts: {
        accounts: [{ id: "claude-work", provider: "claudeAgent", name: "Work", dir: "/x" }],
        active: {},
      },
    });
    api.cliAccounts.usage.mockResolvedValue({
      usage: [
        {
          accountId: "claude-work",
          provider: "claudeAgent",
          snapshot: snapshot("claudeAgent", { status: "needs-auth" }),
          signedIn: true,
        },
      ],
    });
    const { ring } = renderRing();
    await ring.click();
    const work = page.getByRole("region", { name: "Claude · Work", exact: true });
    await expect.element(work.getByText("Signed in", { exact: true })).toBeVisible();
    await expect.element(work.getByText(/after this account's next chat/)).toBeVisible();
    expect(work.getByText("Not signed in").elements()).toHaveLength(0);
  });

  it("says when an extra account is signed in as the main login again", async () => {
    api.cloud.getStatus.mockResolvedValue(signedOut);
    api.server.listProviderUsage.mockResolvedValue([
      snapshot("claudeAgent", { limits: [{ window: "5h", usedPercent: 30 }] }),
    ]);
    api.server.getConfig.mockResolvedValue({ providers: [providerStatus("claudeAgent")] });
    api.server.getSettings.mockResolvedValue({
      cliAccounts: {
        accounts: [{ id: "claude-work", provider: "claudeAgent", name: "Work", dir: "/x" }],
        active: {},
      },
    });
    api.cliAccounts.usage.mockResolvedValue({
      usage: [
        {
          accountId: "claude-work",
          provider: "claudeAgent",
          snapshot: snapshot("claudeAgent", { limits: [{ window: "5h", usedPercent: 30 }] }),
          sameLoginAs: "default",
        },
      ],
    });
    const { ring } = renderRing();
    await ring.click();
    const work = page.getByRole("region", { name: "Claude · Work", exact: true });
    await expect.element(work.getByText("Same login as Main account")).toBeVisible();
    await expect.element(work.getByText(/Sign out of claude\.ai/)).toBeVisible();
    const main = page.getByRole("region", { name: "Claude · Main account", exact: true });
    expect(main.getByText(/Same login as/).elements()).toHaveLength(0);
  });
});
