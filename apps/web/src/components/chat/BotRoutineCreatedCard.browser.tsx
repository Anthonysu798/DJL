import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotRoutineCreatedCard } from "./BotRoutineCreatedCard";
import "../../index.css";

interface Definition {
  id: string;
  name: string;
  prompt: string;
  enabled: boolean;
  schedule: unknown;
}
const state = vi.hoisted(() => ({ definitions: [] as Definition[] }));
const api = vi.hoisted(() => ({
  automation: {
    list: vi.fn(async () => ({ definitions: state.definitions, runs: [] })),
    onEvent: vi.fn(() => () => {}),
    update: vi.fn(async (input: { id: string; enabled?: boolean }) => {
      state.definitions = state.definitions.map((entry) =>
        entry.id === input.id ? { ...entry, ...input } : entry,
      );
      return state.definitions.find((entry) => entry.id === input.id);
    }),
    delete: vi.fn(async (input: { id: string }) => {
      state.definitions = state.definitions.filter((entry) => entry.id !== input.id);
    }),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));

const routine = (enabled: boolean): Definition => ({
  id: "auto-1",
  name: "File new invoices",
  prompt: "Move each new invoice into Invoices",
  enabled,
  schedule: { type: "event", event: { source: "folder", path: "~/Downloads" } },
});

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BotRoutineCreatedCard automationId="auto-1" name="File new invoices" />
    </QueryClientProvider>,
  );

afterEach(async () => {
  await cleanup();
  state.definitions = [];
  for (const fn of Object.values(api.automation)) fn.mockClear();
});

describe("BotRoutineCreatedCard", () => {
  it("a new routine is off until the owner turns it on", async () => {
    state.definitions = [routine(false)];
    await renderCard();
    await expect.element(page.getByText("When a file lands in ~/Downloads")).toBeVisible();
    await expect.element(page.getByText("Not on yet")).toBeVisible();
    await page.getByRole("button", { name: "Turn on" }).click();
    await vi.waitFor(() =>
      expect(api.automation.update).toHaveBeenCalledWith({ id: "auto-1", enabled: true }),
    );
    await expect.element(page.getByText("On", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Turn on" }).elements()).toHaveLength(0);
    await expect.element(page.getByRole("button", { name: "Run now" })).toBeVisible();
  });

  it("Discard deletes the routine and the card says so", async () => {
    state.definitions = [routine(false)];
    await renderCard();
    await page.getByRole("button", { name: "Discard" }).click();
    await vi.waitFor(() => expect(api.automation.delete).toHaveBeenCalledWith({ id: "auto-1" }));
    await expect.element(page.getByText("Discarded")).toBeVisible();
  });
});
