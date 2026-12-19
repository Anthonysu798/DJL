// FILE: machineController.ts
// Purpose: Owns the remote DJL machines this desktop knows: their status, connecting to them
//          (an SSH tunnel through the local backend, or an access-link device token), which one
//          every DJL window shows, and the backend URL those windows use.
// Layer: Desktop main process

import {
  decodeMachineAccessLink,
  type DesktopMachine,
  type DesktopMachineSshServer,
  type DesktopMachineStatus,
  type DesktopMachinesState,
  type MachineSshToolId,
  type MachineSshJobsResult,
  type MachineSshToolsResult,
  type MachineSshDesktopInspectResult,
} from "@djl/contracts";

import type { LocalBackendRpc } from "./localBackendRpc";
import type { RemoteDesktopViewer, RemoteDesktopViewerInput } from "./remoteDesktopWindow";
import {
  LOCAL_MACHINE_ID,
  newMachineId,
  type MachineStore,
  type SavedMachine,
} from "./machineStore";

export const MACHINE_HEALTH_INTERVAL_MS = 15_000;
export const MACHINE_STARTUP_CONNECT_TIMEOUT_MS = 10_000;
const MACHINE_CONNECT_TIMEOUT_MS = 45_000;
/** How long startup waits for the local backend before an SSH machine can be reached. */
const LOCAL_BACKEND_STARTUP_TIMEOUT_MS = 90_000;
const MAX_NAME_LENGTH = 64;

export interface MachineControllerDeps {
  readonly store: MachineStore;
  readonly rpc: LocalBackendRpc;
  /** The local backend's WebSocket URL (with its token), empty until reserved. */
  readonly localWsUrl: () => string;
  /** The local backend's HTTP origin, empty until reserved. */
  readonly localHttpUrl: () => string;
  /** The name shown for this computer. */
  readonly localName: () => string;
  /** This computer's hostname, for the label the machine shows in its paired devices. */
  readonly hostname: () => string;
  readonly fetch: typeof fetch;
  /** Resolves when an authenticated WebSocket to the URL opens, rejects otherwise. */
  readonly probe: (wsUrl: string, timeoutMs: number) => Promise<void>;
  readonly emit: (state: DesktopMachinesState) => void;
  /** Opens the Take control window; `onClosed` runs once when it goes away. */
  readonly openViewer: (input: Omit<RemoteDesktopViewerInput, "devTools">) => RemoteDesktopViewer;
  /**
   * Tells every DJL window to reconnect to `activeWsUrl()` in place (no page reload).
   * `newBackend` is false only when the same machine came back on another URL (a new tunnel
   * port), so the windows keep their chats; otherwise they swap them for the machine's.
   */
  readonly retargetWindows: (event: { activeId: string; newBackend: boolean }) => void;
  readonly setInterval?: (run: () => void, ms: number) => { unref?: () => void };
  readonly clearInterval?: (handle: unknown) => void;
  readonly now?: () => number;
}

interface MachineRuntime {
  status: DesktopMachineStatus;
  message: string | null;
}

interface Tunnel {
  readonly localPort: number;
  readonly token: string;
}

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function withTimeout<A>(promise: Promise<A>, ms: number, message: string): Promise<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || null;
}

function requireId(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 128) {
    throw new Error("Unknown machine.");
  }
  return raw;
}

/** `ws(s)://host:port/?token=…` for a link machine's base HTTP endpoint. */
export function linkMachineWsUrl(endpoint: string, token: string): string {
  const url = new URL(endpoint);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/";
  url.search = `?token=${encodeURIComponent(token)}`;
  url.hash = "";
  return url.toString();
}

export function tunnelWsUrl(localPort: number, token: string): string {
  return `ws://127.0.0.1:${localPort}/?token=${encodeURIComponent(token)}`;
}

/** The error a desktop action on a local file path gives while another machine is shown. */
export function remotePathError(machineName: string): Error {
  return new Error(`This file is on ${machineName}, not on this computer.`);
}

/** Picking a folder on this computer for a project on another machine would save a wrong path. */
export function remoteFolderPickError(machineName: string): Error {
  return new Error(
    `Projects here live on ${machineName}, so a folder on this computer can't be used. Type the folder's path on ${machineName} instead.`,
  );
}

