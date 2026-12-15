// FILE: gateway.ts
// Purpose: Runs the phone gateway (apps/remote-gateway) next to `djl serve`, so a phone pairs
//          with this machine through the relay. Reads the child's DJL_GATEWAY_EVENT lines into
//          machine.phonePairing state, restarts it with backoff when it dies, and renews an
//          expired pairing code. Pairing codes are never logged.
// Layer: Server process supervision

import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { BUILT_IN_PLUGINS, BUILT_IN_SKILLS, type MachinePhonePairing } from "@djl/contracts";

import { formatHostForUrl, isWildcardHost } from "../startupAccess";
import { writePrivateFileAtomically } from "./serveFiles";
import type { PhoneGatewayHandle } from "./serveRuntime";

export const GATEWAY_EVENT_PREFIX = "DJL_GATEWAY_EVENT ";
export const DEFAULT_RELAY_URL = "wss://api.slcor.com/relay";
const GATEWAY_ENTRY = path.join("remote-gateway", "bin", "serve-child.js");
const RESTART_BACKOFF_MS = [1_000, 2_000, 5_000, 10_000, 30_000, 60_000];
const STOP_TIMEOUT_MS = 5_000;

export type GatewayEvent =
  | {
      readonly type: "pairing";
      readonly pairingCode: string | null;
      readonly expiresAt: number;
      readonly displayName: string | null;
    }
  | {
      readonly type: "status";
      readonly state: string | null;
      readonly connectionStatus: string | null;
      readonly lastError: string | null;
      readonly phonePaired: boolean;
      readonly phoneConnected: boolean;
      readonly deviceKind: string | null;
    };

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** One stdout line from serve-child.js, or null for any other output. */
export function parseGatewayEventLine(line: string): GatewayEvent | null {
  if (!line.startsWith(GATEWAY_EVENT_PREFIX)) return null;
  let value: unknown;
  try {
    value = JSON.parse(line.slice(GATEWAY_EVENT_PREFIX.length));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.type === "pairing") {
    if (typeof record.expiresAt !== "number" || !Number.isFinite(record.expiresAt)) return null;
    return {
      type: "pairing",
      pairingCode: text(record.pairingCode),
      expiresAt: record.expiresAt,
      displayName: text(record.displayName),
    };
  }
  if (record.type === "status") {
    return {
      type: "status",
      state: text(record.state),
      connectionStatus: text(record.connectionStatus),
      lastError: text(record.lastError),
      phonePaired: record.phonePaired === true,
      phoneConnected: record.phoneConnected === true,
      deviceKind: text(record.deviceKind),
    };
  }
  return null;
}

export const PHONE_PAIRING_STARTING: MachinePhonePairing = {
  status: "starting",
  pairingCode: null,
  pairingExpiresAt: null,
  phoneName: null,
  message: null,
};

export function reducePhonePairing(
  state: MachinePhonePairing,
  event: GatewayEvent,
): MachinePhonePairing {
  if (event.type === "pairing") {
    return {
      ...state,
      status: state.status === "paired" ? "paired" : "waiting",
      pairingCode: event.pairingCode,
      pairingExpiresAt: event.expiresAt,
      message: null,
    };
  }
  if (event.state === "error") {
    return { ...state, status: "error", message: event.lastError ?? "The phone gateway failed." };
  }
  if (event.phoneConnected) {
    return {
      ...state,
      status: "paired",
      phoneName: event.deviceKind ?? "Phone",
      message: event.lastError,
    };
  }
  const status = state.pairingCode ? "waiting" : "starting";
  return { ...state, status, phoneName: null, message: event.lastError };
}

