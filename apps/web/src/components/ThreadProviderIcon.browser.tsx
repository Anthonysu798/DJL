import "../index.css";

import { PROVIDER_DISPLAY_NAMES, ThreadId } from "@djl/contracts";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { useComposerDraftStore } from "../composerDraftStore";
import { ThreadProviderIcon } from "./ThreadProviderIcon";

describe("thread provider identity", () => {
  it.each(["codex", "claudeAgent", "opencode", "cursor"] as const)(
    "labels saved %s threads",
    async (provider) => {
      const screen = await render(
        <ThreadProviderIcon threadId={ThreadId.makeUnsafe("saved")} provider={provider} />,
      );
      await expect
        .element(
          page.getByRole("img", {
            name:
              provider === "opencode"
                ? "OpenCode"
                : provider === "claudeAgent"
                  ? "Claude Code"
                  : PROVIDER_DISPLAY_NAMES[provider],
            exact: true,
          }),
        )
        .toBeInTheDocument();
      await screen.unmount();
    },
  );
  it("updates drafts immediately", async () => {
    const id = ThreadId.makeUnsafe("provider-draft");
    const store = useComposerDraftStore.getState();
    store.setModelSelection(id, { provider: "claudeAgent", model: "claude-fable-5-1" });
    const screen = await render(<ThreadProviderIcon threadId={id} provider="codex" isDraft />);
    await expect
      .element(page.getByRole("img", { name: "Claude Code", exact: true }))
      .toBeInTheDocument();
    store.setModelSelection(id, { provider: "cursor", model: "auto" });
    await expect
      .element(page.getByRole("img", { name: "Cursor", exact: true }))
      .toBeInTheDocument();
    await screen.unmount();
    store.clearDraftThread(id);
  });

  it("stacks the current provider in front of the one the chat switched from", async () => {
    const screen = await render(
      <ThreadProviderIcon
        threadId={ThreadId.makeUnsafe("switched")}
        provider="claudeAgent"
        previousProvider="codex"
      />,
    );
    const icon = page.getByRole("img", { name: "Claude Code", exact: true });
    await expect.element(icon).toBeInTheDocument();
    await expect.element(icon).toHaveAttribute("title", "Codex → Claude Code");
    const circles = [
      ...icon.element().querySelectorAll<HTMLElement>("[data-slot=stacked-provider-icon] > span"),
    ];
    expect(circles.map((circle) => circle.dataset.provider)).toEqual(["codex", "claudeAgent"]);
    const [back, front] = circles.map((circle) => circle.getBoundingClientRect());
    // Two overlapping 12px circles, the current one in front.
    expect(front!.width).toBe(12);
    expect(back!.left).toBeGreaterThan(front!.left);
    expect(back!.left).toBeLessThan(front!.right);
    expect(Number(getComputedStyle(circles[1]!).zIndex)).toBeGreaterThan(0);
    await screen.unmount();
  });

  it("shows one logo when the chat has not switched", async () => {
    const screen = await render(
      <ThreadProviderIcon
        threadId={ThreadId.makeUnsafe("single")}
        provider="codex"
        previousProvider={null}
      />,
    );
    const icon = page.getByRole("img", { name: "Codex", exact: true });
    await expect.element(icon).toBeInTheDocument();
    expect(icon.element().querySelector("[data-slot=stacked-provider-icon]")).toBeNull();
    await screen.unmount();
  });
});
