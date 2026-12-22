import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  GroupId,
  GroupMemberId,
  ProjectId,
  ThreadId,
  type Group,
  type GroupEvent,
} from "@djl/contracts";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { MultiAgentsScreen } from "~/multiAgents/MultiAgentsScreen";
import { useGroupStore } from "~/multiAgents/groupStore";
import "../../index.css";

const state = vi.hoisted(() => ({ groups: [] as unknown[] }));

const api = vi.hoisted(() => {
  // The group picker reads the server's saved provider check.
  const providers = [
    {
      provider: "codex",
      status: "ready",
      available: true,
      authStatus: "authenticated",
      checkedAt: "2099-01-01T00:00:00.000Z",
    },
  ];
  return {
    server: {
      getConfig: vi.fn(async () => ({ providers })),
      refreshProviders: vi.fn(async () => ({ providers })),
    },
    groups: {
      // The stream's snapshot is sent when the app starts, before this screen subscribes, so
      // the screen must load the list itself.
      onEvent: vi.fn((_callback: (event: GroupEvent) => void) => () => {}),
      list: vi.fn(async () => ({ groups: state.groups as Group[], replies: [] })),
      create: vi.fn(),
    },
    orchestration: {
      dispatchCommand: vi.fn(async (_command: unknown) => ({ sequence: 1 })),
      subscribeThread: vi.fn(async () => undefined),
      unsubscribeThread: vi.fn(async () => undefined),
    },
    harnesses: {
      listAccounts: vi.fn(async () => ({
        accounts: [{ id: "codex", installed: true, enabled: true, status: "ready" }],
      })),
    },
  };
});
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));

const group: Group = {
  id: GroupId.makeUnsafe("g1"),
  threadId: ThreadId.makeUnsafe("t1"),
  projectId: ProjectId.makeUnsafe("p1"),
  name: "Launch team",
  folder: "/tmp/g1",
  folderIsAuto: true,
  hopLimit: 6,
  skipAllWarning: false,
  pendingHandoffs: [],
  brief: "",
  setupRev: 0,
  defaultRecipient: "last",
  reviewerMemberId: null,
  members: [
    {
      id: GroupMemberId.makeUnsafe("m1"),
      groupId: GroupId.makeUnsafe("g1"),
      provider: "claudeAgent",
      handle: "Claude",
      role: null,
      model: null,
      position: 0,
      muted: false,
      contextUsage: null,
    },
    {
      id: GroupMemberId.makeUnsafe("m2"),
      groupId: GroupId.makeUnsafe("g1"),
      provider: "codex",
      handle: "Codex",
      role: "reviewer",
      model: null,
      position: 1,
      muted: false,
      contextUsage: null,
    },
  ],
  createdAt: 1,
  updatedAt: 1,
};

/** The screen as the route mounts it: choosing a group opens it, with its real chat. */
function RoutedScreen() {
  const [selected, setSelected] = useState<GroupId | undefined>(undefined);
  return <MultiAgentsScreen selectedGroupId={selected} onSelectGroup={setSelected} />;
}

function mountRouted() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RoutedScreen />
    </QueryClientProvider>,
  );
}

function mount() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MultiAgentsScreen
        selectedGroupId={undefined}
        onSelectGroup={() => {}}
        renderChat={(selected) => <div>chat for {selected.name}</div>}
      />
    </QueryClientProvider>,
  );
}

afterEach(async () => {
  await cleanup();
  useGroupStore.getState().reset();
  state.groups = [];
});

describe("MultiAgentsScreen", () => {
  it("opens a new group at once, even when its live update never arrives", async () => {
    state.groups = [group];
    api.groups.create.mockResolvedValueOnce({
      ...group,
      id: GroupId.makeUnsafe("g2"),
      threadId: ThreadId.makeUnsafe("t2"),
      name: "333",
      updatedAt: 2,
    });
    await mountRouted();
    await page.getByRole("button", { name: "New group" }).click();
    await page.getByRole("checkbox", { name: "Codex" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByPlaceholder("Codex", { exact: true }).fill("333");
    await page.getByRole("button", { name: "Create group" }).click();
    await expect.element(page.getByRole("button", { name: /333/ })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "333" })).toBeVisible();
  });

  it("keeps a failed send and its text in the group they belong to", async () => {
    const other = {
      ...group,
      id: GroupId.makeUnsafe("g2"),
      threadId: ThreadId.makeUnsafe("t2"),
      name: "Second team",
      updatedAt: 0,
    };
    state.groups = [group, other];
    api.orchestration.dispatchCommand.mockRejectedValueOnce(new Error("deleted"));
    await mountRouted();
    const composer = page.getByTestId("group-composer-input");
    await composer.fill("@Codex hello");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Could not send the message.")).toBeVisible();

    await page.getByRole("button", { name: /Second team/ }).click();
    await expect.element(page.getByRole("heading", { name: "Second team" })).toBeVisible();
    expect(page.getByText("Could not send the message.").elements()).toHaveLength(0);
    await expect.element(composer).toHaveValue("");

    await page.getByRole("button", { name: /Launch team/ }).click();
    await expect.element(composer).toHaveValue("@Codex hello");
  });

  it("lists groups without a Beta badge and opens the first one", async () => {
    state.groups = [group];
    await mount();
    await expect.element(page.getByRole("heading", { name: /Multi agents/ })).toBeVisible();
    expect(page.getByText("Beta", { exact: true }).elements()).toHaveLength(0);
    await expect.element(page.getByRole("button", { name: /Launch team/ })).toBeVisible();
    await expect.element(page.getByText("chat for Launch team")).toBeVisible();
  });

  it("opens the two-step setup when there are no groups", async () => {
    await mount();
    await expect.element(page.getByText("Pick the agents for this group")).toBeVisible();
    await expect.element(page.getByText("Codex", { exact: true })).toBeVisible();
  });

  it("creates a group from a template, filling roles from the agents that are ready", async () => {
    api.groups.create.mockResolvedValueOnce(group);
    await mount();
    await page.getByRole("button", { name: /Build & review/ }).click();
    await expect.element(page.getByText("Codex · Builder, Codex · Reviewer")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Create group" }).click();
    await vi.waitFor(() =>
      expect(api.groups.create).toHaveBeenCalledWith({
        name: "Build & review",
        members: [
          { provider: "codex", role: "builder" },
          { provider: "codex", role: "reviewer", reviewer: true },
        ],
      }),
    );
  });
});
