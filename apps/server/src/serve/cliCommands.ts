// FILE: cliCommands.ts
// Purpose: `djl pair …` and `djl account …`, run from the machine's own shell. `pair` talks to
//          the running `djl serve` over loopback with the owner token from <baseDir>/serve;
//          `account add` runs the provider's own login in this terminal.
// Layer: Server CLI support

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import {
  DEFAULT_SERVER_SETTINGS,
  MACHINE_WS_METHODS,
  ServerSettings,
  type MachineAccessAddressesResult,
  type MachineAccessLinkCreated,
  type MachineAccessListResult,
  type MachinePhonePairing,
} from "@djl/contracts";
import { Schema } from "effect";

import { buildHarnessInvocation, probeHarnessAccount } from "../harnesses/accounts";
import { MACHINE_OWNER_ROUTE_PATH } from "../machineAccess/machineRoutes";
import { formatHostForUrl, isWildcardHost } from "../startupAccess";
import { readOwnerToken, readReadyFile } from "./serveFiles";

type Print = (line: string) => void;

export class CliCommandError extends Error {
  override readonly name = "CliCommandError";
}

async function callServe<A>(baseDir: string, method: string, params: unknown = {}): Promise<A> {
  const ready = readReadyFile(baseDir);
  const token = readOwnerToken(baseDir);
  if (!ready || !token) {
    throw new CliCommandError(
      `DJL serve is not running for ${baseDir}. Start it with \`djl serve\` (add --home-dir if you used one).`,
    );
  }
  const host = !ready.host || isWildcardHost(ready.host) ? "127.0.0.1" : ready.host;
  let response: Response;
  try {
    response = await fetch(
      `http://${formatHostForUrl(host)}:${ready.port}${MACHINE_OWNER_ROUTE_PATH}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ method, params }),
      },
    );
  } catch {
    throw new CliCommandError(
      `Could not reach DJL serve on port ${ready.port}. Is it still running? (pid ${ready.pid})`,
    );
  }
  const body = (await response.json().catch(() => null)) as {
    result?: A;
    error?: string;
  } | null;
  if (!response.ok || !body || body.error) {
    throw new CliCommandError(body?.error ?? `DJL serve answered ${response.status}.`);
  }
  return body.result as A;
}

function formatTime(epochMs: number | null): string {
  return epochMs === null ? "never" : new Date(epochMs).toLocaleString();
}

export async function runPairLink(input: {
  readonly baseDir: string;
  readonly address: string | undefined;
  readonly label: string | undefined;
  readonly print: Print;
}): Promise<void> {
  let address = input.address?.trim();
  if (!address) {
    const found = await callServe<MachineAccessAddressesResult>(
      input.baseDir,
      MACHINE_WS_METHODS.accessAddresses,
    );
    if (!found.reachable) {
      input.print(
        "Note: DJL serve listens on loopback only, so other devices need an SSH tunnel. Restart it with --bind <tailscale or LAN address> to share it directly.",
      );
    }
    address = (found.addresses.find((entry) => entry.kind !== "loopback") ?? found.addresses[0])
      ?.address;
    if (!address) throw new CliCommandError("No address to share. Pass --address.");
  }
  const created = await callServe<MachineAccessLinkCreated>(
    input.baseDir,
    MACHINE_WS_METHODS.accessCreateLink,
    { address, ...(input.label ? { label: input.label } : {}) },
  );
  input.print(created.link);
  input.print("");
  input.print(
    `Paste it in DJL › Settings › Machines › Add machine on the other computer. It works once, until ${formatTime(created.expiresAt)}.`,
  );
}

export async function runPairMobile(input: { readonly baseDir: string; readonly print: Print }) {
  const pairing = await callServe<MachinePhonePairing>(
    input.baseDir,
    MACHINE_WS_METHODS.phonePairing,
  );
  if (pairing.status === "off") {
    input.print("The phone gateway is off (DJL serve was started with --no-pairing).");
    return;
  }
  if (pairing.status === "paired") {
    input.print(`A phone is paired${pairing.phoneName ? ` (${pairing.phoneName})` : ""}.`);
  }
  if (pairing.pairingCode) {
    input.print(`Pairing code: ${pairing.pairingCode}`);
    input.print(
      `Enter it in the DJL phone app (Add computer). Valid until ${formatTime(pairing.pairingExpiresAt)}.`,
    );
    return;
  }
  input.print(
    pairing.message ?? `The phone gateway is ${pairing.status}; try again in a few seconds.`,
  );
}

export async function runPairDevices(input: { readonly baseDir: string; readonly print: Print }) {
  const list = await callServe<MachineAccessListResult>(
    input.baseDir,
    MACHINE_WS_METHODS.accessList,
  );
  if (list.devices.length === 0 && list.links.length === 0) {
    input.print("No devices and no unused links.");
    return;
  }
  for (const device of list.devices) {
    input.print(
      `device  ${device.id}  ${device.label}  added ${formatTime(device.createdAt)}  last seen ${formatTime(device.lastSeenAt)}`,
    );
  }
  for (const link of list.links) {
    input.print(
      `link    ${link.id}  ${link.label ?? "(no label)"}  expires ${formatTime(link.expiresAt)}`,
    );
  }
}

export async function runPairRevoke(input: {
  readonly baseDir: string;
  readonly id: string;
  readonly print: Print;
}) {
  const list = await callServe<MachineAccessListResult>(
    input.baseDir,
    MACHINE_WS_METHODS.accessList,
  );
  if (list.devices.some((device) => device.id === input.id)) {
    await callServe(input.baseDir, MACHINE_WS_METHODS.accessRevokeDevice, { id: input.id });
    input.print(`Revoked device ${input.id}. Its connections are closed.`);
    return;
  }
  if (list.links.some((link) => link.id === input.id)) {
    await callServe(input.baseDir, MACHINE_WS_METHODS.accessRevokeLink, { id: input.id });
    input.print(`Revoked link ${input.id}.`);
    return;
  }
  throw new CliCommandError(`No device or link with id ${input.id}. See \`djl pair devices\`.`);
}

/** The server's saved settings (binary paths, Codex home, extra accounts), else defaults. */
export function readSavedSettings(baseDir: string): ServerSettings {
  try {
    const raw = fs.readFileSync(path.join(baseDir, "userdata", "settings.json"), "utf8");
    const decoded = Schema.decodeUnknownExit(ServerSettings)(JSON.parse(raw) as unknown);
    if (decoded._tag === "Success") return decoded.value;
  } catch {
    // Missing or unreadable: the defaults are what the server would use too.
  }
  return DEFAULT_SERVER_SETTINGS;
}

export const ACCOUNT_AGENTS = { claude: "claudeAgent", codex: "codex" } as const;
export type AccountAgent = keyof typeof ACCOUNT_AGENTS;

/** The provider's own login command for `djl account add`; Codex always uses its device code. */
export function accountLoginCommand(agent: AccountAgent, settings: ServerSettings) {
  const invocation = buildHarnessInvocation(ACCOUNT_AGENTS[agent], settings);
  const loginArgs =
    agent === "codex" && !invocation.loginArgs.includes("--device-auth")
      ? [...invocation.loginArgs, "--device-auth"]
      : invocation.loginArgs;
  return {
    binary: invocation.binary,
    args: [...invocation.prefixArgs, ...loginArgs],
    env: invocation.env,
  };
}

export async function runAccountAdd(input: {
  readonly baseDir: string;
  readonly agent: AccountAgent;
  readonly print: Print;
}): Promise<number> {
  const command = accountLoginCommand(input.agent, readSavedSettings(input.baseDir));
  input.print(`Running: ${[command.binary, ...command.args].join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(command.binary, command.args, { env: command.env, stdio: "inherit" });
    child.on("error", (error) =>
      reject(
        new CliCommandError(
          (error as NodeJS.ErrnoException).code === "ENOENT"
            ? `${command.binary} is not installed on this machine.`
            : error.message,
        ),
      ),
    );
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

export async function runAccountList(input: { readonly baseDir: string; readonly print: Print }) {
  const settings = readSavedSettings(input.baseDir);
  for (const [agent, harness] of Object.entries(ACCOUNT_AGENTS)) {
    const account = await probeHarnessAccount(harness, settings);
    const status =
      account.status === "ready"
        ? "signed in"
        : account.status === "required"
          ? "not signed in"
          : account.status;
    input.print(`${agent.padEnd(8)}${status}${account.version ? `  (${account.version})` : ""}`);
  }
}
