import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canStayOnPathAfterMachineSwitch,
  followMachineEndpointChange,
  getMachineSwitchState,
  MACHINE_SWITCH_SETTLE_TIMEOUT_MS,
  MACHINE_SWITCH_START_TIMEOUT_MS,
  type MachineSwitchDeps,
  rememberedMachineRoute,
  rememberMachineRoute,
  requestMachineSwitch,
  resetMachineSwitchForTest,
} from "./machineSwitch";

afterEach(() => resetMachineSwitchForTest());

function harness(initiallyLoaded = false) {
  let loaded = initiallyLoaded;
  const loadedListeners = new Set<() => void>();
  const calls: string[] = [];
  let timeout: (() => void) | null = null;
  const deps: MachineSwitchDeps = {
    retarget: (newBackend) => calls.push(`retarget:${newBackend}`),
    leaveOldMachine: () => calls.push("leave"),
    isLoaded: () => loaded,
    subscribeLoaded: (listener) => {
      loadedListeners.add(listener);
      return () => loadedListeners.delete(listener);
    },
    settled: () => calls.push("settled"),
    setTimeout: (run) => {
      timeout = run;
      return 1;
    },
    clearTimeout: () => {
      timeout = null;
    },
  };
  return {
    deps,
    calls,
    load() {
      loaded = true;
      for (const listener of loadedListeners) listener();
    },
    fireTimeout: () => timeout?.(),
    listenerCount: () => loadedListeners.size,
  };
}

describe("followMachineEndpointChange", () => {
  it("only reconnects when the same machine moved to a new port", () => {
    const h = harness();
    followMachineEndpointChange({ newBackend: false }, h.deps);
    expect(h.calls).toEqual(["retarget:false"]);
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: false, generation: 0 });
  });

  it("reconnects before dropping the old machine, then settles once the new one loads", () => {
    const h = harness();
    followMachineEndpointChange({ newBackend: true }, h.deps);
    // Requests made while leaving the old machine must already go to the new socket.
    expect(h.calls).toEqual(["retarget:true", "leave"]);
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: true, generation: 0 });

    h.load();
    expect(h.calls).toEqual(["retarget:true", "leave", "settled"]);
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: false, generation: 1 });
    expect(h.listenerCount()).toBe(0);
  });

  it("settles after the timeout when the new machine never finishes loading", () => {
    const h = harness();
    followMachineEndpointChange({ newBackend: true }, h.deps);
    h.fireTimeout();
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: false, generation: 1 });
    // A late load does not settle twice.
    h.load();
    expect(getMachineSwitchState().generation).toBe(1);
  });

  it("lets a newer switch supersede one still loading", () => {
    const first = harness();
    followMachineEndpointChange({ newBackend: true }, first.deps);
    const second = harness();
    followMachineEndpointChange({ newBackend: true }, second.deps);
    expect(first.listenerCount()).toBe(0);

    first.load();
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: true, generation: 0 });
    second.load();
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: false, generation: 1 });
  });

  it("uses the real timer by default", () => {
    vi.useFakeTimers();
    try {
      const h = harness();
      const { setTimeout: _set, clearTimeout: _clear, ...deps } = h.deps;
      followMachineEndpointChange({ newBackend: true }, deps);
      vi.advanceTimersByTime(MACHINE_SWITCH_SETTLE_TIMEOUT_MS);
      expect(getMachineSwitchState()).toEqual({
        requestedId: null,
        switching: false,
        generation: 1,
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("canStayOnPathAfterMachineSwitch", () => {
  it("keeps Settings and top-level pages, leaves chats and item pages", () => {
    expect(canStayOnPathAfterMachineSwitch("/settings")).toBe(true);
    expect(canStayOnPathAfterMachineSwitch("/bots")).toBe(true);
    expect(canStayOnPathAfterMachineSwitch("/multi-agents")).toBe(true);
    expect(canStayOnPathAfterMachineSwitch("/")).toBe(false);
    expect(canStayOnPathAfterMachineSwitch("/3f1c2a")).toBe(false);
    expect(canStayOnPathAfterMachineSwitch("/bots/b_1")).toBe(false);
    expect(canStayOnPathAfterMachineSwitch("/kanban/p_1")).toBe(false);
  });
});

describe("requestMachineSwitch", () => {
  it("stays busy after main says yes, until the switch itself settles", async () => {
    const pending = requestMachineSwitch(
      "m_box",
      async () => ({ activeId: "m_box" }),
      () => "",
    );
    expect(getMachineSwitchState().requestedId).toBe("m_box");
    await pending;
    // Main's answer can beat its endpoint change: the request must survive the answer.
    expect(getMachineSwitchState().requestedId).toBe("m_box");
    const h = harness();
    followMachineEndpointChange({ newBackend: true }, h.deps);
    h.load();
    expect(getMachineSwitchState()).toEqual({ requestedId: null, switching: false, generation: 1 });
  });

  it("drops the request and throws the machine's reason when it did not answer", async () => {
    await expect(
      requestMachineSwitch(
        "m_box",
        async () => ({ activeId: "local" }),
        () => "Test Box did not answer in time.",
      ),
    ).rejects.toThrow("Test Box did not answer in time.");
    expect(getMachineSwitchState().requestedId).toBeNull();
  });

  it("drops the request when main fails the call", async () => {
    await expect(
      requestMachineSwitch(
        "m_box",
        async () => Promise.reject(new Error("boom")),
        () => "",
      ),
    ).rejects.toThrow("boom");
    expect(getMachineSwitchState().requestedId).toBeNull();
  });

  it("stops waiting when main never moves the window", async () => {
    vi.useFakeTimers();
    try {
      await requestMachineSwitch(
        "m_box",
        async () => ({ activeId: "m_box" }),
        () => "",
      );
      vi.advanceTimersByTime(MACHINE_SWITCH_START_TIMEOUT_MS);
      expect(getMachineSwitchState().requestedId).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

describe("remembered machine routes", () => {
  it("keeps one route per machine", () => {
    const storage = memoryStorage();
    rememberMachineRoute("local", "/t-local?splitViewId=s1", storage);
    rememberMachineRoute("m_box", "/t-box", storage);
    expect(rememberedMachineRoute("local", storage)).toBe("/t-local?splitViewId=s1");
    expect(rememberedMachineRoute("m_box", storage)).toBe("/t-box");
    expect(rememberedMachineRoute("m_other", storage)).toBeNull();
  });

  it("ignores broken or foreign values", () => {
    const storage = memoryStorage();
    storage.setItem("djl.machineRoutes", "not json");
    expect(rememberedMachineRoute("local", storage)).toBeNull();
    storage.setItem("djl.machineRoutes", JSON.stringify({ local: "https://example.com" }));
    expect(rememberedMachineRoute("local", storage)).toBeNull();
  });
});
