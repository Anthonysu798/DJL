import { type Bot, BotId, type GroupCreateInput, ProjectId } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { NewBotGroupDialog } from "./NewBotGroupDialog";
import "../../index.css";

const state = vi.hoisted(() => ({ bots: [] as unknown[] }));
const navigate = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({
  bots: { list: vi.fn(async () => ({ bots: state.bots })) },
  groups: {
    create: vi.fn(async (input: GroupCreateInput) => ({ id: "group-1", name: input.name })),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

const makeBot = (id: string, name: string, extra: Partial<Bot> = {}): Bot => ({
  id: BotId.makeUnsafe(id),
  projectId: ProjectId.makeUnsafe(`p-${id}`),
  homePath: `/tmp/bots/${id}`,
  name,
  description: "",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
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
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
  ...extra,
});

const NAMES = ["Scout", "Echo", "Atlas", "Nova", "Pixel", "Sage", "Orbit"];

afterEach(async () => {
  await cleanup();
  api.groups.create.mockClear();
  navigate.mockClear();
});

const renderDialog = (onOpenChange = vi.fn()) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NewBotGroupDialog open onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  );

const createButton = () => page.getByRole("button", { name: "Create group" });

describe("NewBotGroupDialog", () => {
  it("Create is disabled until two bots are picked and disabled past six", async () => {
    state.bots = NAMES.map((name, index) => makeBot(`b${index}`, name));
    await renderDialog();
    await expect.element(page.getByRole("checkbox", { name: "Scout" })).toBeVisible();
    await expect.element(createButton()).toBeDisabled();
    await expect.element(page.getByText("Pick at least 2 buddies.")).toBeVisible();

    await page.getByRole("checkbox", { name: "Scout" }).click();
    await expect.element(createButton()).toBeDisabled();
    await page.getByRole("checkbox", { name: "Echo" }).click();
    await expect.element(createButton()).toBeEnabled();

    for (const name of NAMES.slice(2, 6)) await page.getByRole("checkbox", { name }).click();
    await expect.element(page.getByRole("checkbox", { name: "Sage" })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Orbit" })).toBeDisabled();
    await page.getByRole("checkbox", { name: "Orbit" }).click({ force: true });
    await expect.element(page.getByRole("checkbox", { name: "Orbit" })).not.toBeChecked();
    await expect.element(page.getByText("A group can have up to 6 buddies.")).toBeVisible();
    await expect.element(createButton()).toBeEnabled();
  });

  it("create sends botId members", async () => {
    state.bots = [makeBot("b1", "Scout"), makeBot("b2", "Echo"), makeBot("b3", "Atlas")];
    const onOpenChange = vi.fn();
    await renderDialog(onOpenChange);
    await page.getByRole("checkbox", { name: "Scout" }).click();
    await page.getByRole("checkbox", { name: "Atlas" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Group name" }))
      .toHaveAttribute("placeholder", "Scout, Atlas");
    await page.getByRole("textbox", { name: "What's the group for?" }).fill("Plan the launch");
    await createButton().click();

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: "/multi-agents",
        search: { group: "group-1" },
      }),
    );
    expect(api.groups.create).toHaveBeenCalledWith({
      name: "Scout, Atlas",
      members: [{ botId: "b1" }, { botId: "b3" }],
      brief: "Plan the launch",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("a typed name is used and an empty brief is left out", async () => {
    state.bots = [makeBot("b1", "Scout"), makeBot("b2", "Echo")];
    await renderDialog();
    await page.getByRole("checkbox", { name: "Scout" }).click();
    await page.getByRole("checkbox", { name: "Echo" }).click();
    await page.getByRole("textbox", { name: "Group name" }).fill(" Launch crew ");
    await createButton().click();
    await vi.waitFor(() =>
      expect(api.groups.create).toHaveBeenCalledWith({
        name: "Launch crew",
        members: [{ botId: "b1" }, { botId: "b2" }],
      }),
    );
  });

  it("Enter while composing or a second Enter creates nothing more", async () => {
    state.bots = [makeBot("b1", "Scout"), makeBot("b2", "Echo")];
    let finish!: () => void;
    api.groups.create.mockImplementationOnce(
      (input: GroupCreateInput) =>
        new Promise((resolve) => {
          finish = () => resolve({ id: "group-1", name: input.name });
        }),
    );
    await renderDialog();
    await page.getByRole("checkbox", { name: "Scout" }).click();
    await page.getByRole("checkbox", { name: "Echo" }).click();
    const input = page.getByRole("textbox", { name: "Group name" }).element();
    const enter = (isComposing: boolean) =>
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
          isComposing,
        }),
      );
    // An input method's Enter picks a word; it does not submit.
    enter(true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.groups.create).not.toHaveBeenCalled();
    // Two Enters and a click on Create, all before React re-renders.
    const button = createButton().element() as HTMLButtonElement;
    enter(false);
    enter(false);
    button.click();
    await vi.waitFor(() => expect(api.groups.create).toHaveBeenCalledTimes(1));
    finish();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    expect(api.groups.create).toHaveBeenCalledTimes(1);
  });

  it("a bot whose AI can't join groups is disabled with a note", async () => {
    state.bots = [
      makeBot("b1", "Scout"),
      makeBot("b2", "Cloudy", { modelSelection: { provider: "opencode", model: "x" } }),
    ];
    await renderDialog();
    await expect.element(page.getByRole("checkbox", { name: "Cloudy" })).toBeDisabled();
    await expect.element(page.getByText("This buddy's AI can't join groups yet.")).toBeVisible();
  });

  it("a failed create shows the reason and keeps the dialog", async () => {
    state.bots = [makeBot("b1", "Scout"), makeBot("b2", "Echo")];
    api.groups.create.mockRejectedValueOnce(
      new Error("Echo uses an AI that can't join groups yet"),
    );
    await renderDialog();
    await page.getByRole("checkbox", { name: "Scout" }).click();
    await page.getByRole("checkbox", { name: "Echo" }).click();
    await createButton().click();
    await expect
      .element(
        page.getByText("Could not create the group. Echo uses an AI that can't join groups yet"),
      )
      .toBeVisible();
    expect(navigate).not.toHaveBeenCalled();
    await expect.element(createButton()).toBeEnabled();
  });
});
