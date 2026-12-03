import { ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { useBotCallStore } from "~/bots/botCallStore";

import { ChatHeaderBotActions, ChatHeaderBotPersona } from "./ChatHeaderBotPersona";
import "../../index.css";

const avatar = { emoji: "🔭", color: "#2563EB", image: null } as const;
const THREAD = ThreadId.makeUnsafe("thread-1");

afterEach(() => {
  cleanup();
  useBotCallStore.getState().close();
});

describe("ChatHeaderBotPersona", () => {
  it("header shows presence and label, and the name opens the details pane", async () => {
    const onOpenDetails = vi.fn();
    await render(
      <ChatHeaderBotPersona
        name="Scout"
        avatar={avatar}
        description="Finds and checks facts"
        presence="working"
        onOpenDetails={onOpenDetails}
      />,
    );
    await expect
      .element(page.getByRole("img", { name: "Working…" }))
      .toHaveAttribute("data-presence", "working");
    await expect.element(page.getByText("Finds and checks facts", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Scout" }).click();
    expect(onOpenDetails).toHaveBeenCalled();
  });
});

describe("ChatHeaderBotActions", () => {
  it("New chat and the AI pill call back; the pill names the model", async () => {
    const onNewChat = vi.fn();
    const onOpenAi = vi.fn();
    await render(
      <ChatHeaderBotActions
        threadId={THREAD}
        modelLabel="GPT-5.5"
        canCall={false}
        onNewChat={onNewChat}
        onOpenAi={onOpenAi}
        detailsOpen={false}
        canOpenDetails
        onToggleDetails={() => {}}
      />,
    );
    await page.getByRole("button", { name: "New chat" }).click();
    expect(onNewChat).toHaveBeenCalled();
    const pill = page.getByRole("button", { name: /GPT-5\.5/ });
    await expect.element(pill).toHaveTextContent("AIGPT-5.5");
    await pill.click();
    expect(onOpenAi).toHaveBeenCalled();
    expect(page.getByRole("button", { name: "Call" }).elements()).toHaveLength(0);
  });

  it("Call shows when voice is available and opens a call for this chat", async () => {
    await render(
      <ChatHeaderBotActions
        threadId={THREAD}
        modelLabel="GPT-5.5"
        canCall
        onNewChat={() => {}}
        onOpenAi={() => {}}
        detailsOpen={false}
        canOpenDetails
        onToggleDetails={() => {}}
      />,
    );
    await page.getByRole("button", { name: "Call" }).click();
    expect(useBotCallStore.getState().openThreadId).toBe(THREAD);
  });

  it("the Details toggle shows whether the pane is open and toggles it", async () => {
    const onToggleDetails = vi.fn();
    await render(
      <ChatHeaderBotActions
        threadId={THREAD}
        modelLabel="GPT-5.5"
        canCall={false}
        onNewChat={() => {}}
        onOpenAi={() => {}}
        detailsOpen
        canOpenDetails
        onToggleDetails={onToggleDetails}
      />,
    );
    const details = page.getByRole("button", { name: "Details" });
    await expect.element(details).toHaveAttribute("aria-pressed", "true");
    await details.click();
    expect(onToggleDetails).toHaveBeenCalled();
  });

  it("without a dock on screen there is no Details toggle", async () => {
    await render(
      <ChatHeaderBotActions
        threadId={THREAD}
        modelLabel="GPT-5.5"
        canCall={false}
        onNewChat={() => {}}
        onOpenAi={() => {}}
        detailsOpen={false}
        canOpenDetails={false}
        onToggleDetails={() => {}}
      />,
    );
    await expect.element(page.getByRole("button", { name: /GPT-5\.5/ })).toBeVisible();
    expect(page.getByRole("button", { name: "Details" }).elements()).toHaveLength(0);
  });
});
