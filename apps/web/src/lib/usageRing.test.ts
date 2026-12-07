import type {
  CloudAccountStatus,
  ServerProviderStatus,
  ServerProviderUsageSnapshot,
} from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  deriveUsageRingEntries,
  finishedTurnProviders,
  groupUsageRingEntries,
  runningTurnsKey,
  selectLowestUsageRow,
  selectUsageRings,
} from "./usageRing";

const AT = "2099-04-08T18:00:00.000Z";

function snapshot(
  provider: ServerProviderUsageSnapshot["provider"],
  overrides: Partial<ServerProviderUsageSnapshot> = {},
): ServerProviderUsageSnapshot {
  return { provider, updatedAt: AT, limits: [], usageLines: [], source: "test", ...overrides };
}

function providerStatus(
  provider: ServerProviderStatus["provider"],
  overrides: Partial<ServerProviderStatus> = {},
): ServerProviderStatus {
  return {
    provider,
    status: "ready",
    available: true,
    authStatus: "authenticated",
    checkedAt: AT,
    ...overrides,
  };
}

function cloud(
  windows: { fiveHour: [limit: string, remaining: string]; week: [string, string] } | null,
  overrides: Partial<CloudAccountStatus> = {},
): CloudAccountStatus {
  return {
    signedIn: true,
    apiBaseUrl: "https://api.test",
    checkedAt: AT,
    ...(windows
      ? {
          usage: {
            planId: "starter",
            windows: {
              fiveHour: {
                kind: "five_hour",
                limit: windows.fiveHour[0],
                used: "0",
                remaining: windows.fiveHour[1],
                resetsAt: null,
              },
              week: {
                kind: "week",
                limit: windows.week[0],
                used: "0",
                remaining: windows.week[1],
                resetsAt: "2099-04-14T18:00:00.000Z",
              },
            },
            banks: { count: 0, nextExpiresAt: null },
          },
        }
      : {}),
    ...overrides,
  } as CloudAccountStatus;
}

