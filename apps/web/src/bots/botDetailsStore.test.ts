import { ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useRightDockStore } from "~/rightDockStore";
import { resolveActivePane } from "~/rightDockStore.logic";

import { consumeBotDetailsFocus, openBotDetails, useBotDetailsStore } from "./botDetailsStore";

const THREAD = ThreadId.makeUnsafe("thread-1");
const OTHER = ThreadId.makeUnsafe("thread-2");

afterEach(() => {
  vi.useRealTimers();
  useBotDetailsStore.setState({ focus: null });
  useRightDockStore.getState().clearThreadDockState(THREAD);
});

describe("botDetailsStore", () => {
  it("opens the bot pane, at AI when asked", () => {
    openBotDetails(THREAD, "ai");
    const dock = useRightDockStore.getState().dockStateByThreadId[THREAD];
    expect(dock && resolveActivePane(dock)?.kind).toBe("bot");
    expect(consumeBotDetailsFocus(OTHER)).toBeNull();
    expect(consumeBotDetailsFocus(THREAD)).toBe("ai");
    // Consumed once.
    expect(consumeBotDetailsFocus(THREAD)).toBeNull();
  });

  it("a focus request no pane consumes clears itself", () => {
    vi.useFakeTimers();
    openBotDetails(THREAD, "ai");
    vi.advanceTimersByTime(2_000);
    expect(useBotDetailsStore.getState().focus).toBeNull();
  });
});