/** The machine answered but turned this desktop's token down: its access was revoked. */
export class MachineAccessRevokedError extends Error {
  constructor() {
    super("This desktop's access was revoked.");
    this.name = "MachineAccessRevokedError";
  }
}

/** True when the machine answers its ping route with 401 for this token. */
export async function machineRejectsToken(wsUrl: string, timeoutMs: number): Promise<boolean> {
  const url = new URL(wsUrl);
  url.protocol = url.protocol === "wss:" ? "https:" : "http:";
  url.pathname = "/api/machine/ping";
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return response.status === 401;
  } catch {
    return false;
  }
}

/**
 * Opens and closes an authenticated WebSocket to the machine's RPC route. When it fails, a ping
 * tells a revoked token (MachineAccessRevokedError) from a machine that is down.
 */
export async function probeMachineWebSocket(wsUrl: string, timeoutMs: number): Promise<void> {
  try {
    await openMachineWebSocket(wsUrl, timeoutMs);
  } catch (error) {
    if (await machineRejectsToken(wsUrl, Math.min(timeoutMs, 5_000))) {
      throw new MachineAccessRevokedError();
    }
    throw error;
  }
}

function openMachineWebSocket(wsUrl: string, timeoutMs: number): Promise<void> {
  const url = new URL(wsUrl);
  url.pathname = "/ws";
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url.toString());
    let settled = false;
    const finish = (error: Error | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.close();
      } catch {
        // Already closed.
      }
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => finish(new Error("Timed out")), timeoutMs);
    socket.addEventListener("open", () => finish(null));
    socket.addEventListener("error", () => finish(new Error("Connection refused")));
    socket.addEventListener("close", () => finish(new Error("Connection closed")));
  });
}

function revokedError(machineName: string): Error {
  return new Error(
    `${machineName} no longer lets this desktop in: its access was revoked. Forget it and add it again with a new link.`,
  );
}

function sudoPasswordOf(raw: Record<string, unknown>): string | undefined {
  const value = raw.sudoPassword;
  return typeof value === "string" && value.length > 0 && value.length <= 512 ? value : undefined;
}

function objectOf(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
}

const MACHINE_TOOL_IDS: ReadonlySet<MachineSshToolId> = new Set(["node", "git", "claude", "codex"]);

function requireSsh(machine: SavedMachine, action: string): string {
  if (machine.kind !== "ssh" || !machine.serverId) {
    throw new Error(`Only machines installed over SSH can be ${action} from here.`);
  }
  return machine.serverId;
}

export interface MachineController {
  getState(): DesktopMachinesState;
  listSshServers(): Promise<ReadonlyArray<DesktopMachineSshServer>>;
  addSsh(input: unknown): Promise<DesktopMachinesState>;
  addLink(input: unknown): Promise<DesktopMachinesState>;
  rename(input: unknown): Promise<DesktopMachinesState>;
  remove(id: unknown): Promise<DesktopMachinesState>;
  switchTo(id: unknown): Promise<DesktopMachinesState>;
  connect(id: unknown): Promise<DesktopMachinesState>;
  update(id: unknown): Promise<DesktopMachinesState>;
  restart(id: unknown): Promise<DesktopMachinesState>;
  stop(id: unknown): Promise<DesktopMachinesState>;
  logs(id: unknown): Promise<string>;
  tools(id: unknown): Promise<MachineSshToolsResult>;
  installTools(input: unknown): Promise<MachineSshToolsResult>;
  desktop(id: unknown): Promise<MachineSshDesktopInspectResult>;
  installDesktop(input: unknown): Promise<MachineSshDesktopInspectResult>;
  openDesktop(input: unknown): Promise<void>;
  stopDesktop(id: unknown): Promise<void>;
  removeDesktop(input: unknown): Promise<void>;
  /** Setup jobs on SSH servers (they keep running while DJL is closed). */
  jobs(): Promise<MachineSshJobsResult>;
  /** The app told the user how a job ended. */
  ackJob(id: unknown): Promise<void>;
  /** The URL every DJL window's backend connection uses right now. */
  activeWsUrl(): string;
  /** The HTTP origin of the backend the windows show. */
  activeHttpOrigin(): string;
  /** The name of the remote machine on show, or null when it is this computer. */
  activeRemoteName(): string | null;
  /** Connects the saved active machine; falls back to this computer when it can't. */
  start(): Promise<void>;
  /** One health check of the active machine (normally run on a timer). */
  checkActive(): Promise<void>;
  dispose(): void;
}

