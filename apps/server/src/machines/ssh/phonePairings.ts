// FILE: phonePairings.ts
// Purpose: Reads a connected SSH machine's phone pairing code through its tunnel, with the owner
//          token this desktop already holds, so a phone paired with this desktop can add the
//          machine in one tap instead of typing the code. A code about to expire is renewed,
//          but only while no phone is paired: a renewal restarts the machine's phone gateway.
// Layer: Machines SSH service helper

import {
  MACHINE_WS_METHODS,
  type MachineHostCapabilities,
  type MachinePhonePairing,
  type MachineSshPhonePairing,
} from "@djl/contracts";

const OWNER_ROUTE = "/api/machine/owner";
/** A code with less time left than this is renewed first, so the phone has time to use it. */
const MIN_CODE_LIFETIME_MS = 90_000;
const REQUEST_TIMEOUT_MS = 8_000;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

async function callOwner<A>(
  connection: { readonly localPort: number; readonly token: string },
  method: string,
  fetchImpl: Fetch,
): Promise<A> {
  const response = await fetchImpl(`http://127.0.0.1:${connection.localPort}${OWNER_ROUTE}`, {
    method: "POST",
    headers: { authorization: `Bearer ${connection.token}`, "content-type": "application/json" },
    body: JSON.stringify({ method }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as {
    result?: A;
    error?: string;
  } | null;
  if (!response.ok || !body || body.error || body.result === undefined)
    throw new Error(body?.error ?? `The machine answered ${response.status}.`);
  return body.result;
}

export async function readMachinePhonePairing(
  serverId: string,
  connection: { readonly localPort: number; readonly token: string },
  options: { readonly fetch?: Fetch; readonly now?: () => number } = {},
): Promise<MachineSshPhonePairing | null> {
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const capabilities = await callOwner<MachineHostCapabilities>(
    connection,
    MACHINE_WS_METHODS.hostCapabilities,
    fetchImpl,
  );
  let pairing = await callOwner<MachinePhonePairing>(
    connection,
    MACHINE_WS_METHODS.phonePairing,
    fetchImpl,
  );
  if (pairing.status === "off" || pairing.status === "error") return null;
  const expiring =
    pairing.pairingCode === null ||
    pairing.pairingExpiresAt === null ||
    pairing.pairingExpiresAt - now() < MIN_CODE_LIFETIME_MS;
  if (expiring) {
    // A renewal restarts the machine's phone gateway, which would drop a phone paired with it
    // now; that machine is offered again once it has a fresh code of its own.
    if (pairing.status === "paired") return null;
    pairing = await callOwner<MachinePhonePairing>(
      connection,
      MACHINE_WS_METHODS.phonePairingRefresh,
      fetchImpl,
    );
  }
  if (!pairing.pairingCode || pairing.pairingExpiresAt === null) return null;
  return {
    serverId,
    machineName: capabilities.machineName,
    pairingCode: pairing.pairingCode,
    pairingExpiresAt: pairing.pairingExpiresAt,
  };
}
