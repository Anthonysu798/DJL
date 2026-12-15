import { describe, expect, it } from "vitest";

import { readMachinePhonePairing } from "./phonePairings";

const connection = { localPort: 4100, token: "owner-token" };

function fakeMachine(answers: Record<string, unknown>) {
  const calls: Array<{ url: string; method: string; authorization: string | null }> = [];
  const fetch = async (url: string, init: RequestInit) => {
    const method = JSON.parse(String(init.body)).method as string;
    calls.push({
      url,
      method,
      authorization: new Headers(init.headers).get("authorization"),
    });
    // The owner route answers { result } (see machineRoutes.ts).
    return new Response(JSON.stringify({ result: answers[method] }), { status: 200 });
  };
  return { fetch, calls };
}

const capabilities = { machineName: "DJL VPS" };

describe("reading a machine's phone pairing through its tunnel", () => {
  it("returns a live code with the machine's name, using the owner token", async () => {
    const machine = fakeMachine({
      "machine.capabilities": capabilities,
      "machine.phonePairing": {
        status: "waiting",
        pairingCode: "ABCD-2345",
        pairingExpiresAt: 1_000_000,
      },
    });
    const result = await readMachinePhonePairing("srv-1", connection, {
      fetch: machine.fetch,
      now: () => 0,
    });
    expect(result).toEqual({
      serverId: "srv-1",
      machineName: "DJL VPS",
      pairingCode: "ABCD-2345",
      pairingExpiresAt: 1_000_000,
    });
    expect(machine.calls.every((call) => call.authorization === "Bearer owner-token")).toBe(true);
    expect(machine.calls[0]!.url).toBe("http://127.0.0.1:4100/api/machine/owner");
    expect(machine.calls.map((call) => call.method)).not.toContain("machine.phonePairing.refresh");
  });

  it("renews a code that is about to expire while no phone is paired", async () => {
    const machine = fakeMachine({
      "machine.capabilities": capabilities,
      "machine.phonePairing": {
        status: "waiting",
        pairingCode: "OLD1-2345",
        pairingExpiresAt: 30_000,
      },
      "machine.phonePairing.refresh": {
        status: "waiting",
        pairingCode: "NEW1-2345",
        pairingExpiresAt: 300_000,
      },
    });
    const result = await readMachinePhonePairing("srv-1", connection, {
      fetch: machine.fetch,
      now: () => 0,
    });
    expect(result?.pairingCode).toBe("NEW1-2345");
  });

  it("never restarts the gateway of a machine a phone is paired with", async () => {
    // A renewal restarts the machine's phone gateway, which would drop that phone.
    const machine = fakeMachine({
      "machine.capabilities": capabilities,
      "machine.phonePairing": {
        status: "paired",
        pairingCode: "OLD1-2345",
        pairingExpiresAt: 30_000,
      },
    });
    expect(
      await readMachinePhonePairing("srv-1", connection, { fetch: machine.fetch, now: () => 0 }),
    ).toBeNull();
    expect(machine.calls.map((call) => call.method)).not.toContain("machine.phonePairing.refresh");
  });

  it("offers nothing when the machine runs no phone gateway", async () => {
    const machine = fakeMachine({
      "machine.capabilities": capabilities,
      "machine.phonePairing": { status: "off", pairingCode: null, pairingExpiresAt: null },
    });
    expect(
      await readMachinePhonePairing("srv-1", connection, { fetch: machine.fetch, now: () => 0 }),
    ).toBeNull();
  });
});