describe("usageRing", () => {
  it("picks the lowest remaining row across providers without merging same-named windows", () => {
    const entries = deriveUsageRingEntries({
      cloud: null,
      providerStatuses: [],
      snapshots: [
        snapshot("claudeAgent", {
          planName: "Max",
          limits: [
            { window: "5h", usedPercent: 10 },
            { window: "Weekly", usedPercent: 88 },
          ],
        }),
        snapshot("codex", {
          limits: [
            { window: "5h", usedPercent: 40 },
            { window: "Weekly", usedPercent: 30 },
          ],
        }),
      ],
    });

    expect(entries.map((entry) => entry.provider)).toEqual(["codex", "claudeAgent"]);
    expect(entries.map((entry) => entry.rows.map((row) => row.id))).toEqual([
      ["codex-5h", "codex-Weekly"],
      ["claudeAgent-5h", "claudeAgent-Weekly"],
    ]);
    const lowest = selectLowestUsageRow(entries);
    expect(lowest?.entry.name).toBe("Claude");
    expect(lowest?.entry.planName).toBe("Max");
    expect(lowest?.row.label).toBe("Weekly");
    expect(lowest?.row.remainingPercent).toBe(12);
    expect(lowest?.row.remainingTone).toBe("warning");
  });

  it("uses whichever of the snapshot or the live turn limits is newer, per window", () => {
    const snapshots = [
      snapshot("codex", {
        limits: [
          { window: "5h", usedPercent: 40 },
          { window: "Weekly", usedPercent: 30 },
        ],
      }),
      snapshot("claudeAgent", { limits: [{ window: "5h", usedPercent: 20 }] }),
    ];
    const entries = deriveUsageRingEntries({
      cloud: null,
      providerStatuses: [],
      snapshots,
      liveRateLimits: [
        // Newer than the snapshot: its 5h window wins, Weekly stays from the snapshot.
        {
          provider: "codex",
          updatedAt: "2099-04-08T18:05:00.000Z",
          limits: [{ window: "5h", usedPercent: 95 }],
        },
        // Older than the snapshot: the snapshot keeps its value.
        {
          provider: "claudeAgent",
          updatedAt: "2099-04-08T17:00:00.000Z",
          limits: [{ window: "5h", usedPercent: 99 }],
        },
      ],
    });

    expect(entries.map((entry) => entry.rows.map((row) => [row.id, row.remainingPercent]))).toEqual(
      [
        [
          ["codex-5h", 5],
          ["codex-Weekly", 70],
        ],
        [["claudeAgent-5h", 80]],
      ],
    );
  });

  it("ignores live limits for a provider whose snapshot is not ok", () => {
    const entries = deriveUsageRingEntries({
      cloud: null,
      providerStatuses: [],
      snapshots: [snapshot("codex", { status: "needs-auth" })],
      liveRateLimits: [
        { provider: "codex", updatedAt: AT, limits: [{ window: "5h", usedPercent: 50 }] },
      ],
    });
    expect(entries[0]?.rows).toEqual([]);
  });

  it("folds DJL Cloud windows and credits in and lets them win the ring", () => {
    const entries = deriveUsageRingEntries({
      cloud: cloud({ fiveHour: ["1000000", "50000"], week: ["2000000", "1500000"] }, {
        credits: {
          orgId: "o1",
          balances: { trial: "0", plan: "2000000000", topup: "0" },
          total: "2000000000",
          display: { total: "2000.00", trial: "0.00", plan: "2000.00", topup: "0.00" },
        },
      } as Partial<CloudAccountStatus>),
      providerStatuses: [],
      snapshots: [snapshot("codex", { limits: [{ window: "Weekly", usedPercent: 50 }] })],
    });

    expect(entries.map((entry) => entry.provider)).toEqual(["djlCloud", "codex"]);
    const [djlCloud] = entries;
    expect(djlCloud?.planName).toBe("starter");
    expect(djlCloud?.credits).toBe("2000.00");
    expect(djlCloud?.rows.map((row) => [row.label, row.remainingPercent])).toEqual([
      ["5h", 5],
      ["Weekly", 75],
    ]);
    expect(djlCloud?.rows.every((row) => row.pace === null && row.markerPercent === null)).toBe(
      true,
    );
    const lowest = selectLowestUsageRow(entries);
    expect(lowest?.entry.provider).toBe("djlCloud");
    expect(lowest?.row.remainingTone).toBe("danger");
  });

  it("omits DJL Cloud when signed out or the session expired", () => {
    const signedOut = { signedIn: false, apiBaseUrl: "https://api.test", checkedAt: AT };
    const expired = cloud(
      { fiveHour: ["100", "1"], week: ["100", "1"] },
      { problem: "session_expired" },
    );
    for (const status of [signedOut, expired, null, undefined]) {
      expect(
        deriveUsageRingEntries({ cloud: status, providerStatuses: [], snapshots: [] }),
      ).toEqual([]);
    }
  });

  it("gives a window with a zero limit no row instead of a made-up percentage", () => {
    const entries = deriveUsageRingEntries({
      cloud: cloud({ fiveHour: ["0", "0"], week: ["0", "0"] }),
      providerStatuses: [],
      snapshots: [],
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]?.status).toBe("ok");
    expect(entries[0]?.rows).toEqual([]);
    expect(selectLowestUsageRow(entries)).toBeNull();
  });

  it("reports a fully used limit as zero left", () => {
    const entries = deriveUsageRingEntries({
      cloud: cloud({ fiveHour: ["1000", "0"], week: ["1000", "900"] }),
      providerStatuses: [],
      snapshots: [],
    });

    expect(selectLowestUsageRow(entries)?.row.remainingPercent).toBe(0);
  });

  it("keeps errored and signed-out providers listed but out of the ring", () => {
    const limits = [{ window: "Weekly", usedPercent: 99 }];
    const entries = deriveUsageRingEntries({
      cloud: cloud({ fiveHour: ["100", "1"], week: ["100", "1"] }, { problem: "unreachable" }),
      providerStatuses: [],
      snapshots: [
        snapshot("codex", { status: "error", limits, planName: "Pro" }),
        snapshot("claudeAgent", { status: "needs-auth", limits }),
        snapshot("cursor", { status: "unsupported", limits }),
        snapshot("gemini", { limits: [{ window: "Current", usedPercent: 20 }] }),
      ],
    });

    expect(entries.map((entry) => [entry.provider, entry.status, entry.rows.length])).toEqual([
      ["djlCloud", "error", 0],
      ["codex", "error", 0],
      ["claudeAgent", "needs-auth", 0],
      ["cursor", "unsupported", 0],
      ["gemini", "ok", 1],
    ]);
    expect(entries[1]?.planName).toBeNull();
    const lowest = selectLowestUsageRow(entries);
    expect(lowest?.entry.provider).toBe("gemini");
    expect(lowest?.row.remainingPercent).toBe(80);
  });

  it("lists signed-in agents without limit data and never gives them a number", () => {
    const entries = deriveUsageRingEntries({
      cloud: null,
      snapshots: [snapshot("codex", { limits: [{ window: "Weekly" }] })],
      providerStatuses: [
        providerStatus("codex"),
        providerStatus("opencode"),
        providerStatus("pi"),
        providerStatus("kimi", { authStatus: "unauthenticated" }),
        providerStatus("qwen", { authStatus: "unknown" }),
        providerStatus("grok", { available: false }),
        providerStatus("djlCloud"),
        providerStatus("group"),
      ],
    });

    expect(entries.map((entry) => entry.provider)).toEqual(["codex", "opencode", "pi"]);
    expect(entries.every((entry) => entry.status === "ok" && entry.rows.length === 0)).toBe(true);
    expect(selectLowestUsageRow(entries)).toBeNull();
  });

  it("trusts the CLI's own sign-in over a usage fetch that could not read its token", () => {
    const entries = deriveUsageRingEntries({
      cloud: null,
      snapshots: [
        snapshot("claudeAgent", { status: "needs-auth" }),
        snapshot("cursor", { status: "needs-auth" }),
      ],
      providerStatuses: [
        providerStatus("claudeAgent"),
        providerStatus("cursor", { authStatus: "unauthenticated" }),
      ],
    });

    expect(entries.map((entry) => [entry.provider, entry.status, entry.cliSignedIn])).toEqual([
      ["claudeAgent", "needs-auth", true],
      ["cursor", "needs-auth", false],
    ]);
  });

  it("does not call an agent signed out before its CLI has been checked", () => {
    const snapshots = [
      snapshot("claudeAgent", { status: "needs-auth" }),
      snapshot("cursor", { status: "needs-auth" }),
    ];
    // Provider statuses still loading, then loaded without a Cursor check yet.
    const loading = deriveUsageRingEntries({ cloud: null, snapshots, providerStatuses: undefined });
    const partial = deriveUsageRingEntries({
      cloud: null,
      snapshots,
      providerStatuses: [providerStatus("claudeAgent", { authStatus: "unauthenticated" })],
    });

    expect(loading.map((entry) => entry.cliSignedIn)).toEqual([null, null]);
    expect(partial.map((entry) => entry.cliSignedIn)).toEqual([false, null]);
  });

  it("does not call an agent signed out when its CLI check could not tell", () => {
    const snapshots = [
      snapshot("claudeAgent", { status: "needs-auth" }),
      snapshot("cursor", { status: "needs-auth" }),
    ];
    const entries = deriveUsageRingEntries({
      cloud: null,
      snapshots,
      providerStatuses: [
        // Installed, but its check timed out.
        providerStatus("claudeAgent", { status: "warning", authStatus: "unknown" }),
        // Not installed (or turned off): it really is not signed in.
        providerStatus("cursor", { status: "warning", available: false, authStatus: "unknown" }),
      ],
    });

    expect(entries.map((entry) => entry.cliSignedIn)).toEqual([null, false]);
  });

  it("has nothing to show before any data arrives", () => {
    const entries = deriveUsageRingEntries({
      cloud: undefined,
      providerStatuses: [],
      snapshots: [],
    });

    expect(entries).toEqual([]);
    expect(selectLowestUsageRow(entries)).toBeNull();
  });
});

