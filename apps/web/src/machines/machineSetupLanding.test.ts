import { describe, expect, it } from "vitest";

import { markMachineSetupLanding, takeMachineSetupLanding } from "./machineSetupLanding";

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

describe("machine setup landing", () => {
  it("opens the accounts once, on the load that shows the new machine", () => {
    const storage = memoryStorage();
    markMachineSetupLanding("m_new", storage);
    expect(takeMachineSetupLanding("m_new", storage)).toBe(true);
    expect(takeMachineSetupLanding("m_new", storage)).toBe(false);
  });

  it("drops the mark when the switch did not land on that machine", () => {
    const storage = memoryStorage();
    markMachineSetupLanding("m_new", storage);
    expect(takeMachineSetupLanding("local", storage)).toBe(false);
    expect(takeMachineSetupLanding("m_new", storage)).toBe(false);
  });
});
