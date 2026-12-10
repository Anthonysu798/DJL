// FILE: agentDesktopClient.ts
// Purpose: One long-lived, pinned `agent-desktop mcp` child, started on first use. It always runs
//          headless: DJL never passes --headed, so actions never move the pointer, take the
//          keyboard or raise a window, and agent-desktop's front guard stays on.

import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";

export interface AgentDesktopError {
  readonly code: string;
  readonly message: string;
  readonly suggestion?: string;
  readonly details?: unknown;
  readonly disposition?: { readonly delivery?: string; readonly retry?: string };
}

/** The JSON envelope every agent-desktop command prints; a screenshot's pixels come beside it. */
export type AgentDesktopEnvelope =
  | {
      readonly ok: true;
      readonly data: unknown;
      readonly image?: { readonly data: string; readonly mimeType: string };
    }
  | { readonly ok: false; readonly error: AgentDesktopError };

export class ComputerEngineError extends Error {
  constructor(
    readonly kind: "not_installed" | "cancelled" | "timeout" | "stopped",
    message: string,
  ) {
    super(message);
  }
}

interface Pending {
  readonly resolve: (message: Record<string, unknown>) => void;
  readonly reject: (error: Error) => void;
}

// What the engine may read from DJL's environment: enough to run, none of DJL's secrets.
const PASSED_ENV = ["HOME", "PATH", "TMPDIR", "USER", "LOGNAME", "LANG", "LC_ALL"];

export class AgentDesktopClient {
  private child: ChildProcess | undefined;
  private ready: Promise<void> | undefined;
  private nextId = 0;
  private readonly pending = new Map<number, Pending>();
  private engineVersion: string | null = null;

  constructor(
    private readonly options: {
      readonly binaryPath: string | undefined;
      /** agent-desktop's own state folder (snapshots and ref maps), kept inside DJL's. */
      readonly home: string;
      readonly env?: NodeJS.ProcessEnv;
      /** How long the engine may take to start before DJL gives up on it. */
      readonly startTimeoutMs?: number;
      /** Where the engine writes each command's progress (redacted), for the cursor overlay. */
      readonly traceFile?: string;
    },
  ) {}

