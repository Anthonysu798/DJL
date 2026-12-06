import "../../index.css";

import type { ModelSlug, ProviderKind, ThreadId } from "@djl/contracts";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { ComposerModelPanel } from "./ComposerModelPanel";

vi.mock("~/env", () => ({ isElectron: true }));

const NOW = new Date().toISOString();
const ready = (provider: ProviderKind) => ({
  provider,
  status: "ready" as const,
  available: true,
  authStatus: "authenticated" as const,
  checkedAt: NOW,
});
const modelOptionsByProvider = {
  codex: [
    { slug: "gpt-a", name: "GPT A" },
    { slug: "gpt-b", name: "GPT B" },
  ],
  claudeAgent: [{ slug: "claude-opus-4-5", name: "Claude Opus 4.5" }],
} as unknown as Record<ProviderKind, ReadonlyArray<{ slug: string; name: string }>>;

// What Claude Code listed on 2026-12-05, in its own order.
const CLAUDE_CODE_MODELS = [
  ["claude-opus-5", "Opus 5"],
  ["claude-sonnet-5", "Sonnet 5"],
  ["claude-haiku-4-5-20251001", "Haiku 4.5"],
  ["claude-fable-5-1", "Fable 5.1"],
  ["claude-haiku-5-5", "Haiku 5.5"],
  ["claude-sonnet-5-5", "Sonnet 5.5"],
  ["claude-fable-5-2", "Fable 5.2"],
  ["claude-opus-5-5", "Opus 5.5"],
  ["claude-opus-4-8", "Opus 4.8"],
  ["claude-opus-4-7", "Opus 4.7"],
  ["claude-opus-4-6", "Opus 4.6"],
  ["claude-sonnet-4-6", "Sonnet 4.6"],
  ["claude-fable-5", "Fable 5"],
  ["claude-opus-4-5", "Claude Opus 4.5"],
].map(([slug, name]) => ({ slug: slug!, name: name! }));

// Re-renders the panel's parent the way a usage or status refresh does: same data, new arrays.
let refreshParent: () => void = () => undefined;

afterEach(async () => {
  await cleanup();
  localStorage.clear();
});

