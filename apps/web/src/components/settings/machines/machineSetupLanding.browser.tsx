import type { DesktopMachinesState } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { useMachineSetupLanding } from "~/machines/machineSetupLanding";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

function stubMachines(state: DesktopMachinesState) {
  vi.stubGlobal("desktopBridge", {
    machines: { getState: vi.fn(async () => state), onState: vi.fn(() => () => {}) },
  });
}

function Landing() {
  useMachineSetupLanding();
  return null;
}

const vps: DesktopMachinesState = {
  activeId: "vps",
  machines: [
    {
      id: "vps",
      name: "DJL VPS",
      kind: "ssh",
      serverId: "srv-vps",
      endpoint: null,
      version: "0.8.0",
      status: "connected",
      message: null,
    },
  ],
};

afterEach(async () => {
  await cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe("useMachineSetupLanding", () => {
  it("opens the new machine's AI accounts once on the reloaded window", async () => {
    sessionStorage.setItem("djl.machineSetupLanding", "vps");
    stubMachines(vps);
    await render(<Landing />);
    await expect
      .poll(() => navigate.mock.calls)
      .toEqual([[{ to: "/settings", search: { section: "accounts" } }]]);
    expect(sessionStorage.getItem("djl.machineSetupLanding")).toBeNull();
  });

  it("does nothing on an ordinary load", async () => {
    stubMachines(vps);
    await render(<Landing />);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(navigate).not.toHaveBeenCalled();
  });
});
