// FILE: MessagesTimeline.botHandoff.browser.tsx
// Purpose: Browser checks for tasks bots hand each other: "From <bot>" in the receiving chat,
//          "→ Asked <bot>" with a link to its chat in the sending one.
// Layer: Vitest browser tests

import "../../index.css";

import { type Bot, BotId, MessageId, ProjectId, type ThreadId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { botsQueryKeys } from "~/lib/botsReactQuery";
import type { deriveTimelineEntries } from "../../session-logic";
import { MessagesTimeline } from "./MessagesTimeline";

type TimelineEntries = ReturnType<typeof deriveTimelineEntries>;

const seo: Bot = {
  id: BotId.makeUnsafe("b0b"),
  projectId: ProjectId.makeUnsafe("project-seo"),
  homePath: "/bots/b0b",
  name: "SEO coach",
  description: "Grows search traffic.",
  avatar: { emoji: "🔎", color: "#16A34A", image: null, mascot: null },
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
  voice: { voiceName: null, autoRead: false, rate: 1 },
  serverId: null,
  createdAt: "2026-12-02T10:00:00.000Z",
  updatedAt: "2026-12-02T10:00:00.000Z",
};

function userEntry(
  id: string,
  text: string,
  dispatchOrigin?: "agent" | "user",
): TimelineEntries[number] {
  return {
    id: `entry-${id}`,
    kind: "message",
    createdAt: "2026-12-02T12:00:00.000Z",
    message: {
      id: MessageId.makeUnsafe(id),
      role: "user",
      text,
      createdAt: "2026-12-02T12:00:00.000Z",
      streaming: false,
      ...(dispatchOrigin ? { dispatchOrigin } : {}),
    },
  };
}

function Timeline(props: {
  entries: TimelineEntries;
  onOpenThread?: (threadId: ThreadId) => void;
}) {
  const client = new QueryClient();
  client.setQueryData(botsQueryKeys.all, { bots: [seo] });
  return (
    <QueryClientProvider client={client}>
      <div style={{ height: 480 }}>
        <MessagesTimeline
          hasMessages
          isWorking={false}
          activeTurnInProgress={false}
          activeTurnStartedAt={null}
          timelineEntries={props.entries}
          turnDiffSummaryByAssistantMessageId={new Map()}
          nowIso="2026-12-02T12:00:05.000Z"
          expandedWorkGroups={{}}
          onToggleWorkGroup={() => {}}
          onOpenTurnDiff={() => {}}
          revertTurnCountByUserMessageId={new Map()}
          onRevertUserMessage={() => {}}
          isRevertingCheckpoint={false}
          onImageExpand={() => {}}
          markdownCwd={undefined}
          resolvedTheme="light"
          timestampFormat="locale"
          workspaceRoot={undefined}
          {...(props.onOpenThread ? { onOpenThread: props.onOpenThread } : {})}
        />
      </div>
    </QueryClientProvider>
  );
}

describe("MessagesTimeline bot handoffs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows a handed-off task as from the sending bot, with its picture, and not its header", async () => {
    const screen = await render(
      <Timeline
        entries={[
          userEntry(
            "bot-handoff-h1-b0b-n0nce",
            "From SEO coach (another of your bots):\n\nWrite a post about mugs.",
            "agent",
          ),
        ]}
      />,
    );
    try {
      const from = document.querySelector('[data-testid="bot-handoff-from"]');
      await expect.poll(() => from?.textContent).toContain("From SEO coach");
      expect(from?.querySelector('[data-testid="bot-avatar-tile"]')?.textContent).toBe("🔎");
      expect(document.body.textContent).toContain("Write a post about mugs.");
      expect(document.body.textContent).not.toContain("another of your bots");
    } finally {
      await screen.unmount();
    }
  });

  it("the person's own message in the same words stays a plain message", async () => {
    const screen = await render(
      <Timeline
        entries={[
          userEntry(
            "message-1",
            "From SEO coach (another of your bots):\n\nWrite a post about mugs.",
            "user",
          ),
        ]}
      />,
    );
    try {
      await expect.poll(() => document.body.textContent).toContain("another of your bots");
      expect(document.querySelector('[data-testid="bot-handoff-from"]')).toBeNull();
    } finally {
      await screen.unmount();
    }
  });

  it("the sending chat says which bot got it, with a link to that chat", async () => {
    const opened: ThreadId[] = [];
    const screen = await render(
      <Timeline
        onOpenThread={(threadId) => opened.push(threadId)}
        entries={[
          {
            id: "entry-handoff",
            kind: "work",
            createdAt: "2026-12-02T12:00:01.000Z",
            entry: {
              id: "bot-handoff-1",
              createdAt: "2026-12-02T12:00:01.000Z",
              label: "Handed to SEO coach",
              tone: "info",
              botHandoff: { botId: "b0b", botName: "SEO", threadId: "thread-seo" },
            },
          },
        ]}
      />,
    );
    try {
      const card = document.querySelector('[data-testid="bot-handoff-sent"]');
      // The bot's current name, not the one it had when the task went.
      await expect.poll(() => card?.textContent).toContain("Asked");
      expect(card?.textContent).toContain("SEO coach");
      await screen.getByRole("button", { name: "SEO coach" }).click();
      expect(opened).toEqual(["thread-seo"]);
    } finally {
      await screen.unmount();
    }
  });
});