async function mount(
  options: {
    threadProvider?: ProviderKind;
    provider?: ProviderKind;
    providers?: ReadonlyArray<ReturnType<typeof ready> | Record<string, unknown>>;
    model?: string;
    claudeModels?: ReadonlyArray<{ slug: string; name: string }>;
    renderAccounts?: (provider: ProviderKind) => React.ReactNode;
  } = {},
) {
  const onProviderModelChange = vi.fn();
  const onClose = vi.fn();
  function Parent() {
    const [, setRefreshes] = useState(0);
    refreshParent = () => setRefreshes((count) => count + 1);
    const options_ = {
      ...modelOptionsByProvider,
      ...(options.claudeModels ? { claudeAgent: options.claudeModels.map((m) => ({ ...m })) } : {}),
    };
    return (
      <div className="dark w-[22rem] bg-background text-foreground">
        <ComposerModelPanel
          provider={options.provider ?? "codex"}
          model={
            (options.model ??
              (options.provider === "claudeAgent" ? "claude-opus-4-5" : "gpt-a")) as ModelSlug
          }
          lockedProvider={null}
          threadProvider={options.threadProvider ?? null}
          providers={(options.providers ?? [ready("codex"), ready("claudeAgent")]) as never}
          modelOptionsByProvider={
            new Proxy(options_, {
              get: (target, key) => (target as Record<string, unknown>)[key as string] ?? [],
            }) as typeof modelOptionsByProvider
          }
          onProviderModelChange={onProviderModelChange}
          onClose={onClose}
          threadId={"thread-1" as ThreadId}
          modelOptions={undefined}
          prompt=""
          onPromptChange={() => undefined}
          renderAccounts={options.renderAccounts}
        />
      </div>
    );
  }
  const root = createRootRoute({ component: Parent });
  const settings = createRoute({ getParentRoute: () => root, path: "/settings" });
  const router = createRouter({
    routeTree: root.addChildren([settings]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await render(<RouterProvider router={router} />);
  return { onProviderModelChange, onClose };
}

it("picks a model with its number shortcut and closes", async () => {
  const { onProviderModelChange, onClose } = await mount();
  await expect.element(page.getByRole("option", { name: /GPT B/ })).toBeVisible();
  await userEvent.keyboard("{Meta>}2{/Meta}");
  await expect.poll(() => onProviderModelChange.mock.calls[0]).toEqual(["codex", "gpt-b"]);
  expect(onClose).toHaveBeenCalled();
});

it("keeps starred models in Favourites and searches across providers", async () => {
  await mount();
  await page.getByRole("button", { name: "Add GPT B to favourites" }).click();
  await page.getByRole("tab", { name: "Favourites" }).click();
  await expect.element(page.getByRole("option", { name: /GPT B/ })).toBeVisible();
  expect(page.getByRole("option", { name: /GPT A/ }).elements()).toHaveLength(0);
  await page.getByRole("searchbox").fill("claude");
  await expect.element(page.getByRole("option", { name: /Opus 4\.5/ })).toBeVisible();
});

it("lists Claude models newest first, named the way Claude Code names them", async () => {
  await mount({
    provider: "claudeAgent",
    model: "claude-opus-5-5",
    claudeModels: CLAUDE_CODE_MODELS,
  });
  const names = page
    .getByRole("option")
    .elements()
    .map((option) => option.querySelector("span")?.textContent);
  expect(names).toEqual([
    "Fable 5.2",
    "Opus 5.5",
    "Sonnet 5.5",
    "Haiku 5.5",
    "Fable 5.1",
    "Opus 5",
    "Sonnet 5",
    "Haiku 4.5",
    "Fable 5",
    "Opus 4.8",
    "Sonnet 4.6",
    "Opus 4.7",
    "Opus 4.6",
    "Opus 4.5",
  ]);
});

it("finds Claude's own models by their full name", async () => {
  await mount({
    provider: "claudeAgent",
    model: "claude-opus-5-5",
    claudeModels: CLAUDE_CODE_MODELS,
  });
  await page.getByRole("searchbox").fill("claude opus 4.5");
  await expect.element(page.getByRole("option", { name: /^Opus 4\.5/ })).toBeVisible();
});

it("keeps the Claude accounts while searching, and one click picks the match and closes", async () => {
  const { onProviderModelChange, onClose } = await mount({
    provider: "claudeAgent",
    model: "claude-opus-5-5",
    claudeModels: CLAUDE_CODE_MODELS,
    renderAccounts: (provider) =>
      provider === "claudeAgent" ? <div data-testid="claude-accounts">Main account</div> : null,
  });
  await expect.element(page.getByTestId("claude-accounts")).toBeVisible();
  await page.getByRole("searchbox").fill("opus 4.8");
  await expect.element(page.getByTestId("claude-accounts")).toBeVisible();
  await page.getByRole("option", { name: /Opus 4\.8/ }).click();
  await expect
    .poll(() => onProviderModelChange.mock.calls[0])
    .toEqual(["claudeAgent", "claude-opus-4-8"]);
  expect(onClose).toHaveBeenCalled();
});

it("leaves the list where you scrolled it when the app refreshes the panel's data", async () => {
  // The chosen model sits near the top, so scrolling down takes it out of view.
  await mount({
    provider: "claudeAgent",
    model: "claude-opus-5",
    claudeModels: CLAUDE_CODE_MODELS,
  });
  const list = page.getByRole("listbox").element() as HTMLElement;
  await expect.poll(() => list.scrollHeight > list.clientHeight).toBe(true);
  list.scrollTop = list.scrollHeight;
  await expect.poll(() => list.scrollTop).toBeGreaterThan(0);
  const scrolled = list.scrollTop;
  // The pointer rests on a row near the bottom, as it does while scrolling with a trackpad.
  await userEvent.hover(page.getByRole("option", { name: /Opus 4\.6/ }));
  refreshParent();
  refreshParent();
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
  expect(list.scrollTop).toBe(scrolled);
});

it("offers local AI setup on the Local tab, not on OpenCode", async () => {
  await mount({
    providers: [
      ready("codex"),
      ready("opencode"),
      {
        provider: "localChat",
        status: "warning",
        available: false,
        authStatus: "unknown",
        checkedAt: NOW,
      },
    ],
  });
  await page.getByRole("tab", { name: "OpenCode" }).click();
  await expect
    .element(page.getByRole("button", { name: "Set up local AI…" }))
    .not.toBeInTheDocument();
  await page.getByRole("tab", { name: "Local" }).click();
  await expect.element(page.getByRole("button", { name: "Set up local AI…" })).toBeVisible();
});

it("offers every provider in a started chat and marks the one it runs on", async () => {
  const { onProviderModelChange } = await mount({ threadProvider: "codex" });
  const current = page.getByRole("tab", { name: "Codex (this chat)" });
  await expect.element(current).toBeVisible();
  expect(current.element().dataset.currentProvider).toBe("true");
  await expect.element(page.getByRole("button", { name: "Add an AI provider" })).toBeVisible();
  // Another provider's models stay pickable: picking one stages the switch.
  await page.getByRole("tab", { name: "Claude Code" }).click();
  await page.getByRole("option", { name: /Opus 4\.5/ }).click();
  await expect
    .poll(() => onProviderModelChange.mock.calls[0])
    .toEqual(["claudeAgent", "claude-opus-4-5"]);
});

it("keeps the chat's provider tab even while another provider is staged", async () => {
  await mount({ threadProvider: "codex", provider: "claudeAgent" });
  await expect.element(page.getByRole("tab", { name: "Codex (this chat)" })).toBeVisible();
  await expect
    .element(page.getByRole("tab", { name: "Claude Code" }))
    .toHaveAttribute("aria-selected", "true");
});
