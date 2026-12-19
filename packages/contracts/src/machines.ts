// FILE: machines.ts
// Purpose: Schemas for remote DJL machines: a DJL backend running on another computer (a VPS,
//          a Mac mini, a dev box) that this desktop and the phone connect to, plus the access
//          links and per-device tokens that let them in, and the SSH install of DJL on a host.
// Layer: Contracts

import { Schema } from "effect";

import { TrimmedNonEmptyString } from "./baseSchemas";
import { ServerId } from "./servers";

export const MACHINE_WS_METHODS = {
  /** What the connected machine is and what it can do (any backend). */
  hostCapabilities: "machine.capabilities",
  /** The machine's phone gateway: pairing code and paired phone (serve mode only). */
  phonePairing: "machine.phonePairing",
  /** Starts a fresh phone pairing code on the machine's gateway. */
  phonePairingRefresh: "machine.phonePairing.refresh",
  /** Addresses other devices could reach this machine at, Tailscale first. */
  accessAddresses: "machine.access.addresses",
  /** Creates a one-time access link for another desktop. Owner only. */
  accessCreateLink: "machine.access.createLink",
  /** Unused links plus paired devices. Owner only. */
  accessList: "machine.access.list",
  accessRevokeLink: "machine.access.revokeLink",
  accessRevokeDevice: "machine.access.revokeDevice",
  /** SSH install and tunnel, always run by this desktop's own local backend. */
  sshInspect: "machine.ssh.inspect",
  sshInstall: "machine.ssh.install",
  sshConnect: "machine.ssh.connect",
  sshDisconnect: "machine.ssh.disconnect",
  sshStop: "machine.ssh.stop",
  sshLogs: "machine.ssh.logs",
  sshUninstall: "machine.ssh.uninstall",
  /** Node.js, npm, git and the agent CLIs on the host, as DJL's server sees them. */
  sshTools: "machine.ssh.tools",
  sshToolsInstall: "machine.ssh.tools.install",
  /** "Take control": a KasmVNC desktop on the host, reached only through the SSH tunnel. */
  sshDesktopInspect: "machine.ssh.desktop.inspect",
  sshDesktopInstall: "machine.ssh.desktop.install",
  sshDesktopStart: "machine.ssh.desktop.start",
  sshDesktopLock: "machine.ssh.desktop.lock",
  sshDesktopStop: "machine.ssh.desktop.stop",
  sshDesktopRemove: "machine.ssh.desktop.remove",
  /** Setup jobs running on SSH servers; they outlive the app. */
  sshJobs: "machine.ssh.jobs",
  sshJobAck: "machine.ssh.jobs.ack",
  /** Pairing codes of this desktop's connected SSH machines, for a phone paired with it. */
  sshPhonePairings: "machine.ssh.phonePairings",
} as const;

export const MachineOs = Schema.Literals(["darwin", "linux", "win32", "other"]);
export type MachineOs = typeof MachineOs.Type;

export const MachineHostCapabilities = Schema.Struct({
  /** The name phones and other desktops show for this machine. */
  machineName: TrimmedNonEmptyString,
  hostname: Schema.String,
  os: MachineOs,
  arch: Schema.String,
  version: Schema.String,
  /** Started with `djl serve`: no desktop window on this machine. */
  serveMode: Schema.Boolean,
  /** No display to open a browser or show apps on. */
  headless: Schema.Boolean,
  computerUse: Schema.Boolean,
  dictation: Schema.Boolean,
  localModels: Schema.Boolean,
  /** The phone gateway runs here, so a phone can pair with this machine directly. */
  phoneGateway: Schema.Boolean,
});
export type MachineHostCapabilities = typeof MachineHostCapabilities.Type;

export const MachinePhonePairingStatus = Schema.Literals([
  "off",
  "starting",
  "waiting",
  "paired",
  "error",
]);
export type MachinePhonePairingStatus = typeof MachinePhonePairingStatus.Type;

