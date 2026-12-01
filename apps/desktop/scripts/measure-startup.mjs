// Measures startup of the built desktop app (run `bun run build:desktop` first).
//
//   node scripts/measure-startup.mjs [--runs 5] [--idle-seconds 60] [--shell-delay-ms 0]
//                                   [--out result.json]
//
// Launches the app against a disposable profile: one unmeasured launch to create the profile,
// then `--runs` measured launches. Stage times come from the app's own startup timeline
// (DJL_STARTUP_TRACE_FILE). The last launch is left idle to sample memory and CPU per process.
// Provider CLIs the backend starts (for example `opencode serve`) are listed but not totalled:
// they are not DJL code, and in a brand-new home directory they run their first-time setup.
// The backend starts only after the login shell has reported its environment, and the disposable
// home directory has no shell startup files, so that wait is close to zero here. Pass
// `--shell-delay-ms` (zsh only) to make the login shell take as long as a real one does.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import electronBin from "electron";

import {
  buildSmokeEnvironment,
  buildSmokeLaunchArguments,
  terminateSmokeProcessTree,
} from "./smoke-test-process.mjs";

const FINAL_STAGE = "splash-removed";
const STARTUP_TIMEOUT_MS = 90_000;
const CPU_WINDOW_SECONDS = 30;

const { values: options } = parseArgs({
  options: {
    runs: { type: "string", default: "5" },
    "idle-seconds": { type: "string", default: "60" },
    "shell-delay-ms": { type: "string", default: "0" },
    out: { type: "string" },
  },
});
const runs = Number(options.runs);
const idleSeconds = Number(options["idle-seconds"]);
const shellDelayMs = Number(options["shell-delay-ms"]);

const desktopDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mainJs = resolve(desktopDir, "dist-electron/main.js");
if (!existsSync(mainJs)) {
  console.error("dist-electron/main.js is missing. Run `bun run build:desktop` first.");
  process.exit(1);
}

const root = mkdtempSync(join(tmpdir(), "djl-startup-measure-"));
const userDataDirectory = join(root, "profile");
for (const directory of ["home", "state", "profile"]) mkdirSync(join(root, directory));
if (shellDelayMs > 0) writeFileSync(join(root, "home", ".zshrc"), `sleep ${shellDelayMs / 1000}\n`);
const traceFile = join(root, "startup-trace.json");
const environment = {
  ...buildSmokeEnvironment(process.env, root, String(20_000 + (process.pid % 20_000))),
  DJL_STARTUP_TRACE_FILE: traceFile,
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function readTrace() {
  try {
    return JSON.parse(readFileSync(traceFile, "utf8"));
  } catch {
    return null;
  }
}

// `ps` reports cumulative CPU time as [[dd-]hh:]mm:ss.cc.
function cpuSeconds(text) {
  const [days, clock] = text.includes("-") ? text.split("-") : ["0", text];
  const parts = clock.split(":").map(Number);
  while (parts.length < 3) parts.unshift(0);
  return Number(days) * 86_400 + parts[0] * 3_600 + parts[1] * 60 + parts[2];
}

function processKind(pid, command, mainPid, backendPid) {
  if (pid === mainPid) return "main";
  if (pid === backendPid) return "backend";
  const type = /--type=([a-z-]+)/.exec(command)?.[1];
  if (type === "utility") return /--utility-sub-type=[\w.]*?(\w+)(\s|$)/.exec(command)?.[1] ?? type;
  if (type) return type;
  const script = /dist-electron\/(\w+)\.js/.exec(command)?.[1];
  return script ?? `external:${basename(command.split(" ")[0])}`;
}

/** Every process in the app's process group, with resident memory and cumulative CPU time. */
function sampleProcesses(mainPid, backendPid) {
  const table = execFileSync("ps", ["-axo", "pid=,pgid=,rss=,time=,command="], {
    encoding: "utf8",
  });
  const sample = new Map();
  for (const line of table.split("\n")) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (!match || Number(match[2]) !== mainPid) continue;
    const pid = Number(match[1]);
    sample.set(pid, {
      kind: processKind(pid, match[5], mainPid, backendPid),
      rssMb: Number(match[3]) / 1024,
      cpuSeconds: cpuSeconds(match[4]),
    });
  }
  return sample;
}

