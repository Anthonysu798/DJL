import type * as OS from "node:os";

import { describe, expect, it } from "vitest";

import {
  isTailscaleAddress,
  listRemoteNetworkInterfaces,
  readTailscaleStatus,
  resolveRemoteLanAddress,
  tailscaleAppPath,
  tailscaleDownloadUrl,
} from "./remoteNetwork";

const entry = (address: string, overrides: Partial<OS.NetworkInterfaceInfo> = {}) =>
  ({
    address,
    netmask: "255.255.255.0",
    family: "IPv4",
    mac: "00:00:00:00:00:00",
    internal: false,
    cidr: null,
    ...overrides,
  }) as OS.NetworkInterfaceInfo;

describe("remote network interfaces", () => {
  it("recognizes only the Tailscale 100.64.0.0/10 range", () => {
    expect(isTailscaleAddress("100.64.0.1")).toBe(true);
    expect(isTailscaleAddress("100.127.255.254")).toBe(true);
    expect(isTailscaleAddress("100.63.0.1")).toBe(false);
    expect(isTailscaleAddress("100.128.0.1")).toBe(false);
    expect(isTailscaleAddress("192.168.2.29")).toBe(false);
  });

  it("lists reachable IPv4 addresses with Tailscale first and VM bridges last", () => {
    const list = listRemoteNetworkInterfaces({
      lo0: [entry("127.0.0.1", { internal: true })],
      bridge100: [entry("192.168.64.1")],
      en0: [entry("192.168.2.29"), entry("fe80::1", { family: "IPv6" }), entry("169.254.10.2")],
      utun4: [entry("100.101.4.7")],
      utun9: [entry("198.18.0.1")],
    });
    expect(list).toEqual([
      { address: "100.101.4.7", name: "utun4", kind: "tailscale" },
      { address: "192.168.2.29", name: "en0", kind: "lan" },
      { address: "192.168.64.1", name: "bridge100", kind: "bridge" },
    ]);
  });

  it("keeps the chosen address while it exists and otherwise picks the best one", () => {
    const list = listRemoteNetworkInterfaces({
      en0: [entry("192.168.2.29")],
      utun4: [entry("100.101.4.7")],
      docker0: [entry("172.17.0.1")],
    });
    expect(resolveRemoteLanAddress("192.168.2.29", list)).toBe("192.168.2.29");
    expect(resolveRemoteLanAddress("10.0.0.9", list)).toBe("100.101.4.7");
    expect(resolveRemoteLanAddress(null, list)).toBe("100.101.4.7");
    expect(
      resolveRemoteLanAddress(
        null,
        listRemoteNetworkInterfaces({ docker0: [entry("172.17.0.1")] }),
      ),
    ).toBe("172.17.0.1");
    expect(resolveRemoteLanAddress(null, [])).toBeNull();
  });

  it("finds the Tailscale app and download page for each system", () => {
    expect(tailscaleAppPath("darwin", {})).toBe("/Applications/Tailscale.app");
    expect(tailscaleAppPath("win32", { ProgramFiles: "D:\\Apps" })).toBe(
      "D:\\Apps\\Tailscale\\tailscale-ipn.exe",
    );
    expect(tailscaleDownloadUrl("darwin")).toBe("https://tailscale.com/download/mac");
    expect(tailscaleDownloadUrl("win32")).toBe("https://tailscale.com/download/windows");
  });

  it("reports Tailscale connected exactly when this computer has a Tailscale address", () => {
    const wifiOnly = listRemoteNetworkInterfaces({ en0: [entry("192.168.2.29")] });
    expect(readTailscaleStatus({ installed: false, interfaces: wifiOnly })).toEqual({
      installed: false,
      address: null,
    });
    expect(readTailscaleStatus({ installed: true, interfaces: wifiOnly })).toEqual({
      installed: true,
      address: null,
    });
    const withTailscale = listRemoteNetworkInterfaces({
      en0: [entry("192.168.2.29")],
      utun4: [entry("100.101.4.7")],
    });
    // An address proves Tailscale runs here even where the app path is unusual.
    expect(readTailscaleStatus({ installed: false, interfaces: withTailscale })).toEqual({
      installed: true,
      address: "100.101.4.7",
    });
  });
});
