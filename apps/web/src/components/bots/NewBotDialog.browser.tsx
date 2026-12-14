import type { BotCreateInput } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { toastManager } from "~/components/ui/toast";

import { NewBotDialog } from "./NewBotDialog";
import "../../index.css";

const profile = vi.hoisted(() => ({ value: {} as Record<string, string> }));
const api = vi.hoisted(() => ({
  bots: {
    list: vi.fn(async () => ({ bots: [] })),
    getProfile: vi.fn(async () => profile.value),
    setProfile: vi.fn(async (next: Record<string, string>) => next),
    create: vi.fn(async (input: BotCreateInput) => ({
      ...input,
      id: "bot-1",
      projectId: "project-1",
      permission: "auto",
    })),
  },
  plugins: {
    connectApp: vi.fn(async () => ({
      snapshot: { sources: [], installed: [], connections: [] },
      authorizeUrl: "https://example.com/authorize",
    })),
    getSnapshot: vi.fn(async () => ({
      sources: [
        {
          plugins: [
            catalogEntry("semrush", "Semrush"),
            catalogEntry("wordpress", "WordPress"),
            catalogEntry("webflow", "Webflow"),
          ],
        },
      ],
      installed: [
        { pluginId: "wordpress", enabled: true },
        { pluginId: "webflow", enabled: true },
      ],
      connections: [
        { pluginId: "wordpress", appId: "wordpress-app", state: "connected" },
        { pluginId: "webflow", appId: "webflow-app", state: "expired" },
      ],
    })),
    install: vi.fn(async () => ({ sources: [], installed: [], connections: [] })),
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
const routines = vi.hoisted(() => ({ create: vi.fn(async () => ({})) }));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: () => <span data-testid="model-picker" />,
  useAutomations: () => ({ createMutation: { mutateAsync: routines.create } }),
}));
vi.mock("~/bots/ensureBotThread", () => ({
  ensureBotThread: vi.fn(async () => "thread-1"),
}));

function catalogEntry(id: string, displayName: string) {
  return {
    id,
    name: id,
    displayName,
    shortDescription: displayName,
    category: "Marketing",
    featured: false,
    builtIn: false,
    developer: displayName,
    version: "1.0.0",
    capabilities: [],
    examplePrompts: [],
    apps: [
      {
        id: `${id}-app`,
        name: displayName,
        transport: { type: "http", url: `https://${id}.example/mcp` },
        auth: "oauth",
      },
    ],
    skills: [],
  };
}
vi.mock("~/bots/useDefaultBotModelSelection", () => ({
  useDefaultBotModelSelection: () => ({ provider: "codex", model: "gpt-5.5" }),
}));

afterEach(() => {
  cleanup();
  profile.value = {};
  api.bots.create.mockClear();
  api.plugins.install.mockClear();
  routines.create.mockClear();
  api.plugins.connectApp.mockClear();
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
  it("asks for the business profile while it is empty, and opens it", async () => {
    await renderDialog();
    const hint = page.getByText(
      "Fill in your business profile so every buddy knows your site and customers.",
    );
    await expect.element(hint).toBeVisible();
    await page.getByRole("button", { name: "Fill it in" }).click();
    await expect.element(page.getByRole("dialog", { name: "Business profile" })).toBeVisible();
  });

  it("says nothing about the business profile once it has something in it", async () => {
    profile.value = { site: "https://mugs.example" };
    await renderDialog();
    await expect.element(page.getByText("Pick a starting point")).toBeVisible();
    await vi.waitFor(() => expect(api.bots.getProfile).toHaveBeenCalled());
    expect(page.getByRole("button", { name: "Fill it in" }).elements()).toHaveLength(0);
  });

  it("shows a blank card and thirteen templates", async () => {
    await renderDialog();
    await expect.element(page.getByText("Pick a starting point")).toBeVisible();
    expect(page.getByTestId("bot-template-card").elements()).toHaveLength(14);
  });

  it("a template lists the plugins it works best with and connects one in place", async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^SEO coach/ }).click();
    await expect.element(page.getByText("Works best with")).toBeVisible();
    // Signed in: says so. Added but signed out: offers to sign in again.
    await expect.element(page.getByText("Connected", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reconnect Webflow" }).click();
    await vi.waitFor(() =>
      expect(api.plugins.connectApp).toHaveBeenCalledWith({
        pluginId: "webflow",
        appId: "webflow-app",
      }),
    );
    await page.getByRole("button", { name: "Connect Semrush" }).click();
    expect(api.plugins.install).toHaveBeenCalledWith({ pluginId: "semrush" });
  });

  it("a plugin that can't connect says so in plain words", async () => {
    api.plugins.install.mockRejectedValueOnce(new Error("RpcError: install failed (500)"));
    await renderDialog();
    await page.getByRole("button", { name: /^SEO coach/ }).click();
    await page.getByRole("button", { name: "Connect Semrush" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't connect Semrush. Try again, or open it in Plugins.");
  });

  it("a money bot says it can use only its own plugins", async () => {
    api.plugins.getSnapshot.mockResolvedValueOnce({
      sources: [{ plugins: [catalogEntry("stripe", "Stripe")] }],
      installed: [],
      connections: [],
    });
    await renderDialog();
    await page.getByRole("button", { name: /^Money manager/ }).click();
    await expect
      .element(
        page.getByText(
          "This buddy can use only these plugins. You can change that in its details.",
        ),
      )
      .toBeVisible();
  });

  it("Create sets up the checked routines in the new bot's chat", async () => {
    const onCreated = vi.fn();
    await renderDialog({ onCreated });
    await page.getByRole("button", { name: /^SEO coach/ }).click();
    await expect.element(page.getByText("Set up these routines")).toBeVisible();
    await page.getByRole("checkbox", { name: "Two content briefs, Fridays at 10:00" }).click();
    // The full-access warning sits beside the button that agrees to it.
    await expect.element(page.getByText("Full access", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Create buddy and 1 routine" }).click();
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(routines.create).toHaveBeenCalledTimes(1);
    expect(routines.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-1",
        name: "Weekly SEO check",
        targetThreadId: "thread-1",
        schedule: expect.objectContaining({ type: "weekly", dayOfWeek: 1, timeOfDay: "09:00" }),
        // The full-access notice was on screen when the person pressed Create.
        acknowledgedRisks: ["full-access"],
      }),
    );
  });

  it("a routine that can't be set up says so after the bot is made", async () => {
    const onCreated = vi.fn();
    routines.create.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("limit"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const toasted = vi.spyOn(toastManager, "add").mockImplementation(() => "toast");
    await renderDialog({ onCreated });
    await page.getByRole("button", { name: /^Money manager/ }).click();
    await page.getByRole("button", { name: "Create buddy and 2 routines" }).click();
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(routines.create).toHaveBeenCalledTimes(2);
    expect(toasted).toHaveBeenCalledWith({
      type: "error",
      title: "Couldn't set up 1 routine. Add it in the buddy's Routines.",
    });
    toasted.mockRestore();
    // A bot that handles money may use only its own plugins.
    expect(api.bots.create).toHaveBeenCalledWith(
      expect.objectContaining({ appIds: ["stripe", "square", "paypal", "zapier"] }),
    );
    logged.mockRestore();
  });

  it("a template without routines creates none", async () => {
    const onCreated = vi.fn();
    await renderDialog({ onCreated });
    await page.getByRole("button", { name: /^Researcher/ }).click();
    expect(page.getByText("Set up these routines").elements()).toHaveLength(0);
    await page.getByRole("button", { name: "Create buddy" }).click();
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(routines.create).not.toHaveBeenCalled();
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
    await page.getByRole("button", { name: "Create buddy" }).click();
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
    await page.getByRole("button", { name: "Create buddy" }).click();
    await vi.waitFor(() =>
      expect(api.bots.create).toHaveBeenCalledWith(expect.objectContaining({ computerUse: true })),
    );
  });

  it('clearing the name disables Create and shows "Add a name"', async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Blank buddy/ }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("");
    await expect.element(page.getByText("Add a name", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Create buddy" })).toBeDisabled();
  });

  it("Import a buddy… calls onImport", async () => {
    const onImport = vi.fn();
    await renderDialog({ onImport });
    await page.getByRole("button", { name: "Import a buddy…" }).click();
    expect(onImport).toHaveBeenCalled();
  });
  it("a failed create says so and keeps the form", async () => {
    api.bots.create.mockRejectedValueOnce(new Error("boom"));
    await renderDialog();
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await page.getByRole("button", { name: "Create buddy" }).click();
    await expect
      .element(page.getByText("Couldn't save the buddy. Try again.", { exact: true }))
      .toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Name", exact: true })).toBeVisible();
  });
  it("the 50-bot limit says so in plain words; other failures are logged", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    // The server's own wording; the dialog shows its translated limit message.
    api.bots.create.mockRejectedValueOnce(
      new Error("You can have up to 50 bots. Delete one to make another."),
    );
    await renderDialog();
    await page.getByRole("button", { name: /^Researcher/ }).click();
    await page.getByRole("button", { name: "Create buddy" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You can have up to 50 buddies. Delete one to make another.");
    expect(logged).not.toHaveBeenCalled();

    const boom = new Error("boom");
    api.bots.create.mockRejectedValueOnce(boom);
    await page.getByRole("button", { name: "Create buddy" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Couldn't save the buddy. Try again.");
    expect(logged).toHaveBeenCalledWith(expect.any(String), boom);
    logged.mockRestore();
  });

  it("a name typed with a trailing space is saved trimmed", async () => {
    await renderDialog();
    await page.getByRole("button", { name: /^Blank buddy/ }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Scout ");
    await page.getByRole("button", { name: "Create buddy" }).click();
    await vi.waitFor(() =>
      expect(api.bots.create).toHaveBeenCalledWith(expect.objectContaining({ name: "Scout" })),
    );
  });
});
