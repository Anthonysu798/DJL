// Older DJL versions installed their own Ollama (and LM Studio engine) under the state folder and
// pulled models into a private folder the user's own Ollama cannot see. DJL no longer installs or
// starts those copies. This module finds them, tells whether one still answers on a runtime's
// port (it outlives DJL and would look like the user's), and removes them when the user asks.

import { execFile } from "node:child_process";
import { lstat, readdir, readlink, rm } from "node:fs/promises";
import { join, posix, win32 } from "node:path";

import type { LocalModelLegacyRuntime } from "@djl/contracts";

export interface LegacyRuntimeSystem {
  readonly platform: NodeJS.Platform;
  /** Runs a command and resolves its stdout; resolves "" when the command fails. */
  readonly runCommand: (command: string, args: ReadonlyArray<string>) => Promise<string>;
  /** Linux only: the executable behind a pid, from `/proc/<pid>/exe`. */
  readonly readExecutablePath: (pid: number) => Promise<string | null>;
  readonly kill: (pid: number, signal: NodeJS.Signals) => void;
}

const COMMAND_TIMEOUT_MS = 5_000;
const POLL_MS = 100;

const defaultSystem: LegacyRuntimeSystem = {
  platform: process.platform,
  runCommand: (command, args) =>
    new Promise((resolve) => {
      execFile(
        command,
        [...args],
        { timeout: COMMAND_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
        (error, stdout) => resolve(error ? "" : String(stdout)),
      );
    }),
  readExecutablePath: (pid) => readlink(`/proc/${pid}/exe`).catch(() => null),
  kill: (pid, signal) => process.kill(pid, signal),
};

function resolveSystem(system: Partial<LegacyRuntimeSystem> = {}): LegacyRuntimeSystem {
  return { ...defaultSystem, ...system };
}

/** What to tell the user while DJL's old copy of a runtime holds that runtime's port. */
export function legacyRuntimeRunningMessage(runtimeName: string): string {
  return `DJL's old copy of ${runtimeName} is still running. Remove it in Settings › Local Models.`;
}

export function legacyRuntimeFolders(stateDir: string) {
  return {
    runtimes: join(stateDir, "local-models", "runtimes"),
    models: join(stateDir, "local-models", "ollama", "models"),
  };
}

function isUnder(path: string, root: string, platform: NodeJS.Platform): boolean {
  const paths = platform === "win32" ? win32 : posix;
  const normalize = (value: string) => {
    const resolved = paths.resolve(value);
    return platform === "win32" ? resolved.toLowerCase() : resolved;
  };
  const child = normalize(path);
  const parent = normalize(root);
  return (
    child === parent || child.startsWith(parent.endsWith(paths.sep) ? parent : parent + paths.sep)
  );
}

function parsePidLines(output: string): Array<{ pid: number; rest: string }> {
  return output.split(/\r?\n/u).flatMap((line) => {
    const match = /^\s*(\d+)\s*(.*)$/u.exec(line);
    if (!match) return [];
    const pid = Number(match[1]);
    return Number.isSafeInteger(pid) && pid > 0 ? [{ pid, rest: (match[2] ?? "").trim() }] : [];
  });
}

const UNREADABLE_PROCESS_LIST =
  "DJL could not check whether its old local AI is running. Nothing was removed; try again.";

/** Pids whose executable path is under `root`. */
export function findLegacyRuntimeProcesses(
  root: string,
  system?: Partial<LegacyRuntimeSystem>,
): Promise<number[]> {
  return legacyRuntimePids(root, resolveSystem(system), false);
}

/**
 * With `requireList`, an empty process list throws: a working `ps` or PowerShell always lists at
 * least DJL itself, so empty output means the list could not be read.
 */
async function legacyRuntimePids(
  root: string,
  resolved: LegacyRuntimeSystem,
  requireList: boolean,
): Promise<number[]> {
  const listed = (output: string) => {
    const lines = parsePidLines(output);
    if (requireList && lines.length === 0) throw new Error(UNREADABLE_PROCESS_LIST);
    return lines;
  };
  if (resolved.platform === "win32") {
    const output = await resolved.runCommand("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      'Get-Process | Select-Object Id,Path | ForEach-Object { "$($_.Id) $($_.Path)" }',
    ]);
    return listed(output)
      .filter(({ rest }) => rest.length > 0 && isUnder(rest, root, "win32"))
      .map(({ pid }) => pid);
  }
  // On macOS `comm` is argv[0], which is a full path only for a process started by one; DJL
  // started its runtime by absolute path. On Linux it is a short name, so read /proc.
  const output = await resolved.runCommand("ps", ["-axo", "pid=,comm="]);
  const pids: number[] = [];
  for (const { pid, rest } of listed(output)) {
    const executable = rest.startsWith("/") ? rest : await resolved.readExecutablePath(pid);
    if (executable && isUnder(executable, root, resolved.platform)) pids.push(pid);
  }
  return pids;
}

