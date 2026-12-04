import "../../index.css";
import { MessageId } from "@djl/contracts";
import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { MessagesTimeline } from "./MessagesTimeline";

it("keeps the same message elements when scrolling back through the recent transcript", async () => {
  const at = "2026-12-01T00:00:00Z";
  const messages = Array.from({ length: 64 }, (_, i) => {
    const id = MessageId.makeUnsafe("reading-" + i);
    return {
      kind: "message" as const,
      id,
      createdAt: at,
      message: {
        id,
        role: "user" as const,
        text:
          "Reading " +
          i +
          (i % 8 === 1 ? " a wider line that wraps in a narrow pane".repeat(9) : ""),
        createdAt: at,
        streaming: false,
      },
    };
  });
  const screen = await render(
    <div style={{ height: 420, width: 700 }}>
      <MessagesTimeline
        hasMessages
        isWorking={false}
        activeTurnInProgress={false}
        activeTurnStartedAt={null}
        timelineEntries={messages}
        turnDiffSummaryByAssistantMessageId={new Map()}
        onOpenTurnDiff={() => {}}
        revertTurnCountByUserMessageId={new Map()}
        onRevertUserMessage={() => {}}
        isRevertingCheckpoint={false}
        onImageExpand={() => {}}
        markdownCwd={undefined}
        resolvedTheme="light"
        timestampFormat="locale"
        workspaceRoot={undefined}
      />
    </div>,
  );
  try {
    const list = screen.container.querySelector<HTMLElement>("[data-chat-scroll-container]")!;
    await vi.waitFor(() => expect(list.querySelectorAll("[data-message-id]")).toHaveLength(64));
    const original = new Map(
      [...list.querySelectorAll<HTMLElement>("[data-message-id]")].map((e) => [
        e.dataset.messageId,
        e,
      ]),
    );
    for (const fraction of [0.5, 0.2, 0.7, 1]) {
      list.scrollTop = fraction * (list.scrollHeight - list.clientHeight);
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      for (const [id, el] of original)
        expect(list.querySelector('[data-message-id="' + id + '"]')).toBe(el);
    }
    const anchor = original.get("reading-40")!;
    anchor.scrollIntoView({ block: "start" });
    await new Promise(requestAnimationFrame);
    const before = anchor.getBoundingClientRect().top - list.getBoundingClientRect().top;
    (list.closest("[data-messages-timeline-root]")!.parentElement as HTMLElement).style.width =
      "420px";
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(list.querySelector('[data-message-id="reading-40"]')).toBe(anchor);
    expect(
      Math.abs(anchor.getBoundingClientRect().top - list.getBoundingClientRect().top - before),
    ).toBeLessThanOrEqual(2);
  } finally {
    await screen.unmount();
  }
});
