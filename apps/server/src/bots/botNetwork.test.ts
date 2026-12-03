import { describe, expect, it } from "vitest";

import { isNonPublicAddress, makeGuardedLookup } from "./botNetwork";

describe("bot link network guard", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "198.18.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fd00::1",
    "fe80::1",
    "fec0::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::7f00:1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "2001:0:4136:e378::1",
  ])("blocks %s", (address) => {
    expect(isNonPublicAddress(address)).toBe(true);
  });

  it.each(["93.184.216.34", "185.199.108.133", "2606:50c0:8000::154"])("allows %s", (address) => {
    expect(isNonPublicAddress(address)).toBe(false);
  });

  it("the connect-time lookup refuses a name that now points at the local network", async () => {
    const lookup = makeGuardedLookup(async () => [{ address: "192.168.1.10", family: 4 }]);
    const result = await new Promise<{ error: Error | null; address?: string }>((resolve) =>
      lookup("rebind.example", {}, (error, address) =>
        resolve({ error, address: String(address) }),
      ),
    );
    expect(result.error).toBeInstanceOf(Error);
  });

  it("the connect-time lookup returns a checked public address", async () => {
    const lookup = makeGuardedLookup(async () => [{ address: "93.184.216.34", family: 4 }]);
    const result = await new Promise<{ error: Error | null; address?: string; family?: number }>(
      (resolve) =>
        lookup("example.com", {}, (error, address, family) =>
          resolve({ error, address: String(address), family: Number(family) }),
        ),
    );
    expect(result).toEqual({ error: null, address: "93.184.216.34", family: 4 });
  });
});