export const MachinePhonePairing = Schema.Struct({
  status: MachinePhonePairingStatus,
  pairingCode: Schema.NullOr(Schema.String),
  /** Epoch milliseconds. */
  pairingExpiresAt: Schema.NullOr(Schema.Number),
  phoneName: Schema.NullOr(Schema.String),
  message: Schema.NullOr(Schema.String),
});
export type MachinePhonePairing = typeof MachinePhonePairing.Type;

export const MachineAccessAddressKind = Schema.Literals(["tailscale", "lan", "loopback", "public"]);
export type MachineAccessAddressKind = typeof MachineAccessAddressKind.Type;

export const MachineAccessAddress = Schema.Struct({
  address: TrimmedNonEmptyString,
  kind: MachineAccessAddressKind,
  interfaceName: Schema.NullOr(Schema.String),
});
export type MachineAccessAddress = typeof MachineAccessAddress.Type;

export const MachineAccessAddressesResult = Schema.Struct({
  /** The port the machine listens on; another device must reach it at address:port. */
  port: Schema.Number,
  /** False when the machine only listens on loopback, so no address works from elsewhere. */
  reachable: Schema.Boolean,
  addresses: Schema.Array(MachineAccessAddress),
});
export type MachineAccessAddressesResult = typeof MachineAccessAddressesResult.Type;

export const MachineAccessCreateLinkInput = Schema.Struct({
  address: TrimmedNonEmptyString,
  label: Schema.optionalKey(TrimmedNonEmptyString.check(Schema.isMaxLength(64))),
});
export type MachineAccessCreateLinkInput = typeof MachineAccessCreateLinkInput.Type;

export const MachineAccessLinkCreated = Schema.Struct({
  id: TrimmedNonEmptyString,
  /** `djl://machine?…`: paste it in Settings › Machines › Add machine on the other desktop. */
  link: TrimmedNonEmptyString,
  expiresAt: Schema.Number,
});
export type MachineAccessLinkCreated = typeof MachineAccessLinkCreated.Type;

export const MachineAccessLink = Schema.Struct({
  id: TrimmedNonEmptyString,
  label: Schema.NullOr(Schema.String),
  createdAt: Schema.Number,
  expiresAt: Schema.Number,
});
export type MachineAccessLink = typeof MachineAccessLink.Type;

export const MachineAccessDevice = Schema.Struct({
  id: TrimmedNonEmptyString,
  label: Schema.String,
  createdAt: Schema.Number,
  lastSeenAt: Schema.NullOr(Schema.Number),
});
export type MachineAccessDevice = typeof MachineAccessDevice.Type;

export const MachineAccessListResult = Schema.Struct({
  links: Schema.Array(MachineAccessLink),
  devices: Schema.Array(MachineAccessDevice),
});
export type MachineAccessListResult = typeof MachineAccessListResult.Type;

export const MachineAccessByIdInput = Schema.Struct({ id: TrimmedNonEmptyString });
export type MachineAccessByIdInput = typeof MachineAccessByIdInput.Type;

/** Body of `POST /api/machine/claim`: trades a one-time link code for a device token. */
export const MachineClaimInput = Schema.Struct({
  code: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString.check(Schema.isMaxLength(64)),
});
export type MachineClaimInput = typeof MachineClaimInput.Type;

export const MachineClaimResult = Schema.Struct({
  deviceId: TrimmedNonEmptyString,
  /** Long-lived and revocable; sent as `?token=` like the owner token. */
  token: TrimmedNonEmptyString,
  machineName: TrimmedNonEmptyString,
  version: Schema.String,
});
export type MachineClaimResult = typeof MachineClaimResult.Type;

export const MachineEmptyInput = Schema.Struct({});
export type MachineEmptyInput = typeof MachineEmptyInput.Type;

// SSH install of DJL on a saved server (Settings › Servers), run by the local backend.

export const MachineSshByServerInput = Schema.Struct({ serverId: ServerId });
export type MachineSshByServerInput = typeof MachineSshByServerInput.Type;