async function measureIdle(mainPid, backendPid, interactiveAt) {
  await sleep(Math.max(0, interactiveAt + (idleSeconds - CPU_WINDOW_SECONDS) * 1000 - Date.now()));
  const before = sampleProcesses(mainPid, backendPid);
  const beforeAt = Date.now();
  await sleep(CPU_WINDOW_SECONDS * 1000);
  const after = sampleProcesses(mainPid, backendPid);
  const elapsedSeconds = (Date.now() - beforeAt) / 1000;
  return [...after].map(([pid, current]) => ({
    kind: current.kind,
    rssMb: Math.round(current.rssMb),
    cpuPercent:
      Math.round(
        ((current.cpuSeconds - (before.get(pid)?.cpuSeconds ?? current.cpuSeconds)) /
          elapsedSeconds) *
          1000,
      ) / 10,
  }));
}

async function launch({ idle }) {
  rmSync(traceFile, { force: true });
  const child = spawn(electronBin, buildSmokeLaunchArguments(mainJs, userDataDirectory), {
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
    env: environment,
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  const exited = new Promise((done) => child.once("exit", done));

  try {
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    let trace = null;
    while (!trace?.marks.some((mark) => mark.name === FINAL_STAGE)) {
      if (child.exitCode !== null) throw new Error(`The app exited during startup.\n${output}`);
      if (Date.now() > deadline) {
        const reached = trace?.marks.map((mark) => mark.name).join(", ") ?? "nothing";
        throw new Error(`Startup did not finish in time. Reached: ${reached}.\n${output}`);
      }
      await sleep(25);
      trace = readTrace();
    }
    const stages = Object.fromEntries(trace.marks.map((mark) => [mark.name, mark.ms]));
    // The backend logs its own milestones relative to its process start.
    await sleep(500);
    const server =
      /server startup complete.*?modulesLoadedMs[=:\s"]+(\d+).*?listeningMs[=:\s"]+(\d+).*?readyMs[=:\s"]+(\d+)/s.exec(
        output,
      );
    if (server && stages["backend-spawned"] !== undefined) {
      stages["backend:modules-loaded"] = stages["backend-spawned"] + Number(server[1]);
      stages["backend:listening"] = stages["backend-spawned"] + Number(server[2]);
      stages["backend:commands-ready"] = stages["backend-spawned"] + Number(server[3]);
    }
    const processes = idle
      ? await measureIdle(
          child.pid,
          trace.backendPid,
          trace.originEpochMs + (stages.interactive ?? stages[FINAL_STAGE]),
        )
      : null;
    return { stages, processes };
  } finally {
    terminateSmokeProcessTree(child);
    const forceKill = setTimeout(() => terminateSmokeProcessTree(child, "SIGKILL"), 10_000);
    await exited;
    clearTimeout(forceKill);
    // Kill anything the app left running in its group, such as an `opencode serve`. Best effort:
    // the group can already be gone or refuse the signal (EPERM), and neither should end the run.
    try {
      terminateSmokeProcessTree(child, "SIGKILL");
    } catch {
      // Nothing left that this user can stop.
    }
  }
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

try {
  console.log("Creating the profile (unmeasured launch)...");
  await launch({ idle: false });
  const results = [];
  for (let run = 1; run <= runs; run += 1) {
    const idle = run === runs && idleSeconds > 0;
    console.log(`Launch ${run}/${runs}${idle ? ` (then idle for ${idleSeconds}s)` : ""}...`);
    results.push(await launch({ idle }));
  }

  const stageNames = [...new Set(results.flatMap((result) => Object.keys(result.stages)))];
  const stages = stageNames
    .map((name) => {
      const values = results.flatMap((result) => result.stages[name] ?? []);
      return { name, median: median(values), min: Math.min(...values), max: Math.max(...values) };
    })
    .toSorted((a, b) => a.median - b.median);
  const processes = results.at(-1).processes;

  console.log(`\nStartup stages, ms since process creation (${runs} launches)`);
  console.table(Object.fromEntries(stages.map(({ name, ...rest }) => [name, rest])), [
    "median",
    "min",
    "max",
  ]);
  if (processes) {
    console.log(
      `Memory at ${idleSeconds}s after interactive; CPU over the preceding ${CPU_WINDOW_SECONDS}s`,
    );
    console.table(processes);
    const own = processes.filter((row) => !row.kind.startsWith("external:"));
    const total = (key) => Math.round(own.reduce((sum, row) => sum + row[key], 0) * 10) / 10;
    console.log(`DJL processes: ${total("rssMb")} MB resident, ${total("cpuPercent")}% CPU`);
  }
  if (options.out) {
    writeFileSync(
      resolve(options.out),
      `${JSON.stringify({ runs: results.map((r) => r.stages), stages, processes }, null, 2)}\n`,
    );
  }
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 });
}