const session = (provider: string, orchestrationStatus: string) =>
  ({ provider, orchestrationStatus }) as never;

describe("runningTurnsKey", () => {
  it("lists only the chats with a turn in progress, in a stable order", () => {
    expect(
      runningTurnsKey({
        b: session("claudeAgent", "running"),
        a: session("codex", "running"),
        c: session("cursor", "ready"),
        d: null,
      }),
    ).toBe("a:codex|b:claudeAgent");
    expect(runningTurnsKey({ c: session("cursor", "idle") })).toBe("");
    expect(runningTurnsKey(undefined)).toBe("");
  });

  it("names each agent whose turn just ended, once", () => {
    expect(finishedTurnProviders("a:codex|b:claudeAgent|c:codex", "b:claudeAgent")).toEqual([
      "codex",
    ]);
    expect(finishedTurnProviders("a:codex", "a:codex|b:gemini")).toEqual([]);
    expect(finishedTurnProviders("", "")).toEqual([]);
  });
});

describe("AI accounts in the usage ring", () => {
  const limit = (usedPercent: number) => ({
    limits: [{ window: "5h", usedPercent, resetsAt: "2099-04-08T20:00:00.000Z" }],
  });
  const aiAccounts = (active: "default" | "claude-work") => ({
    accounts: [{ id: "claude-work", provider: "claudeAgent" as const, name: "Work" }],
    active: { claudeAgent: active },
    usage: [
      {
        accountId: "claude-work",
        provider: "claudeAgent" as const,
        snapshot: snapshot("claudeAgent", limit(95)),
      },
    ],
    mainLabel: "Main account",
  });

  it("lists every account of a provider by name and marks the one in use", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: aiAccounts("claude-work"),
    });
    expect(entries.map((entry) => [entry.key, entry.name, entry.inUse])).toEqual([
      ["claudeAgent", "Claude · Main account", false],
      ["claudeAgent:claude-work", "Claude · Work", true],
    ]);
  });

  it("gives each provider one ring, from the account in use, and groups its accounts", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("codex", limit(10)), snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: aiAccounts("claude-work"),
    });
    expect(
      selectUsageRings(entries).map((ring) => [ring.provider, ring.entry.key, ring.row.leftText]),
    ).toEqual([
      ["codex", "codex", "90% left"],
      ["claudeAgent", "claudeAgent:claude-work", "5% left"],
    ]);
    expect(selectUsageRings(entries, 1).map((ring) => ring.provider)).toEqual(["codex"]);
    expect(
      groupUsageRingEntries(entries).map((group) => [
        group.provider,
        group.entries.map((entry) => entry.accountName),
      ]),
    ).toEqual([
      ["codex", [null]],
      ["claudeAgent", ["Main account", "Work"]],
    ]);
  });

  it("drives the ring only from accounts in use, not a spare running low", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: aiAccounts("default"),
    });
    // Work has 5% left, but new chats use the main account with 80% left.
    expect(selectLowestUsageRow(entries)?.entry.key).toBe("claudeAgent");
    expect(selectLowestUsageRow(entries)?.row.remainingPercent).toBe(80);
  });

  it("gives each account only the live limits its own chats reported", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      // Main is in use, but the newest reading came from a chat running on Work.
      aiAccounts: aiAccounts("default"),
      liveRateLimits: [
        {
          provider: "claudeAgent",
          accountId: "claude-work",
          updatedAt: "2099-04-08T18:05:00.000Z",
          limits: [{ window: "5h", usedPercent: 60 }],
        },
      ],
    });
    expect(entries.map((entry) => [entry.key, entry.rows[0]?.remainingPercent])).toEqual([
      ["claudeAgent", 80],
      ["claudeAgent:claude-work", 40],
    ]);
  });

  it("gives a live reading that names no account to the account in use", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: aiAccounts("claude-work"),
      liveRateLimits: [
        {
          provider: "claudeAgent",
          updatedAt: "2099-04-08T18:05:00.000Z",
          limits: [{ window: "5h", usedPercent: 60 }],
        },
      ],
    });
    expect(entries.map((entry) => [entry.key, entry.rows[0]?.remainingPercent])).toEqual([
      ["claudeAgent", 80],
      ["claudeAgent:claude-work", 40],
    ]);
  });

  it("applies every live reading to the provider when accounts are not given", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      liveRateLimits: [
        {
          provider: "claudeAgent",
          accountId: "claude-work",
          updatedAt: "2099-04-08T18:05:00.000Z",
          limits: [{ window: "5h", usedPercent: 60 }],
        },
      ],
    });
    expect(entries[0]?.rows[0]?.remainingPercent).toBe(40);
  });

  it("names the account an extra account is really signed in as", () => {
    const accounts = aiAccounts("claude-work");
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: {
        ...accounts,
        usage: [{ ...accounts.usage[0]!, sameLoginAs: "default" }],
      },
    });
    expect(entries.map((entry) => [entry.key, entry.sameLoginAs])).toEqual([
      ["claudeAgent", null],
      ["claudeAgent:claude-work", "Main account"],
    ]);
  });

  it("keeps an idle account that is still signed in from reading as signed out", () => {
    const accounts = aiAccounts("default");
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
      aiAccounts: {
        ...accounts,
        usage: [
          {
            accountId: "claude-work",
            provider: "claudeAgent",
            snapshot: snapshot("claudeAgent", { status: "needs-auth" }),
            signedIn: true,
          },
        ],
      },
    });
    const work = entries.find((entry) => entry.key === "claudeAgent:claude-work");
    expect([work?.status, work?.cliSignedIn]).toEqual(["needs-auth", true]);
  });

  it("keeps the plain provider name when there are no extra accounts", () => {
    const entries = deriveUsageRingEntries({
      snapshots: [snapshot("claudeAgent", limit(20))],
      providerStatuses: [providerStatus("claudeAgent")],
      cloud: null,
    });
    expect(entries.map((entry) => [entry.name, entry.inUse])).toEqual([["Claude", null]]);
  });
});