export function createMachineController(deps: MachineControllerDeps): MachineController {
  const { store, rpc } = deps;
  const runtime = new Map<string, MachineRuntime>();
  const tunnels = new Map<string, Tunnel>();
  /** Machines being installed that are not saved yet. */
  const pending = new Map<string, SavedMachine>();
  let machines: SavedMachine[] = [...store.machines()];
  let activeId = store.activeId();
  let healthTimer: unknown = null;
  let healthInFlight = false;
  let disposed = false;
  const setTimer =
    deps.setInterval ?? ((run: () => void, ms: number) => setInterval(run, ms) as never);
  const clearTimer =
    deps.clearInterval ?? ((handle: unknown) => clearInterval(handle as NodeJS.Timeout));
  const now = deps.now ?? Date.now;

  const statusOf = (id: string): MachineRuntime =>
    runtime.get(id) ?? { status: "offline", message: null };

  const toDesktop = (machine: SavedMachine): DesktopMachine => ({
    id: machine.id,
    name: machine.name,
    kind: machine.kind,
    serverId: machine.serverId,
    endpoint: machine.endpoint,
    version: machine.version,
    ...statusOf(machine.id),
  });

  const getState = (): DesktopMachinesState => ({
    activeId,
    machines: [
      {
        id: LOCAL_MACHINE_ID,
        name: deps.localName(),
        kind: "local",
        serverId: null,
        endpoint: null,
        version: null,
        status: "connected",
        message: null,
      },
      ...machines.map(toDesktop),
      ...[...pending.values()].map(toDesktop),
    ],
  });

  const emit = () => {
    if (!disposed) deps.emit(getState());
  };
  const setStatus = (id: string, status: DesktopMachineStatus, message: string | null = null) => {
    runtime.set(id, { status, message });
    emit();
  };
  const find = (id: string): SavedMachine => {
    const machine = machines.find((m) => m.id === id);
    if (!machine) throw new Error("Unknown machine.");
    return machine;
  };
  const replace = (next: SavedMachine) => {
    machines = machines.map((m) => (m.id === next.id ? next : m));
    store.saveMachines(machines);
  };
  const wsUrlOf = (machine: SavedMachine): string | null => {
    if (machine.kind === "ssh") {
      const tunnel = tunnels.get(machine.id);
      return tunnel ? tunnelWsUrl(tunnel.localPort, tunnel.token) : null;
    }
    const token = store.token(machine.id);
    return machine.endpoint && token ? linkMachineWsUrl(machine.endpoint, token) : null;
  };

  const activeMachine = (): SavedMachine | null =>
    activeId === LOCAL_MACHINE_ID ? null : (machines.find((m) => m.id === activeId) ?? null);

  const activeWsUrl = (): string => {
    const machine = activeMachine();
    return (machine && wsUrlOf(machine)) || deps.localWsUrl();
  };

  /** Connects one machine; resolves with its URL or throws with the reason. */
  const connectMachine = async (machine: SavedMachine, timeoutMs: number): Promise<string> => {
    setStatus(machine.id, "connecting");
    const timeoutMessage = `${machine.name} did not answer in time.`;
    try {
      const url = await withTimeout(
        (async () => {
          if (machine.kind === "ssh") {
            const result = await rpc.sshConnect(requireSsh(machine, "connected"));
            tunnels.set(machine.id, { localPort: result.localPort, token: result.token });
            if (result.version && result.version !== machine.version) {
              replace({ ...find(machine.id), version: result.version });
            }
          } else if (!store.token(machine.id)) {
            throw new Error(
              `This desktop no longer has access to ${machine.name}. Forget it and add it again.`,
            );
          }
          const target = wsUrlOf(find(machine.id));
          if (!target) throw new Error(`Could not reach ${machine.name}.`);
          try {
            await deps.probe(target, timeoutMs);
          } catch (error) {
            if (error instanceof MachineAccessRevokedError) throw revokedError(machine.name);
            throw new Error(`Could not reach ${machine.name}.`);
          }
          return target;
        })(),
        timeoutMs,
        timeoutMessage,
      );
      setStatus(machine.id, "connected");
      return url;
    } catch (error) {
      setStatus(machine.id, "error", messageOf(error, `Could not reach ${machine.name}.`));
      throw error;
    }
  };

  const stopHealth = () => {
    if (healthTimer !== null) clearTimer(healthTimer);
    healthTimer = null;
  };
  const startHealth = () => {
    stopHealth();
    if (disposed || activeId === LOCAL_MACHINE_ID) return;
    const handle = setTimer(() => void checkActive(), MACHINE_HEALTH_INTERVAL_MS);
    handle.unref?.();
    healthTimer = handle;
  };

  /** Makes `id` the machine on show, then moves windows over when their URL changed. */
  const activate = (id: string, persist: boolean) => {
    const before = activeWsUrl();
    activeId = id;
    if (persist) store.saveActiveId(id);
    startHealth();
    emit();
    if (activeWsUrl() !== before) deps.retargetWindows({ activeId, newBackend: true });
  };

  /** After a reconnect of the active machine, moves windows over if its URL moved. */
  const reconnectActive = async (machine: SavedMachine, timeoutMs: number) => {
    const before = activeWsUrl();
    await connectMachine(machine, timeoutMs);
    if (activeId === machine.id && activeWsUrl() !== before) {
      deps.retargetWindows({ activeId, newBackend: false });
    }
  };

  const checkActive = async (): Promise<void> => {
    const machine = activeMachine();
    if (!machine || healthInFlight || disposed) return;
    healthInFlight = true;
    try {
      const url = wsUrlOf(machine);
      if (url) {
        try {
          await deps.probe(url, MACHINE_STARTUP_CONNECT_TIMEOUT_MS);
          if (statusOf(machine.id).status !== "connected") setStatus(machine.id, "connected");
          return;
        } catch (error) {
          if (error instanceof MachineAccessRevokedError) {
            setStatus(machine.id, "error", revokedError(machine.name).message);
            return;
          }
          // Fall through: an SSH tunnel may need to be opened again.
        }
      }
      if (machine.kind === "ssh") {
        try {
          await reconnectActive(machine, MACHINE_CONNECT_TIMEOUT_MS);
          return;
        } catch {
          // Status already says why.
        }
      }
      setStatus(machine.id, "offline", `${machine.name} is not answering.`);
    } finally {
      healthInFlight = false;
    }
  };

  const listSshServers = () => rpc.listServers();

  const addSsh = async (input: unknown): Promise<DesktopMachinesState> => {
    const raw = (typeof input === "object" && input !== null ? input : {}) as Record<
      string,
      unknown
    >;
    const serverId = typeof raw.serverId === "string" ? raw.serverId.trim() : "";
    if (!serverId) throw new Error("Choose a saved server.");
    if (machines.some((m) => m.kind === "ssh" && m.serverId === serverId)) {
      throw new Error("DJL is already set up on this server.");
    }
    const server = (await rpc.listServers()).find((s) => s.id === serverId);
    if (!server) throw new Error("That server is no longer saved in Settings › Servers.");
    const inspected = await rpc.sshInspect(serverId);
    if (!inspected.supported) {
      throw new Error(inspected.message ?? `DJL can't run on ${inspected.os} ${inspected.arch}.`);
    }
    const machine: SavedMachine = {
      id: newMachineId(),
      name: cleanName(raw.name) ?? server.name,
      kind: "ssh",
      serverId,
      endpoint: null,
      version: inspected.installedVersion,
      createdAt: now(),
    };
    await installNew(machine, serverId);
    return getState();
  };

  /** Installs on the server, then saves and connects the machine. */
  const installNew = async (machine: SavedMachine, serverId: string) => {
    pending.set(machine.id, machine);
    setStatus(machine.id, "installing");
    let installed: SavedMachine;
    try {
      const result = await rpc.sshInstall(serverId);
      installed = { ...machine, version: result.version };
    } catch (error) {
      pending.delete(machine.id);
      runtime.delete(machine.id);
      emit();
      throw error;
    }
    pending.delete(machine.id);
    machines = [...machines, installed];
    store.saveMachines(machines);
    setStatus(installed.id, "offline");
    // Show it as connected right away; a failure only sets its status.
    await connectMachine(installed, MACHINE_CONNECT_TIMEOUT_MS).catch(() => undefined);
  };

  /**
   * Installs that went on while DJL was closed: a machine added just before quitting is saved
   * now, and an update in progress shows as installing until it ends. The app's toast reports
   * how each ended; a failed one needs nothing here.
   */
  const resumeInstalls = async () => {
    await rpc.waitUntilReady(LOCAL_BACKEND_STARTUP_TIMEOUT_MS);
    const { jobs } = await rpc.sshJobs();
    for (const job of jobs) {
      if (job.kind !== "install" || !job.unattended || job.notified || job.state === "failed") {
        continue;
      }
      if (disposed) return;
      const saved = machines.find((m) => m.kind === "ssh" && m.serverId === job.serverId);
      if (saved) {
        if (job.state === "running") void update(saved.id).catch(() => undefined);
        continue;
      }
      if ([...pending.values()].some((m) => m.serverId === job.serverId)) continue;
      const machine: SavedMachine = {
        id: newMachineId(),
        name: job.serverName,
        kind: "ssh",
        serverId: job.serverId,
        endpoint: null,
        version: null,
        createdAt: now(),
      };
      void installNew(machine, job.serverId).catch(() => undefined);
    }
  };

  const addLink = async (input: unknown): Promise<DesktopMachinesState> => {
    const raw = (typeof input === "object" && input !== null ? input : {}) as Record<
      string,
      unknown
    >;
    const payload = typeof raw.link === "string" ? decodeMachineAccessLink(raw.link) : null;
    if (!payload) throw new Error("That is not a DJL access link. It starts with djl://machine?");
    // Check before claiming, so a one-time code is never spent on a token that can't be kept.
    store.assertTokenStorage();
    const label = `${deps.hostname()} (DJL desktop)`.slice(0, MAX_NAME_LENGTH).trim();
    let response: Response;
    try {
      response = await deps.fetch(`${payload.endpoint}/api/machine/claim`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: payload.code, label }),
        signal: AbortSignal.timeout(MACHINE_CONNECT_TIMEOUT_MS),
      });
    } catch {
      throw new Error(`Could not reach ${payload.name} at ${payload.endpoint}.`);
    }
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const fields = (typeof body === "object" && body !== null ? body : {}) as Record<
      string,
      unknown
    >;
    if (!response.ok) {
      const reason =
        typeof fields.message === "string"
          ? fields.message
          : typeof fields.error === "string"
            ? fields.error
            : response.status === 401 || response.status === 403 || response.status === 404
              ? "This access link was already used, expired, or revoked."
              : `The machine answered ${response.status}.`;
      throw new Error(reason);
    }
    const token = typeof fields.token === "string" ? fields.token.trim() : "";
    const machineName = cleanName(fields.machineName);
    if (!token) throw new Error("The machine did not return an access token.");
    const machine: SavedMachine = {
      id: newMachineId(),
      name: cleanName(raw.name) ?? machineName ?? payload.name,
      kind: "link",
      serverId: null,
      endpoint: payload.endpoint,
      version: typeof fields.version === "string" ? fields.version : null,
      createdAt: now(),
    };
    store.setToken(machine.id, token);
    machines = [...machines, machine];
    store.saveMachines(machines);
    await connectMachine(machine, MACHINE_STARTUP_CONNECT_TIMEOUT_MS).catch(() => undefined);
    return getState();
  };

  const rename = async (input: unknown): Promise<DesktopMachinesState> => {
    const raw = (typeof input === "object" && input !== null ? input : {}) as Record<
      string,
      unknown
    >;
    const id = requireId(raw.id);
    if (id === LOCAL_MACHINE_ID) throw new Error("This computer's name can't be changed here.");
    const name = cleanName(raw.name);
    if (!name) throw new Error("Enter a name.");
    replace({ ...find(id), name });
    emit();
    return getState();
  };

  const remove = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const id = requireId(rawId);
    if (id === LOCAL_MACHINE_ID) throw new Error("This computer can't be removed.");
    const machine = find(id);
    if (activeId === id) activate(LOCAL_MACHINE_ID, true);
    closeViewer(id);
    if (machine.kind === "ssh" && machine.serverId) {
      // Close the tunnel only; DJL keeps running on the host until it is stopped there.
      await rpc.sshDisconnect(machine.serverId).catch(() => undefined);
    } else {
      store.deleteToken(id);
    }
    tunnels.delete(id);
    runtime.delete(id);
    machines = machines.filter((m) => m.id !== id);
    store.saveMachines(machines);
    emit();
    return getState();
  };

  const switchTo = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const id = requireId(rawId);
    if (id === LOCAL_MACHINE_ID) {
      if (activeId !== LOCAL_MACHINE_ID) activate(LOCAL_MACHINE_ID, true);
      return getState();
    }
    const machine = find(id);
    try {
      await connectMachine(machine, MACHINE_CONNECT_TIMEOUT_MS);
    } catch {
      // The current machine stays on show; the machine's status says why.
      return getState();
    }
    if (activeId !== id) activate(id, true);
    return getState();
  };

  const connect = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const id = requireId(rawId);
    if (id === LOCAL_MACHINE_ID) return getState();
    await reconnectActive(find(id), MACHINE_CONNECT_TIMEOUT_MS).catch(() => undefined);
    return getState();
  };

  const update = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const machine = find(requireId(rawId));
    const serverId = requireSsh(machine, "updated");
    setStatus(machine.id, "installing");
    try {
      const result = await rpc.sshInstall(serverId);
      replace({ ...find(machine.id), version: result.version });
    } catch (error) {
      setStatus(machine.id, "error", messageOf(error, `Could not update ${machine.name}.`));
      throw error;
    }
    tunnels.delete(machine.id);
    await reconnectActive(find(machine.id), MACHINE_CONNECT_TIMEOUT_MS).catch(() => undefined);
    return getState();
  };

  const restart = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const machine = find(requireId(rawId));
    const serverId = requireSsh(machine, "restarted");
    setStatus(machine.id, "connecting");
    try {
      await rpc.sshStop(serverId);
    } catch (error) {
      setStatus(machine.id, "error", messageOf(error, `Could not restart ${machine.name}.`));
      throw error;
    }
    tunnels.delete(machine.id);
    await reconnectActive(machine, MACHINE_CONNECT_TIMEOUT_MS).catch(() => undefined);
    return getState();
  };

  const stop = async (rawId: unknown): Promise<DesktopMachinesState> => {
    const machine = find(requireId(rawId));
    const serverId = requireSsh(machine, "stopped");
    // Its windows would only show a dead connection: show this computer instead.
    if (activeId === machine.id) activate(LOCAL_MACHINE_ID, true);
    try {
      await rpc.sshStop(serverId);
    } catch (error) {
      setStatus(machine.id, "error", messageOf(error, `Could not stop ${machine.name}.`));
      throw error;
    }
    tunnels.delete(machine.id);
    setStatus(machine.id, "offline", "Stopped");
    return getState();
  };

  const logs = async (rawId: unknown): Promise<string> => {
    const machine = find(requireId(rawId));
    return rpc.sshLogs(requireSsh(machine, "read"));
  };

  const tools = async (rawId: unknown): Promise<MachineSshToolsResult> => {
    const machine = find(requireId(rawId));
    return rpc.sshTools(requireSsh(machine, "checked"));
  };

  const installTools = async (input: unknown): Promise<MachineSshToolsResult> => {
    const raw = objectOf(input);
    const machine = find(requireId(raw.id));
    const serverId = requireSsh(machine, "set up");
    const wanted = Array.isArray(raw.tools)
      ? raw.tools.filter((tool): tool is MachineSshToolId => MACHINE_TOOL_IDS.has(tool as never))
      : [];
    if (wanted.length === 0) throw new Error("Choose at least one tool to install.");
    const result = await rpc.sshInstallTools(serverId, wanted);
    // DJL restarted there to pick up the tools: reconnect if it is the one on show.
    tunnels.delete(machine.id);
    if (machine.id === activeId)
      await connectMachine(machine, MACHINE_CONNECT_TIMEOUT_MS).catch(() => undefined);
    else setStatus(machine.id, "offline");
    return result;
  };

  // Take control: one viewer window per machine.
  const viewers = new Map<string, RemoteDesktopViewer>();

  const closeViewer = (id: string) => {
    const viewer = viewers.get(id);
    viewers.delete(id);
    viewer?.close();
  };

  const desktop = async (rawId: unknown): Promise<MachineSshDesktopInspectResult> =>
    rpc.sshDesktopInspect(requireSsh(find(requireId(rawId)), "controlled"));

  const installDesktop = async (input: unknown): Promise<MachineSshDesktopInspectResult> => {
    const raw = objectOf(input);
    const serverId = requireSsh(find(requireId(raw.id)), "controlled");
    return rpc.sshDesktopInstall(serverId, sudoPasswordOf(raw));
  };

  const openDesktop = async (input: unknown): Promise<void> => {
    const raw = objectOf(input);
    const machine = find(requireId(raw.id));
    const serverId = requireSsh(machine, "controlled");
    const existing = viewers.get(machine.id);
    if (existing) {
      existing.focus();
      return;
    }
    const session = await rpc.sshDesktopStart(serverId);
    const title =
      typeof raw.title === "string" && raw.title.trim()
        ? raw.title.trim().slice(0, 200)
        : machine.name;
    const viewer = deps.openViewer({
      title,
      localPort: session.localPort,
      username: session.username,
      password: session.password,
      onClosed: () => {
        // Closed by the user (not by Stop or Remove): lock the session and drop the tunnel.
        if (viewers.get(machine.id) !== viewer) return;
        viewers.delete(machine.id);
        void rpc.sshDesktopLock(serverId).catch(() => undefined);
      },
    });
    viewers.set(machine.id, viewer);
  };

  const stopDesktop = async (rawId: unknown): Promise<void> => {
    const machine = find(requireId(rawId));
    const serverId = requireSsh(machine, "controlled");
    closeViewer(machine.id);
    await rpc.sshDesktopStop(serverId);
  };

  const removeDesktop = async (input: unknown): Promise<void> => {
    const raw = objectOf(input);
    const machine = find(requireId(raw.id));
    const serverId = requireSsh(machine, "controlled");
    closeViewer(machine.id);
    await rpc.sshDesktopRemove(serverId, sudoPasswordOf(raw));
  };

  const start = async (): Promise<void> => {
    void resumeInstalls().catch(() => undefined);
    const machine = activeMachine();
    if (!machine) {
      activeId = LOCAL_MACHINE_ID;
      emit();
      return;
    }
    // A link machine's URL is known now, so windows opening meanwhile go straight to it. An SSH
    // machine needs its tunnel, which the local backend opens once it is up.
    const before = activeWsUrl();
    try {
      if (machine.kind === "ssh") {
        setStatus(machine.id, "connecting");
        await rpc.waitUntilReady(LOCAL_BACKEND_STARTUP_TIMEOUT_MS);
      }
      await connectMachine(machine, MACHINE_STARTUP_CONNECT_TIMEOUT_MS);
      startHealth();
      emit();
    } catch (error) {
      // Show this computer for now. The saved choice stays, so the next launch tries again.
      activeId = LOCAL_MACHINE_ID;
      setStatus(machine.id, "offline", messageOf(error, `Could not reach ${machine.name}.`));
    }
    // Windows that opened meanwhile show this computer's backend, so either outcome is new to them.
    if (activeWsUrl() !== before) deps.retargetWindows({ activeId, newBackend: true });
  };

  return {
    getState,
    listSshServers,
    addSsh,
    addLink,
    rename,
    remove,
    switchTo,
    connect,
    update,
    restart,
    stop,
    logs,
    tools,
    installTools,
    desktop,
    installDesktop,
    openDesktop,
    stopDesktop,
    removeDesktop,
    jobs: () => rpc.sshJobs(),
    ackJob: async (rawId) => {
      if (typeof rawId === "string" && rawId) await rpc.sshJobAck(rawId);
    },
    activeWsUrl,
    activeHttpOrigin: () => {
      const machine = activeMachine();
      if (machine?.kind === "link" && machine.endpoint && store.token(machine.id)) {
        return new URL(machine.endpoint).origin;
      }
      const tunnel = machine ? tunnels.get(machine.id) : undefined;
      return tunnel ? `http://127.0.0.1:${tunnel.localPort}` : deps.localHttpUrl();
    },
    activeRemoteName: () => activeMachine()?.name ?? null,
    start,
    checkActive,
    dispose: () => {
      disposed = true;
      stopHealth();
    },
  };
}
