import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectId, ThreadId } from "@djl/contracts";
import { useComposerDraftStore } from "../composerDraftStore";
import type { Thread } from "../types";
import { useStageProviderSwitch } from "./useStageProviderSwitch";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  navigate: vi.fn(),
  availability: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("../nativeApi", () => ({
  readNativeApi: () => ({ orchestration: { dispatchCommand: mocks.dispatch } }),
}));
vi.mock("../store", () => ({
  useStore: (selector: (state: unknown) => unknown) =>
    selector({ projects: [{ id: "project", defaultModelSelection: null }] }),
}));
vi.mock("./useProviderStatusesForLocalConfig", () => ({
  useProviderStatusesForLocalConfig: () => [],
}));
vi.mock("./useProviderStatusRefresh", () => ({ useRefreshProviderStatusesNow: () => vi.fn() }));
vi.mock("../lib/providerAvailability", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/providerAvailability")>()),
  resolveProviderSendAvailabilityWithRefresh: mocks.availability,
}));

const thread = {
  id: ThreadId.makeUnsafe("thread"),
  projectId: ProjectId.makeUnsafe("project"),
  title: "Task",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  runtimeMode: "full-access",
  interactionMode: "default",
  handoff: null,
  session: null,
  activities: [],
  messages: [
    {
      id: "message",
      role: "user",
      text: "Original context",
      streaming: false,
      source: "native",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ],
} as unknown as Thread;

function readHook() {
  const result: { current?: ReturnType<typeof useStageProviderSwitch> } = {};
  function Probe() {
    result.current = useStageProviderSwitch();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return result.current!;
}

const draftOf = () => useComposerDraftStore.getState().draftsByThreadId[thread.id];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.navigate.mockResolvedValue(undefined);
  mocks.availability.mockResolvedValue({ usable: true });
  useComposerDraftStore.setState({ draftsByThreadId: {}, stickyModelSelectionByProvider: {} });
});

describe("staging an in-thread provider switch", () => {
  it("stages the target model and an equivalent permission mode without touching the server", async () => {
    await readHook().stageProviderSwitch(thread, "claudeAgent");
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(draftOf()?.activeProvider).toBe("claudeAgent");
    expect(draftOf()?.modelSelectionByProvider.claudeAgent?.provider).toBe("claudeAgent");
    // Full access on Codex becomes Claude's bypass mode.
    expect(draftOf()?.runtimeMode).toBe("bypass-permissions");
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/$threadId",
      params: { threadId: thread.id },
    });
  });

  it("uses the exact model picked from a mention", async () => {
    await readHook().stageProviderSwitch(thread, "claudeAgent", {
      modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" },
    });
    expect(draftOf()?.modelSelectionByProvider.claudeAgent?.model).toBe("claude-sonnet-4-6");
  });

  it("leaves the draft alone when the target is not signed in", async () => {
    mocks.availability.mockResolvedValue({ usable: false, unavailableReason: "Sign in to Claude" });
    await expect(readHook().stageProviderSwitch(thread, "claudeAgent")).rejects.toThrow(
      "Sign in to Claude",
    );
    expect(draftOf()).toBeUndefined();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("refuses chats that cannot switch, such as group chats or chats with no conversation", async () => {
    await expect(
      readHook().stageProviderSwitch(
        { ...thread, modelSelection: { provider: "group", model: "group" } } as Thread,
        "claudeAgent",
      ),
    ).rejects.toThrow();
    await expect(
      readHook().stageProviderSwitch({ ...thread, messages: [] } as Thread, "claudeAgent"),
    ).rejects.toThrow();
    expect(draftOf()).toBeUndefined();
  });

  it("cancels a staged switch by restoring the chat's own provider and mode", async () => {
    const hook = readHook();
    await hook.stageProviderSwitch(thread, "claudeAgent");
    hook.cancelProviderSwitch(thread);
    expect(draftOf()?.activeProvider ?? "codex").toBe("codex");
    expect(draftOf()?.runtimeMode ?? null).toBeNull();
  });
});
