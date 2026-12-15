import { describe, expect, it } from "vitest";

import { classifyAddress, serveBindRefusal } from "./addressKind";

describe("classifyAddress", () => {
  it.each([
    ["127.0.0.1", "loopback"],
    ["localhost", "loopback"],
    ["::1", "loopback"],
    ["[::1]", "loopback"],
    ["10.1.2.3", "lan"],
    ["172.16.0.1", "lan"],
    ["172.31.255.255", "lan"],
    ["192.168.1.20", "lan"],
    ["fd12:3456::1", "lan"],
    ["100.64.0.1", "tailscale"],
    ["100.127.255.254", "tailscale"],
    ["fd7a:115c:a1e0::1", "tailscale"],
    ["::ffff:192.168.1.2", "lan"],
    ["172.32.0.1", "public"],
    ["100.128.0.1", "public"],
    ["8.8.8.8", "public"],
    ["0.0.0.0", "public"],
    ["::", "public"],
    ["2001:db8::1", "public"],
  ] as const)("%s is %s", (address, kind) => {
    expect(classifyAddress(address)).toBe(kind);
  });

  it("does not guess at host names", () => {
    expect(classifyAddress("box.tailnet.ts.net")).toBeNull();
  });
});

describe("serveBindRefusal", () => {
  it("allows loopback, LAN and Tailscale without a flag", () => {
    for (const host of [
      "127.0.0.1",
      "localhost",
      "192.168.1.5",
      "100.100.1.1",
      "fd7a:115c:a1e0::5",
    ])
      expect(serveBindRefusal(host, false)).toBeNull();
  });

  it("refuses public addresses, wildcards and host names unless --allow-public", () => {
    for (const host of ["0.0.0.0", "::", "8.8.8.8", "example.com"]) {
      expect(serveBindRefusal(host, false)).toMatch(/--allow-public/);
      expect(serveBindRefusal(host, true)).toBeNull();
    }
  });
});
