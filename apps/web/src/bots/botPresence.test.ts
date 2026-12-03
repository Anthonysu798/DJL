import { MessageId, ProjectId, ThreadId, TurnId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import type { SidebarThreadSummary, ThreadSession } from "../types";
import {
  type BotPresence,
  botPresenceLabelKey,
  botStatusDotColor,
  describeBotStatus,
  deriveBotPresence,
} from "./botPresence";

const TURN = TurnId.makeUnsafe("turn-1");

const session = (overrides: Partial<ThreadSession> = {}): ThreadSession => ({
  provider: "codex",
  status: "running",
  activeTurnId: TURN,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:05.000Z",
  orchestrationStatus: "running",
  ...overrides,
});

const runningTurn: SidebarThreadSummary["latestTurn"] = {
  turnId: TURN,
  state: "running",
  requestedAt: "2026-12-01T10:00:00.000Z",
  startedAt: "2026-12-01T10:00:01.000Z",
  completedAt: null,
  assistantMessageId: null,
};

const completedTurn: SidebarThreadSummary["latestTurn"] = {
  ...runningTurn,
  state: "completed",
  completedAt: "2026-12-01T10:01:00.000Z",
  assistantMessageId: MessageId.makeUnsafe("message-1"),
};

const summary = (overrides: Partial<SidebarThreadSummary> = {}): SidebarThreadSummary => ({
  id: ThreadId.makeUnsafe("thread-1"),
  projectId: ProjectId.makeUnsafe("bot-project"),
  title: "Chat",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  session: null,
  createdAt: "2026-12-01T09:00:00.000Z",
  latestTurn: null,
  latestUserMessageAt: null,
  hasPendingApprovals: false,
  hasPendingUserInput: false,
  hasActionableProposedPlan: false,
  hasLiveTailWork: false,
  ...overrides,
});

describe("deriveBotPresence", () => {
  it("null thread is idle", () => {
    expect(deriveBotPresence(null)).toBe("idle");
  });

  it("waiting: a pending approval", () => {
    expect(
      deriveBotPresence(
        summary({ session: session(), latestTurn: runningTurn, hasPendingApprovals: true }),
      ),
    ).toBe("waiting");
  });

  it("waiting: a pending question, even before any session exists", () => {
    expect(deriveBotPresence(summary({ hasPendingUserInput: true }))).toBe("waiting");
  });

  it("a pending request on a dead session is not waiting", () => {
    expect(
      deriveBotPresence(
        summary({ session: session({ status: "closed" }), hasPendingApprovals: true }),
      ),
    ).toBe("idle");
  });

  it("blocked: the latest turn failed", () => {
    expect(
      deriveBotPresence(
        summary({
          session: session({ status: "error", orchestrationStatus: "error" }),
          latestTurn: { ...runningTurn, state: "error", completedAt: "2026-12-01T10:00:30.000Z" },
        }),
      ),
    ).toBe("blocked");
  });

  it("working: the running turn is streaming its answer", () => {
    expect(
      deriveBotPresence(
        summary({
          session: session(),
          latestTurn: { ...runningTurn, assistantMessageId: MessageId.makeUnsafe("message-1") },
        }),
      ),
    ).toBe("working");
  });

  it("working: the running turn is calling tools", () => {
    expect(
      deriveBotPresence(
        summary({ session: session(), latestTurn: runningTurn, hasLatestTurnToolActivity: true }),
      ),
    ).toBe("working");
  });

  it("working: live tail work keeps it working", () => {
    expect(
      deriveBotPresence(
        summary({ session: session(), latestTurn: runningTurn, hasLiveTailWork: true }),
      ),
    ).toBe("working");
  });

  it("thinking: the session is connecting", () => {
    expect(
      deriveBotPresence(
        summary({
          session: session({
            status: "connecting",
            orchestrationStatus: "starting",
            activeTurnId: undefined,
          }),
        }),
      ),
    ).toBe("thinking");
  });

  it("thinking: running with no output yet", () => {
    expect(deriveBotPresence(summary({ session: session(), latestTurn: runningTurn }))).toBe(
      "thinking",
    );
  });

  it("done: a completed turn newer than the last visit", () => {
    expect(
      deriveBotPresence(
        summary({
          session: session({ status: "ready", orchestrationStatus: "ready" }),
          latestTurn: completedTurn,
          lastVisitedAt: "2026-12-01T10:00:30.000Z",
        }),
      ),
    ).toBe("done");
  });

  it("done: a completed turn never visited", () => {
    expect(deriveBotPresence(summary({ latestTurn: completedTurn }))).toBe("done");
  });

  it("idle: a completed turn already seen", () => {
    expect(
      deriveBotPresence(
        summary({
          session: session({ status: "ready", orchestrationStatus: "ready" }),
          latestTurn: completedTurn,
          lastVisitedAt: "2026-12-01T10:02:00.000Z",
        }),
      ),
    ).toBe("idle");
  });

  it("idle: an interrupted turn is not done", () => {
    expect(
      deriveBotPresence(summary({ latestTurn: { ...completedTurn, state: "interrupted" } })),
    ).toBe("idle");
  });

  it("waiting outranks blocked, and blocked outranks working", () => {
    const failed = { ...runningTurn, state: "error" as const };
    expect(deriveBotPresence(summary({ latestTurn: failed, hasPendingUserInput: true }))).toBe(
      "waiting",
    );
    expect(
      deriveBotPresence(summary({ session: session(), latestTurn: failed, hasLiveTailWork: true })),
    ).toBe("blocked");
  });
});

describe("botPresenceLabelKey", () => {
  it("names a key under bots.presence for every state", () => {
    const states: BotPresence[] = ["idle", "thinking", "working", "waiting", "blocked", "done"];
    expect(states.map(botPresenceLabelKey)).toEqual(states.map((s) => `bots.presence.${s}`));
  });
});

describe("describeBotStatus", () => {
  it("no chat: idle, not live, no chats yet", () => {
    expect(describeBotStatus(null)).toEqual({
      presence: "idle",
      live: false,
      attention: false,
      statusKey: "bots.roster.noChats",
    });
  });

  it("an idle chat reads as its presence", () => {
    expect(describeBotStatus(summary())).toMatchObject({
      presence: "idle",
      live: false,
      statusKey: "bots.presence.idle",
    });
  });

  it("a pending approval is live, needs attention, and says waiting for approval", () => {
    expect(describeBotStatus(summary({ session: session(), hasPendingApprovals: true }))).toEqual({
      presence: "waiting",
      live: true,
      attention: true,
      statusKey: "bots.roster.waitingApproval",
    });
  });

  it("working is live", () => {
    expect(
      describeBotStatus(
        summary({ session: session(), latestTurn: runningTurn, hasLiveTailWork: true }),
      ),
    ).toMatchObject({ presence: "working", live: true, statusKey: "bots.presence.working" });
  });
});

describe("botStatusDotColor", () => {
  const color = "#2563EB";
  it("blocked is red, waiting is amber, anything else live is the bot color", () => {
    expect(botStatusDotColor("blocked", color)).toBe("var(--destructive)");
    expect(botStatusDotColor("waiting", color)).toBe("var(--warning)");
    expect(botStatusDotColor("working", color)).toBe(color);
  });
});
