import type { DesktopMachinesState } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { cleanIpcErrorMessage, installStepFor } from "./addMachineProgress";

const state = (status: "installing" | "connecting" | "offline" | null): DesktopMachinesState => ({
  activeId: "local",
  machines: [
    {
      id: "local",
      name: "This Mac",
      kind: "local",
      serverId: null,
      endpoint: null,
      version: null,
      status: "connected",
      message: null,
    },
    ...(status
      ? [
          {
            id: "m1",
            name: "vps",
            kind: "ssh" as const,
            serverId: "s1",
            endpoint: null,
            version: null,
            status,
            message: null,
          },
        ]
      : []),
  ],
});

describe("installStepFor", () => {
  it("follows the machine the desktop reports for the chosen server", () => {
    expect(installStepFor(null, "s1")).toBe("check");
    expect(installStepFor(state(null), "s1")).toBe("check");
    expect(installStepFor(state("installing"), "s1")).toBe("install");
    expect(installStepFor(state("offline"), "s1")).toBe("start");
    expect(installStepFor(state("connecting"), "s1")).toBe("start");
    expect(installStepFor(state("installing"), "other")).toBe("check");
  });
});

describe("cleanIpcErrorMessage", () => {
  it("drops Electron's IPC wrapper and repeated Error prefixes", () => {
    expect(
      cleanIpcErrorMessage(
        "Error invoking remote method 'desktop:machines-add-ssh': Error: This build has no Linux server bundle.",
      ),
    ).toBe("This build has no Linux server bundle.");
    expect(cleanIpcErrorMessage("Error: Error: boom")).toBe("boom");
    expect(cleanIpcErrorMessage("Plain message")).toBe("Plain message");
  });
});