export const MachineSshInspectResult = Schema.Struct({
  os: Schema.String,
  arch: Schema.String,
  supported: Schema.Boolean,
  /** The DJL version installed on the host, or null. */
  installedVersion: Schema.NullOr(Schema.String),
  running: Schema.Boolean,
  /** The version this desktop would install. */
  bundledVersion: Schema.String,
  message: Schema.NullOr(Schema.String),
});
export type MachineSshInspectResult = typeof MachineSshInspectResult.Type;

export const MachineSshInstallResult = Schema.Struct({
  version: Schema.String,
  remotePort: Schema.Number,
});
export type MachineSshInstallResult = typeof MachineSshInstallResult.Type;

export const MachineSshConnectResult = Schema.Struct({
  /** Loopback port on this computer that forwards to the machine's backend. */
  localPort: Schema.Number,
  /** The machine's owner token, read over SSH. */
  token: TrimmedNonEmptyString,
  version: Schema.String,
});
export type MachineSshConnectResult = typeof MachineSshConnectResult.Type;

export const MachineSshPhonePairing = Schema.Struct({
  serverId: TrimmedNonEmptyString,
  /** The name the machine gives itself (and phones show). */
  machineName: TrimmedNonEmptyString,
  pairingCode: TrimmedNonEmptyString,
  /** Epoch milliseconds. */
  pairingExpiresAt: Schema.Number,
});
export type MachineSshPhonePairing = typeof MachineSshPhonePairing.Type;

export const MachineSshPhonePairingsResult = Schema.Struct({
  machines: Schema.Array(MachineSshPhonePairing),
});
export type MachineSshPhonePairingsResult = typeof MachineSshPhonePairingsResult.Type;

export const MachineSshLogsResult = Schema.Struct({ text: Schema.String });
export type MachineSshLogsResult = typeof MachineSshLogsResult.Type;

export const MachineSshToolId = Schema.Literals(["node", "git", "claude", "codex"]);
export type MachineSshToolId = typeof MachineSshToolId.Type;

export const MachineSshToolsInstallInput = Schema.Struct({
  serverId: ServerId,
  tools: Schema.Array(MachineSshToolId),
});
export type MachineSshToolsInstallInput = typeof MachineSshToolsInstallInput.Type;

export const MachineSshToolsResult = Schema.Struct({
  /** Versions, or null when missing. */
  node: Schema.NullOr(Schema.String),
  npm: Schema.NullOr(Schema.String),
  git: Schema.NullOr(Schema.String),
  claude: Schema.NullOr(Schema.String),
  codex: Schema.NullOr(Schema.String),
  /** root, passwordless sudo, sudo with a password, or none: git installs need the first two. */
  sudo: Schema.Literals(["root", "nopasswd", "password", "none"]),
  freeMb: Schema.NullOr(Schema.Number),
  /** Tools an install left out because they need a password (git without sudo). */
  skipped: Schema.Array(MachineSshToolId),
});
export type MachineSshToolsResult = typeof MachineSshToolsResult.Type;

export const MachineSshDesktopInspectResult = Schema.Struct({
  prettyName: Schema.String,
  arch: Schema.String,
  sudo: Schema.Literals(["root", "nopasswd", "password", "none"]),
  memMb: Schema.NullOr(Schema.Number),
  freeMb: Schema.NullOr(Schema.Number),
  /** KasmVNC's version when installed with DJL's helper, else null. */
  installedVersion: Schema.NullOr(Schema.String),
  /** The KasmVNC version an install puts there. */
  pinnedVersion: Schema.String,
  /** Why it can't be installed here, or null. */
  unsupportedReason: Schema.NullOr(Schema.String),
});
export type MachineSshDesktopInspectResult = typeof MachineSshDesktopInspectResult.Type;

export const MachineSshDesktopSudoInput = Schema.Struct({
  serverId: ServerId,
  /** Only when the SSH user's sudo asks for a password. Sent to sudo on stdin, never kept. */
  sudoPassword: Schema.optional(Schema.String.check(Schema.isMaxLength(512))),
});
export type MachineSshDesktopSudoInput = typeof MachineSshDesktopSudoInput.Type;

