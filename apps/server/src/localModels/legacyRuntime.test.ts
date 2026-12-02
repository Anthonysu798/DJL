import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  findLegacyRuntimeProcesses,
  findPortListenerPids,
  inspectLegacyRuntime,
  legacyRuntimeOwnsPort,
  removeLegacyRuntime,
  type LegacyRuntimeSystem,
} from "./legacyRuntime";

const roots: string[] = [];

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "djl-legacy-runtime-"));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

// A fake process table: `ps` lists the live pids, `lsof` reports the listener, and `kill` ends a
// process unless it ignores SIGTERM. Nothing here reaches a real process.
function fakeSystem(options: {
  readonly processes: Record<number, string>;
  readonly listeners?: Record<number, number>;
  readonly ignoresSigterm?: ReadonlyArray<number>;
}) {
  const live = new Map(Object.entries(options.processes).map(([pid, path]) => [Number(pid), path]));
  const kill = vi.fn((pid: number, signal: NodeJS.Signals) => {
    if (signal === "SIGTERM" && options.ignoresSigterm?.includes(pid)) return;
    live.delete(pid);
  });
  const runCommand = vi.fn(async (command: string, args: ReadonlyArray<string>) => {
    if (command === "ps") {
      return [...live].map(([pid, path]) => `  ${pid} ${path}`).join("\n");
    }
    if (command === "lsof") {
      const port = Number(args.find((arg) => arg.startsWith("-iTCP:"))?.slice("-iTCP:".length));
      const pid = options.listeners?.[port];
      return pid !== undefined && live.has(pid) ? `${pid}\n` : "";
    }
    throw new Error(`Unexpected command: ${command}`);
  });
  const system: Partial<LegacyRuntimeSystem> = { platform: "darwin", runCommand, kill };
  return { live, kill, runCommand, system };
}

describe("findLegacyRuntimeProcesses", () => {
  it("lists only processes whose executable lives under the folder", async () => {
    const { system } = fakeSystem({
      processes: {
        41: "/state/local-models/runtimes/ollama/current/ollama",
        42: "/Applications/Ollama.app/Contents/Resources/ollama",
        43: "/state/local-models/runtimes-other/ollama",
        44: "/state/local-models/runtimes/lmstudio/current/.lmstudio/llmster/0.0.1/llmster",
      },
    });

    await expect(
      findLegacyRuntimeProcesses("/state/local-models/runtimes", system),
    ).resolves.toEqual([41, 44]);
  });

  it("reads the executable from /proc on Linux, where ps only gives a short name", async () => {
    const runCommand = vi.fn(async () => "  7 ollama\n  8 bash\n");
    const readExecutablePath = vi.fn(async (pid: number) =>
      pid === 7 ? "/state/local-models/runtimes/ollama/current/ollama" : "/usr/bin/bash",
    );

    await expect(
      findLegacyRuntimeProcesses("/state/local-models/runtimes", {
        platform: "linux",
        runCommand,
        readExecutablePath,
      }),
    ).resolves.toEqual([7]);
    expect(runCommand).toHaveBeenCalledWith("ps", ["-axo", "pid=,comm="]);
  });

  it("asks PowerShell on Windows and compares paths without case", async () => {
    const runCommand = vi.fn(
      async (_command: string, _args: ReadonlyArray<string>) =>
        "9 C:\\Users\\me\\.djl\\local-models\\runtimes\\ollama\\current\\ollama.exe\r\n10 C:\\Windows\\explorer.exe\r\n11 \r\n",
    );

    await expect(
      findLegacyRuntimeProcesses("c:\\users\\me\\.djl\\local-models\\runtimes", {
        platform: "win32",
        runCommand,
      }),
    ).resolves.toEqual([9]);
    expect(runCommand.mock.calls[0]?.[0]).toBe("powershell.exe");
  });
});

describe("findPortListenerPids", () => {
  it("asks lsof for the process listening on the port", async () => {
    const { system, runCommand } = fakeSystem({
      processes: { 5: "/usr/local/bin/ollama" },
      listeners: { 11434: 5 },
    });

    await expect(findPortListenerPids(11434, system)).resolves.toEqual([5]);
    expect(runCommand).toHaveBeenCalledWith("lsof", ["-nP", "-iTCP:11434", "-sTCP:LISTEN", "-t"]);
  });
});

describe("legacyRuntimeOwnsPort", () => {
  it("is true when the listener is DJL's old runtime", async () => {
    const stateDir = await temporaryRoot();
    const runtimes = join(stateDir, "local-models", "runtimes");
    await mkdir(join(runtimes, "ollama", "current"), { recursive: true });
    const { system } = fakeSystem({
      processes: { 77: join(runtimes, "ollama", "current", "ollama") },
      listeners: { 11434: 77 },
    });

    await expect(legacyRuntimeOwnsPort(stateDir, 11434, system)).resolves.toBe(true);
    await expect(legacyRuntimeOwnsPort(stateDir, 1234, system)).resolves.toBe(false);
  });

  it("is false when the listener is the user's own runtime", async () => {
    const stateDir = await temporaryRoot();
    await mkdir(join(stateDir, "local-models", "runtimes"), { recursive: true });
    const { system } = fakeSystem({
      processes: { 5: "/Applications/Ollama.app/Contents/Resources/ollama" },
      listeners: { 11434: 5 },
    });

    await expect(legacyRuntimeOwnsPort(stateDir, 11434, system)).resolves.toBe(false);
  });

  it("runs no command when DJL never installed a runtime", async () => {
    const stateDir = await temporaryRoot();
    const { system, runCommand } = fakeSystem({ processes: {} });

    await expect(legacyRuntimeOwnsPort(stateDir, 11434, system)).resolves.toBe(false);
    expect(runCommand).not.toHaveBeenCalled();
  });
});

