import type { BotCreateInput } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { NewBotDialog } from "./NewBotDialog";
import "../../index.css";

const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: [] })),
    create: vi.fn(async (input: BotCreateInput) => ({ ...input, id: "bot-1" })),
  },
  provider: {
    listSkillsCatalog: vi.fn(async () => ({ skills: [] })),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: () => <span data-testid="model-picker" />,
}));
vi.mock("~/bots/useDefaultBotModelSelection", () => ({
  useDefaultBotModelSelection: () => ({ provider: "codex", model: "gpt-5.5" }),
}));

afterEach(() => {
  cleanup();
  api.bots.create.mockClear();
});

const renderDialog = (props: { onCreated?: () => void; onImport?: () => void } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NewBotDialog
        open
        onOpenChange={() => {}}
        onCreated={props.onCreated ?? (() => {})}
        onImport={props.onImport ?? (() => {})}
      />
    </QueryClientProvider>,
  );

describe("NewBotDialog", () => {
  it("shows a blank card and nine templates", async () => {
    await renderDialog();
    await expect.element(page.getByText("Pick a starting point")).toBeVisible();
    expect(page.getByTestId("bot-template-card").elements()).toHaveLength(10);
  });

  it("picking Researcher prefills the form", async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Researcher");
    await expect
      .element(page.getByRole("textbox", { name: "Soul", exact: true }))
      .toHaveValue(expect.stringContaining("## What I do"));
  });

  it("create sends the template's skills with computer use off", async () => {
    const onCreated = vi.fn();
    await renderDialog({ onCreated });
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await page.getByRole("button", { name: "Create bot" }).click();
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(api.bots.create).toHaveBeenCalledWith(
      expect.objectContaining({
        presetId: "researcher",
        computerUse: false,
        modelSelection: { provider: "codex", model: "gpt-5.5" },
        skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
      }),
    );
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "bot-1" }));
  });

  it("the computer helper turns computer use on", async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Computer helper/ }).click();
    await page.getByRole("button", { name: "Create bot" }).click();
    await vi.waitFor(() =>
      expect(api.bots.create).toHaveBeenCalledWith(expect.objectContaining({ computerUse: true })),
    );
  });

  it('clearing the name disables Create and shows "Add a name"', async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Blank bot/ }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("");
    await expect.element(page.getByText("Add a name", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Create bot" })).toBeDisabled();
  });

  it("Import a bot… calls onImport", async () => {
    const onImport = vi.fn();
    await renderDialog({ onImport });
    await page.getByRole("button", { name: "Import a bot…" }).click();
    expect(onImport).toHaveBeenCalled();
  });
  it("a failed create says so and keeps the form", async () => {
    api.bots.create.mockRejectedValueOnce(new Error("boom"));
    await renderDialog();
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await page.getByRole("button", { name: "Create bot" }).click();
    await expect
      .element(page.getByText("Couldn't save the bot. Try again.", { exact: true }))
      .toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Name", exact: true })).toBeVisible();
  });
  it("the 50-bot limit says so in plain words; other failures are logged", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    api.bots.create.mockRejectedValueOnce(
      new Error("You can have up to 50 bots. Delete one to make another."),
    );
    await renderDialog();
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await page.getByRole("button", { name: "Create bot" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You can have up to 50 bots. Delete one to make another.");
    expect(logged).not.toHaveBeenCalled();

    const boom = new Error("boom");
    api.bots.create.mockRejectedValueOnce(boom);
    await page.getByRole("button", { name: "Create bot" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't save the bot. Try again.");
    expect(logged).toHaveBeenCalledWith(expect.any(String), boom);
    logged.mockRestore();
  });

  it("a name typed with a trailing space is saved trimmed", async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Blank bot/ }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Scout ");
    await page.getByRole("button", { name: "Create bot" }).click();
    await vi.waitFor(() =>
      expect(api.bots.create).toHaveBeenCalledWith(expect.objectContaining({ name: "Scout" })),
    );
  });
});