  async call(
    tool: string,
    args: Record<string, unknown>,
    options: { readonly signal?: AbortSignal; readonly timeoutMs?: number } = {},
  ): Promise<AgentDesktopEnvelope> {
    const cancelled = () => new ComputerEngineError("cancelled", "Computer action cancelled.");
    if (options.signal?.aborted) throw cancelled();
    await this.start();
    // Checked again after the engine started: an abort during startup has already fired.
    if (options.signal?.aborted) throw cancelled();
    const id = ++this.nextId;
    const child = this.child!;
    const response = new Promise<Record<string, unknown>>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
    const abandon = (error: ComputerEngineError) => {
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      // agent-desktop kills the command's own process when its call is cancelled.
      this.write(child, { method: "notifications/cancelled", params: { requestId: id } });
      pending.reject(error);
    };
    const onAbort = () => abandon(cancelled());
    options.signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(
      () => abandon(new ComputerEngineError("timeout", "The computer engine timed out.")),
      options.timeoutMs ?? 30_000,
    );
    try {
      this.write(child, { id, method: "tools/call", params: { name: tool, arguments: args } });
      return envelopeOf(await response);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** The engine process is up. */
  running(): boolean {
    return this.child !== undefined && this.child.exitCode === null;
  }

  /** The version the running engine reported when it started. */
  version(): string | null {
    return this.running() ? this.engineVersion : null;
  }

  stop(): void {
    const child = this.child;
    this.child = undefined;
    this.ready = undefined;
    child?.kill();
    this.failAll("The computer engine stopped.");
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    const binaryPath = this.options.binaryPath;
    if (!binaryPath)
      return Promise.reject(
        new ComputerEngineError("not_installed", "DJL's computer engine is not installed."),
      );
    const source = this.options.env ?? process.env;
    const env: NodeJS.ProcessEnv = { AGENT_DESKTOP_HOME: this.options.home };
    for (const key of [...PASSED_ENV, ...(this.options.env ? Object.keys(source) : [])])
      if (source[key] !== undefined && !key.startsWith("DJL_")) env[key] = source[key];
    // An engine that can't start sent nothing anywhere: report it as not installed.
    const notStarted = (why: string) =>
      new ComputerEngineError("not_installed", `DJL's computer engine could not start: ${why}`);
    const traceFile = this.options.traceFile;
    // The engine opens its trace file once, at start, and never creates the file's folder.
    if (traceFile)
      try {
        mkdirSync(path.dirname(traceFile), { recursive: true });
      } catch {
        // The engine still works, only without live progress.
      }
    let child: ChildProcess;
    try {
      const args = traceFile ? [`--trace=${traceFile}`, "mcp"] : ["mcp"];
      child = spawn(binaryPath, args, { stdio: ["pipe", "pipe", "ignore"], env });
    } catch (error) {
      return Promise.reject(notStarted(error instanceof Error ? error.message : String(error)));
    }
    this.child = child;
    createInterface({ input: child.stdout! }).on("line", (line) => {
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(line) as Record<string, unknown>;
      } catch {
        return;
      }
      const pending = typeof message.id === "number" ? this.pending.get(message.id) : undefined;
      if (!pending) return;
      this.pending.delete(message.id as number);
      pending.resolve(message);
    });
    const exited = () => {
      if (this.child !== child) return;
      this.child = undefined;
      this.ready = undefined;
      this.failAll("The computer engine stopped.");
    };
    child.on("exit", exited);
    child.on("error", exited);
    child.stdin!.on("error", () => undefined);
    const id = ++this.nextId;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ready = (this.ready = new Promise<Record<string, unknown>>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      timer = setTimeout(() => {
        this.pending.delete(id);
        reject(notStarted("it did not answer in time"));
      }, this.options.startTimeoutMs ?? 10_000);
      this.write(child, {
        id,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "djl", version: "1" },
        },
      });
    }).then(
      (answer) => {
        clearTimeout(timer);
        const info = (answer.result as { serverInfo?: { version?: unknown } } | undefined)
          ?.serverInfo;
        this.engineVersion = typeof info?.version === "string" ? info.version.slice(0, 64) : null;
        this.write(child, { method: "notifications/initialized" });
      },
      (error: unknown) => {
        clearTimeout(timer);
        // A hung or broken engine is dropped, so the next call starts a fresh one.
        if (this.ready === ready) {
          this.ready = undefined;
          if (this.child === child) this.child = undefined;
          child.kill();
        }
        throw error instanceof ComputerEngineError && error.kind === "not_installed"
          ? error
          : notStarted(error instanceof Error ? error.message : String(error));
      },
    ));
    return ready;
  }

  private write(child: ChildProcess, message: Record<string, unknown>): void {
    if (child.stdin?.writable)
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  }

  private failAll(message: string): void {
    const pending = [...this.pending.values()];
    this.pending.clear();
    for (const entry of pending) entry.reject(new ComputerEngineError("stopped", message));
  }
}

function envelopeOf(message: Record<string, unknown>): AgentDesktopEnvelope {
  const result = (message.result ?? {}) as {
    content?: Array<{ type?: unknown; text?: unknown; data?: unknown; mimeType?: unknown }>;
  };
  const text = typeof result.content?.[0]?.text === "string" ? result.content[0].text : "";
  const image = result.content?.find((entry) => entry.type === "image");
  try {
    const envelope = JSON.parse(text) as AgentDesktopEnvelope;
    if (envelope?.ok === true && typeof image?.data === "string")
      return { ...envelope, image: { data: image.data, mimeType: String(image.mimeType) } };
    if (typeof envelope?.ok === "boolean") return envelope;
  } catch {
    // A call refused before the command ran answers in plain text.
  }
  return {
    ok: false,
    error: {
      code: "ENGINE_REFUSED",
      message: text || "The computer engine gave no answer.",
      disposition: { delivery: "not_delivered", retry: "safe" },
    },
  };
}
