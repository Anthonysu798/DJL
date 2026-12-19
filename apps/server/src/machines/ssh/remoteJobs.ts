// FILE: remoteJobs.ts
// Purpose: Long setups (install DJL, agent tools, remote desktop) run as jobs on the server
//          itself, detached from the SSH session that started them. Quitting DJL or a dropped
//          connection no longer kills an apt install halfway; DJL reads the result later.
// Layer: Machines (SSH remote scripts)

import { REMOTE_ROOT, wrapScript } from "./remoteCommands";

export type MachineJobKind = "install" | "tools" | "desktop";

export const MACHINE_JOB_KINDS: ReadonlyArray<MachineJobKind> = ["install", "tools", "desktop"];

const JOB_ID_PATTERN = /^(install|tools|desktop)-[0-9a-f]{32}$/;
const JOBS_DIR = `${REMOTE_ROOT}/jobs`;
const HEREDOC_END = "DJL_JOB_SCRIPT_EOF";
/** Error text kept per job: enough for the last lines of apt or curl. */
export const JOB_ERR_TAIL_BYTES = 4000;

export function isMachineJobId(id: string): boolean {
  return JOB_ID_PATTERN.test(id);
}

function jobDir(jobId: string): string {
  if (!isMachineJobId(jobId)) throw new Error(`Refusing an unexpected job id: ${jobId}`);
  return `${JOBS_DIR}/${jobId}`;
}

/**
 * Starts `command` (a `sh -c '…'` from wrapScript) as a job that outlives this SSH session and
 * prints `DJL_JOB started`. The first line of stdin (a sudo password, or empty) reaches the job
 * through a pipe: never a file, never argv. Starting an existing job id does nothing.
 */
export function buildJobStartCommand(input: { jobId: string; command: string }): string {
  const dir = jobDir(input.jobId);
  if (input.command.split("\n").includes(HEREDOC_END)) {
    throw new Error("The job script contains its own end marker.");
  }
  return wrapScript([
    "set -u",
    "umask 077",
    `J="${dir}"`,
    'if [ -e "$J" ]; then echo "DJL_JOB started"; exit 0; fi',
    `mkdir -p "${JOBS_DIR}" "$J" || exit 1`,
    // Results nobody came back for go after a week.
    `find "${JOBS_DIR}" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} + 2>/dev/null`,
    `cat > "$J/run.sh" <<'${HEREDOC_END}'`,
    input.command,
    HEREDOC_END,
    'IFS= read -r IN || IN=""',
    // setsid: its own session, so the SSH session ending sends it no hangup.
    'DETACH=""; if command -v setsid >/dev/null 2>&1; then DETACH=setsid; fi',
    `printf '%s\\n' "$IN" | $DETACH nohup sh -c 'sh "$1/run.sh" >"$1/out" 2>"$1/err"; echo $? >"$1/exit.tmp"; mv "$1/exit.tmp" "$1/exit"' djl-job "$J" >/dev/null 2>&1 &`,
    'echo "$!" > "$J/pid"',
    'IN=""',
    'echo "DJL_JOB started"',
  ]);
}

/** Prints the job's state; once finished, its exit code, stdout and the tail of its stderr. */
export function buildJobStatusCommand(jobId: string): string {
  const dir = jobDir(jobId);
  return wrapScript([
    "set -u",
    `J="${dir}"`,
    "report_done() {",
    '  echo "DJL_JOB state=done exit=$(cat "$J/exit")"',
    '  echo "DJL_JOB_OUT"; cat "$J/out" 2>/dev/null',
    `  echo "DJL_JOB_ERR"; tail -c ${JOB_ERR_TAIL_BYTES} "$J/err" 2>/dev/null`,
    "}",
    'if [ ! -d "$J" ]; then echo "DJL_JOB state=missing"; exit 0; fi',
    'if [ -f "$J/exit" ]; then report_done; exit 0; fi',
    'pid="$(cat "$J/pid" 2>/dev/null)"',
    'if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then',
    '  echo "DJL_JOB state=running"',
    '  echo "DJL_JOB_OUT"; cat "$J/out" 2>/dev/null',
    "  exit 0",
    "fi",
    // It may have finished between the two checks.
    "sleep 1",
    'if [ -f "$J/exit" ]; then report_done; exit 0; fi',
    'echo "DJL_JOB state=lost"',
    `echo "DJL_JOB_ERR"; tail -c ${JOB_ERR_TAIL_BYTES} "$J/err" 2>/dev/null`,
  ]);
}

/** Deletes the job's folder once DJL has its result. */
export function buildJobCleanupCommand(jobId: string): string {
  return wrapScript([`rm -rf "${jobDir(jobId)}"`]);
}

export type MachineJobStatus =
  | { readonly state: "running"; readonly out: string }
  | {
      readonly state: "done";
      readonly exitCode: number;
      readonly out: string;
      readonly err: string;
    }
  | { readonly state: "lost"; readonly err: string }
  | { readonly state: "missing" };

/** Parses buildJobStatusCommand's output; null when it is not one. */
export function parseJobStatus(stdout: string): MachineJobStatus | null {
  const lines = stdout.split("\n");
  const head = lines.findIndex((line) => line.startsWith("DJL_JOB state="));
  if (head === -1) return null;
  const match = /^DJL_JOB state=(running|done|lost|missing)(?: exit=(-?\d+))?$/.exec(lines[head]!);
  if (!match) return null;
  const outAt = lines.indexOf("DJL_JOB_OUT", head);
  const errAt = lines.indexOf("DJL_JOB_ERR", head);
  const section = (start: number, end: number) =>
    start === -1 ? "" : lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
  const out = section(outAt, errAt);
  const err = section(errAt, -1);
  switch (match[1]) {
    case "running":
      return { state: "running", out };
    case "done": {
      const exitCode = Number.parseInt(match[2] ?? "", 10);
      return Number.isFinite(exitCode) ? { state: "done", exitCode, out, err } : null;
    }
    case "lost":
      return { state: "lost", err };
    default:
      return { state: "missing" };
  }
}

/** The last DJL_STEP a running job printed, for progress. */
export function lastJobStep(out: string): string | null {
  const steps = [...out.matchAll(/^DJL_STEP (\S+)/gm)];
  return steps.length > 0 ? steps[steps.length - 1]![1]! : null;
}