export const MachineSshDesktopStartResult = Schema.Struct({
  /** 127.0.0.1 port on this computer, tunnelled to the desktop. */
  localPort: Schema.Number,
  /** Basic-auth login for this session; the password is replaced when the viewer closes. */
  username: Schema.String,
  password: Schema.String,
});
export type MachineSshDesktopStartResult = typeof MachineSshDesktopStartResult.Type;

export const MachineSshJobKind = Schema.Literals(["install", "tools", "desktop"]);
export type MachineSshJobKind = typeof MachineSshJobKind.Type;

export const MachineSshJob = Schema.Struct({
  id: Schema.String,
  serverId: Schema.String,
  serverName: Schema.String,
  kind: MachineSshJobKind,
  state: Schema.Literals(["running", "succeeded", "failed"]),
  /** The last step the job reported, e.g. "packages". */
  step: Schema.NullOr(Schema.String),
  message: Schema.NullOr(Schema.String),
  startedAt: Schema.Number,
  finishedAt: Schema.NullOr(Schema.Number),
  /** Nobody in this app session waits for it (it ran on while DJL was closed). */
  unattended: Schema.Boolean,
  /** The user was told how it ended. */
  notified: Schema.Boolean,
});
export type MachineSshJob = typeof MachineSshJob.Type;

export const MachineSshJobsResult = Schema.Struct({ jobs: Schema.Array(MachineSshJob) });
export type MachineSshJobsResult = typeof MachineSshJobsResult.Type;

export const MachineSshJobAckInput = Schema.Struct({ id: Schema.String });
export type MachineSshJobAckInput = typeof MachineSshJobAckInput.Type;

// Access link encoding: djl://machine?v=1&endpoint=<http(s) base>&code=<one-time>&name=<name>

export const MACHINE_LINK_PREFIX = "djl://machine?";

export interface MachineAccessLinkPayload {
  /** Base HTTP URL of the machine, for example http://100.64.1.2:3773. */
  readonly endpoint: string;
  readonly code: string;
  readonly name: string;
}

export function encodeMachineAccessLink(payload: MachineAccessLinkPayload): string {
  const params = new URLSearchParams({
    v: "1",
    endpoint: payload.endpoint,
    code: payload.code,
    name: payload.name,
  });
  return `${MACHINE_LINK_PREFIX}${params.toString()}`;
}

export function decodeMachineAccessLink(raw: string): MachineAccessLinkPayload | null {
  const text = raw.trim();
  if (!text.startsWith(MACHINE_LINK_PREFIX)) return null;
  const params = new URLSearchParams(text.slice(MACHINE_LINK_PREFIX.length));
  if (params.get("v") !== "1") return null;
  const endpoint = params.get("endpoint")?.trim() ?? "";
  const code = params.get("code")?.trim() ?? "";
  const name = params.get("name")?.trim() ?? "";
  if (!endpoint || !code) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  return { endpoint: url.origin, code, name: name || url.hostname };
}

// Desktop-side machine registry (Electron main owns it; exposed on DesktopBridge.machines).

export type DesktopMachineKind = "local" | "ssh" | "link";
export type DesktopMachineStatus = "connected" | "connecting" | "offline" | "installing" | "error";

export interface DesktopMachine {
  readonly id: string;
  readonly name: string;
  readonly kind: DesktopMachineKind;
  /** The saved server (Settings › Servers) an SSH machine was installed on. */
  readonly serverId: string | null;
  /** Base HTTP URL of a link machine. */
  readonly endpoint: string | null;
  readonly version: string | null;
  readonly status: DesktopMachineStatus;
  readonly message: string | null;
}

export interface DesktopMachinesState {
  /** "local" for this computer. */
  readonly activeId: string;
  readonly machines: ReadonlyArray<DesktopMachine>;
}

export interface DesktopMachineSshServer {
  readonly id: string;
  readonly name: string;
  readonly host: string;
  readonly username: string;
}