/** serve-child.js: from the Linux bundle when DJL_BUNDLE_ROOT is set, else from the repo. */
export function resolveGatewayEntry(input: {
  readonly env?: NodeJS.ProcessEnv;
  readonly moduleDir?: string;
  readonly exists?: (file: string) => boolean;
}): string | null {
  const env = input.env ?? process.env;
  const exists = input.exists ?? fs.existsSync;
  const bundleRoot = env.DJL_BUNDLE_ROOT?.trim();
  if (bundleRoot) {
    const candidate = path.join(bundleRoot, GATEWAY_ENTRY);
    return exists(candidate) ? candidate : null;
  }
  // apps/server/src/serve (source) or apps/server/dist (built): walk up to apps/.
  let dir = input.moduleDir ?? import.meta.dirname;
  for (let depth = 0; depth < 5; depth += 1) {
    const candidate = path.join(dir, GATEWAY_ENTRY);
    if (exists(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function resolveRelayUrl(flag: string | undefined, env: NodeJS.ProcessEnv): string {
  return (
    env.DJL_REMOTE_RELAY_URL?.trim() || env.DJL_RELAY?.trim() || flag?.trim() || DEFAULT_RELAY_URL
  );
}

export function buildGatewayEnv(input: {
  readonly baseEnv: NodeJS.ProcessEnv;
  readonly host: string | undefined;
  readonly port: number;
  readonly ownerToken: string;
  readonly relayUrl: string;
  readonly baseDir: string;
  readonly machineName: string;
  readonly version: string;
  readonly composerBuiltInsFile: string | null;
}): NodeJS.ProcessEnv {
  const host = !input.host || isWildcardHost(input.host) ? "127.0.0.1" : input.host;
  const stateDir = path.join(input.baseDir, "remote");
  return {
    ...input.baseEnv,
    DJL_ELECTRON_BACKEND_ENDPOINT: `ws://${formatHostForUrl(host)}:${input.port}/?token=${encodeURIComponent(input.ownerToken)}`,
    DJL_RELAY: input.relayUrl,
    DJL_REMOTE_MODE: "relay",
    DJL_DEVICE_STATE_DIR: stateDir,
    // Its own identity file, never the shared macOS Keychain entry a desktop on this Mac uses.
    DJL_DEVICE_STATE_KEYCHAIN_MOCK_FILE: path.join(stateDir, "identity-mirror.json"),
    DJL_BRIDGE_DISPLAY_NAME: input.machineName,
    DJL_DESKTOP_VERSION: input.version,
    DJL_SERVE: "1",
    DJL_ELECTRON_BRIDGE_DIAGNOSTICS: input.baseEnv.DJL_ELECTRON_BRIDGE_DIAGNOSTICS || "0",
    DJL_DESKTOP_IPC_ENABLED: "0",
    DJL_DESKTOP_IPC_LIVE_SYNC: "0",
    DJL_REMOTE_THREAD_SCOPE_ENABLED: "0",
    DJL_REFRESH_ENABLED: "0",
    DJL_KEEP_MAC_AWAKE: "0",
    ...(input.composerBuiltInsFile
      ? { DJL_SERVE_COMPOSER_BUILT_INS_FILE: input.composerBuiltInsFile }
      : {}),
  };
}

function writeComposerBuiltIns(baseDir: string): string | null {
  const file = path.join(baseDir, "remote", "serve-composer-built-ins.json");
  try {
    writePrivateFileAtomically(
      file,
      JSON.stringify({
        plugins: BUILT_IN_PLUGINS.map(({ plugin, mention, mcpServers }) => ({
          plugin,
          mention,
          mcpServers: [...mcpServers],
        })),
        skills: BUILT_IN_SKILLS.map(({ instructions: _instructions, ...skill }) => skill),
      }),
    );
    return file;
  } catch {
    return null;
  }
}

export interface PhoneGatewaySupervisorOptions {
  readonly host: string | undefined;
  readonly port: number;
  readonly ownerToken: string;
  readonly relayUrl: string;
  readonly baseDir: string;
  readonly machineName: string;
  readonly version: string;
  readonly log: (level: "info" | "warn", message: string) => void;
  readonly env?: NodeJS.ProcessEnv;
}

export class PhoneGatewaySupervisor implements PhoneGatewayHandle {
  private child: ChildProcess | null = null;
  private state: MachinePhonePairing = PHONE_PAIRING_STARTING;
  private stopped = false;
  private restartAttempt = 0;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private renewTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly entry: string | null;
  private readonly env: NodeJS.ProcessEnv;

  constructor(private readonly options: PhoneGatewaySupervisorOptions) {
    const baseEnv = options.env ?? process.env;
    this.entry = resolveGatewayEntry({ env: baseEnv });
    this.env = buildGatewayEnv({
      baseEnv,
      host: options.host,
      port: options.port,
      ownerToken: options.ownerToken,
      relayUrl: options.relayUrl,
      baseDir: options.baseDir,
      machineName: options.machineName,
      version: options.version,
      composerBuiltInsFile: writeComposerBuiltIns(options.baseDir),
    });
  }

  running = (): boolean => this.child !== null && !this.stopped;

  pairing = (): MachinePhonePairing => this.state;

  start(): void {
    if (this.stopped || this.child) return;
    if (!this.entry) {
      this.state = {
        ...PHONE_PAIRING_STARTING,
        status: "error",
        message: "The phone gateway is not installed next to this DJL.",
      };
      this.options.log("warn", "DJL serve: phone gateway not found; phone pairing is off");
      return;
    }
    this.state = { ...this.state, status: this.state.status === "paired" ? "paired" : "starting" };
    const child = spawn(process.execPath, [this.entry], {
      env: this.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.child = child;
    let buffer = "";
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      buffer += chunk;
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        this.handleLine(buffer.slice(0, newline).trim());
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      const line = chunk.trim();
      if (line) this.options.log("warn", `[phone-gateway] ${line.slice(0, 2_000)}`);
    });
    child.on("error", (error) => {
      if (child !== this.child) return;
      this.state = { ...this.state, status: "error", message: error.message };
    });
    child.on("exit", (code, signal) => {
      if (child !== this.child) return;
      this.child = null;
      if (this.stopped) return;
      this.state = {
        ...this.state,
        status: "error",
        phoneName: null,
        message: `The phone gateway stopped (${signal ?? code ?? "unknown"}); restarting.`,
      };
      this.scheduleRestart();
    });
  }

  private handleLine(line: string): void {
    if (!line) return;
    const event = parseGatewayEventLine(line);
    if (!event) {
      this.options.log("info", `[phone-gateway] ${line.slice(0, 2_000)}`);
      return;
    }
    const previous = this.state;
    this.state = reducePhonePairing(this.state, event);
    if (this.state.status === "paired" || event.type === "pairing") this.restartAttempt = 0;
    if (event.type === "pairing") this.scheduleRenewal(event.expiresAt);
    if (previous.status !== this.state.status) {
      this.options.log("info", `DJL serve: phone gateway ${this.state.status}`);
    }
  }

  // A code nobody used runs out: start a fresh one, like the desktop does.
  private scheduleRenewal(expiresAt: number): void {
    if (this.renewTimer) clearTimeout(this.renewTimer);
    const delay = Math.max(1_000, expiresAt - Date.now() + 1_000);
    this.renewTimer = setTimeout(() => {
      this.renewTimer = null;
      if (this.state.status === "waiting" && this.state.pairingExpiresAt === expiresAt) {
        void this.refresh();
      }
    }, delay);
    this.renewTimer.unref();
  }

  private scheduleRestart(): void {
    if (this.restartTimer || this.stopped) return;
    const delay = RESTART_BACKOFF_MS[Math.min(this.restartAttempt, RESTART_BACKOFF_MS.length - 1)]!;
    this.restartAttempt += 1;
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.start();
    }, delay);
    this.restartTimer.unref();
  }

  private async stopChild(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.child = null;
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        resolve();
      }, STOP_TIMEOUT_MS);
      timer.unref();
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      child.kill("SIGTERM");
    });
  }

  /** Restarts the gateway, which opens a new pairing session with a new code. */
  refresh = async (): Promise<MachinePhonePairing> => {
    if (this.stopped) return this.state;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    await this.stopChild();
    this.state = { ...this.state, pairingCode: null, pairingExpiresAt: null };
    this.start();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && !this.state.pairingCode && this.state.status !== "error") {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return this.state;
  };

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    if (this.renewTimer) clearTimeout(this.renewTimer);
    this.restartTimer = null;
    this.renewTimer = null;
    await this.stopChild();
    this.state = { ...PHONE_PAIRING_STARTING, status: "off" };
  }
}