/** Pids listening on a local TCP port. */
export async function findPortListenerPids(
  port: number,
  system?: Partial<LegacyRuntimeSystem>,
): Promise<number[]> {
  const resolved = resolveSystem(system);
  const output =
    resolved.platform === "win32"
      ? await resolved.runCommand("powershell.exe", [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess`,
        ])
      : await resolved.runCommand("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
  return [...new Set(parsePidLines(output).map(({ pid }) => pid))];
}

async function exists(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false,
  );
}

/**
 * Whether the process listening on `port` is DJL's old runtime. Runs no command when DJL never
 * installed one, so the common case costs a single folder check.
 */
export async function legacyRuntimeOwnsPort(
  stateDir: string,
  port: number,
  system?: Partial<LegacyRuntimeSystem>,
): Promise<boolean> {
  const { runtimes } = legacyRuntimeFolders(stateDir);
  if (!(await exists(runtimes))) return false;
  const listeners = await findPortListenerPids(port, system);
  if (listeners.length === 0) return false;
  const legacy = new Set(await findLegacyRuntimeProcesses(runtimes, system));
  return listeners.some((pid) => legacy.has(pid));
}

async function folderBytes(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);
  if (!info) return 0;
  if (!info.isDirectory()) return info.size;
  const entries = await readdir(path).catch(() => []);
  let total = 0;
  for (const entry of entries) total += await folderBytes(join(path, entry));
  return total;
}

export async function inspectLegacyRuntime(
  stateDir: string,
  system?: Partial<LegacyRuntimeSystem>,
): Promise<LocalModelLegacyRuntime> {
  const { runtimes, models } = legacyRuntimeFolders(stateDir);
  const [runtimesPresent, modelsPresent] = await Promise.all([exists(runtimes), exists(models)]);
  if (!runtimesPresent && !modelsPresent) return { present: false, running: false, bytes: 0 };
  const [runtimeBytes, modelBytes, running] = await Promise.all([
    folderBytes(runtimes),
    folderBytes(models),
    runtimesPresent
      ? findLegacyRuntimeProcesses(runtimes, system).then((pids) => pids.length > 0)
      : false,
  ]);
  return { present: true, running, bytes: runtimeBytes + modelBytes };
}

async function waitForExit(
  runtimes: string,
  system: LegacyRuntimeSystem,
  timeoutMs: number,
): Promise<number[]> {
  const deadline = Date.now() + timeoutMs;
  let remaining = await legacyRuntimePids(runtimes, system, true);
  while (remaining.length > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    remaining = await legacyRuntimePids(runtimes, system, true);
  }
  return remaining;
}

function signal(system: LegacyRuntimeSystem, pid: number, name: NodeJS.Signals): void {
  try {
    system.kill(pid, name);
  } catch {
    // Already gone.
  }
}

/**
 * Stops every process running from DJL's old runtime folder (SIGTERM, then SIGKILL after a short
 * wait) and deletes the old runtime and model folders. Touches nothing else.
 */
export async function removeLegacyRuntime(
  stateDir: string,
  system?: Partial<LegacyRuntimeSystem>,
  options: { readonly graceMs?: number } = {},
): Promise<void> {
  const resolved = resolveSystem(system);
  const graceMs = options.graceMs ?? 3_000;
  const { runtimes, models } = legacyRuntimeFolders(stateDir);
  if (await exists(runtimes)) {
    // Deleting the folder under a running copy would leave it serving on its port.
    const pids = await legacyRuntimePids(runtimes, resolved, true);
    for (const pid of pids) signal(resolved, pid, "SIGTERM");
    const survivors = pids.length > 0 ? await waitForExit(runtimes, resolved, graceMs) : [];
    for (const pid of survivors) signal(resolved, pid, "SIGKILL");
    if (survivors.length > 0 && (await waitForExit(runtimes, resolved, graceMs)).length > 0) {
      throw new Error("DJL's old local AI is still running. Quit it, then try again.");
    }
  }
  await rm(runtimes, { recursive: true, force: true });
  await rm(models, { recursive: true, force: true });
}
