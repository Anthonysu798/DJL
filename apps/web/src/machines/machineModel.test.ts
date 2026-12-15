import type { DesktopMachine, MachineHostCapabilities } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  activeRemoteMachine,
  isRemoteMachineActive,
  machineAddress,
  machineHiddenSettingsSections,
  machineStatusBusy,
  machineStatusTone,
  minutesUntil,
  savedMachines,
  sortAccessAddresses,
} from "./machineModel";

const machine = (overrides: Partial<DesktopMachine>): DesktopMachine => ({
  id: "m1",
  name: "vps",
  kind: "ssh",
  serverId: "srv-1",
  endpoint: null,
  version: "0.8.0",
  status: "connected",
  message: null,
  ...overrides,
});

const capabilities = (overrides: Partial<MachineHostCapabilities>): MachineHostCapabilities => ({
  machineName: "vps",
  hostname: "vps",
  os: "linux",
  arch: "x64",
  version: "0.8.0",
  serveMode: true,
  headless: true,
  computerUse: false,
  dictation: false,
  localModels: false,
  phoneGateway: true,
  ...overrides,
});

describe("machineModel", () => {
  it("maps statuses to tones and breathing", () => {
    expect(machineStatusTone("connected")).toBe("success");
    expect(machineStatusTone("connecting")).toBe("warning");
    expect(machineStatusTone("installing")).toBe("warning");
    expect(machineStatusTone("offline")).toBe("neutral");
    expect(machineStatusTone("error")).toBe("danger");
    expect(machineStatusBusy("connecting")).toBe(true);
    expect(machineStatusBusy("installing")).toBe(true);
    expect(machineStatusBusy("connected")).toBe(false);
  });

  it("finds the active remote machine", () => {
    const vps = machine({ id: "vps" });
    expect(isRemoteMachineActive(null)).toBe(false);
    expect(isRemoteMachineActive({ activeId: "local", machines: [vps] })).toBe(false);
    expect(isRemoteMachineActive({ activeId: "vps", machines: [vps] })).toBe(true);
    expect(activeRemoteMachine({ activeId: "vps", machines: [vps] })).toBe(vps);
    expect(activeRemoteMachine({ activeId: "local", machines: [vps] })).toBeNull();
  });

  it("lists saved machines by name without this computer", () => {
    const list = savedMachines({
      activeId: "local",
      machines: [
        machine({ id: "local", name: "This Mac", kind: "local" }),
        machine({ id: "b", name: "zeta" }),
        machine({ id: "a", name: "alpha" }),
      ],
    });
    expect(list.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("describes where a machine lives", () => {
    const servers = [{ id: "srv-1", name: "hk", host: "edge.example.test", username: "deploy" }];
    expect(machineAddress(machine({}), servers)).toBe("deploy@edge.example.test");
    expect(machineAddress(machine({ serverId: "gone" }), servers)).toBeNull();
    expect(
      machineAddress(
        machine({ kind: "link", serverId: null, endpoint: "http://100.64.1.2:3773" }),
        servers,
      ),
    ).toBe("100.64.1.2:3773");
  });

  it("puts Tailscale addresses first", () => {
    const sorted = sortAccessAddresses([
      { address: "127.0.0.1", kind: "loopback", interfaceName: "lo0" },
      { address: "192.168.1.5", kind: "lan", interfaceName: "en0" },
      { address: "100.64.1.2", kind: "tailscale", interfaceName: "utun4" },
    ]);
    expect(sorted.map((item) => item.kind)).toEqual(["tailscale", "lan", "loopback"]);
  });

  it("rounds minutes left up and never below zero", () => {
    expect(minutesUntil(1_000 + 90_000, 1_000)).toBe(2);
    expect(minutesUntil(1_000, 5_000)).toBe(0);
  });

  it("hides settings pages a remote machine cannot use", () => {
    expect([...machineHiddenSettingsSections(false, capabilities({}))]).toEqual([]);
    expect([...machineHiddenSettingsSections(true, null)]).toEqual([]);
    expect([...machineHiddenSettingsSections(true, capabilities({})).values()].toSorted()).toEqual([
      "computer",
      "dictation",
      "local-models",
    ]);
    expect([
      ...machineHiddenSettingsSections(true, capabilities({ dictation: true, localModels: true })),
    ]).toEqual(["computer"]);
  });
});