describe("inspectLegacyRuntime", () => {
  it("reports the size of both old folders and whether the old runtime runs", async () => {
    const stateDir = await temporaryRoot();
    const runtimes = join(stateDir, "local-models", "runtimes");
    const models = join(stateDir, "local-models", "ollama", "models");
    await mkdir(join(runtimes, "ollama", "current"), { recursive: true });
    await mkdir(join(runtimes, "ollama", ".staging-abc"), { recursive: true });
    await mkdir(join(models, "blobs"), { recursive: true });
    await writeFile(join(runtimes, "ollama", "current", "ollama"), "x".repeat(300));
    await writeFile(join(runtimes, "ollama", ".staging-abc", "partial"), "x".repeat(20));
    await writeFile(join(models, "blobs", "sha256-1"), "x".repeat(1_000));
    await writeFile(join(stateDir, "local-models", "setup-state.json"), "{}");
    const { system } = fakeSystem({
      processes: { 77: join(runtimes, "ollama", "current", "ollama") },
    });

    await expect(inspectLegacyRuntime(stateDir, system)).resolves.toEqual({
      present: true,
      running: true,
      bytes: 1_320,
    });
  });

  it("reports nothing when the old folders are absent", async () => {
    const stateDir = await temporaryRoot();
    await mkdir(join(stateDir, "local-models"), { recursive: true });
    await writeFile(join(stateDir, "local-models", "setup-state.json"), "{}");
    const { system, runCommand } = fakeSystem({ processes: {} });

    await expect(inspectLegacyRuntime(stateDir, system)).resolves.toEqual({
      present: false,
      running: false,
      bytes: 0,
    });
    expect(runCommand).not.toHaveBeenCalled();
  });
});

describe("removeLegacyRuntime", () => {
  it("stops the old runtime, then deletes only the two old folders", async () => {
    const stateDir = await temporaryRoot();
    const localModels = join(stateDir, "local-models");
    const runtimes = join(localModels, "runtimes");
    const models = join(localModels, "ollama", "models");
    await mkdir(join(runtimes, "ollama", "current"), { recursive: true });
    await mkdir(models, { recursive: true });
    await writeFile(join(models, "manifest"), "m");
    await writeFile(join(localModels, "setup-state.json"), "{}");
    await writeFile(join(localModels, "snapshot-v1.json"), "{}");
    const { system, kill, live } = fakeSystem({
      processes: {
        77: join(runtimes, "ollama", "current", "ollama"),
        78: join(runtimes, "ollama", "current", "ollama"),
        5: "/Applications/Ollama.app/Contents/Resources/ollama",
      },
      ignoresSigterm: [78],
    });
    await removeLegacyRuntime(stateDir, system, { graceMs: 50 });

    expect(kill).toHaveBeenCalledWith(77, "SIGTERM");
    expect(kill).toHaveBeenCalledWith(78, "SIGTERM");
    expect(kill).toHaveBeenCalledWith(78, "SIGKILL");
    expect(kill).not.toHaveBeenCalledWith(5, expect.anything());
    expect(live.has(5)).toBe(true);
    expect(await exists(runtimes)).toBe(false);
    expect(await exists(models)).toBe(false);
    expect(await exists(join(localModels, "setup-state.json"))).toBe(true);
    expect(await exists(join(localModels, "snapshot-v1.json"))).toBe(true);
  });

  it.each(["darwin", "win32"] as const)(
    "deletes nothing on %s when the process list cannot be read",
    async (platform) => {
      const stateDir = await temporaryRoot();
      const runtimes = join(stateDir, "local-models", "runtimes");
      const models = join(stateDir, "local-models", "ollama", "models");
      await mkdir(join(runtimes, "ollama", "current"), { recursive: true });
      await mkdir(models, { recursive: true });
      const kill = vi.fn();
      // A failed ps or PowerShell resolves "": a working one always lists at least DJL itself.
      const system: Partial<LegacyRuntimeSystem> = { platform, runCommand: async () => "", kill };

      await expect(removeLegacyRuntime(stateDir, system, { graceMs: 50 })).rejects.toThrow(
        "DJL could not check whether its old local AI is running. Nothing was removed; try again.",
      );
      expect(kill).not.toHaveBeenCalled();
      expect(await exists(runtimes)).toBe(true);
      expect(await exists(models)).toBe(true);
    },
  );
});
