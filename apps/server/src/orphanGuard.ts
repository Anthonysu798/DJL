// FILE: orphanGuard.ts
// Purpose: Stops processes from outliving the process that was meant to stop them.
// Layer: Server process utility
// Exports: guardAgainstOrphan, watchForParentExit

import { spawn } from "node:child_process";
import type { Socket } from "node:net";

// Finalizers stop child processes on a normal shutdown, but they never run when this process is
// killed outright or crashes, so a child such as `opencode serve` would keep running with nothing
// left to stop it.
//
// The guard is a tiny shell process holding the read end of a pipe from this process. The pipe
// closes when this process ends for any reason; the guard's read then reaches end of input and
// it kills the child. It runs in its own process group and also ignores the usual termination
// signals, so a signal sent to this process's whole group never stops it.
//
// It must never kill anything else. It arms only if the pid has the same parent as the guard:
// the process that started them both or, if that has already died, the process that adopted
// them both. It kills only if that pid still has the same start time, so a wrong pid or one the
// system has since given to another process is left alone.
const GUARD_SCRIPT = [
  `trap '' TERM INT HUP`,
  `ppid=$(ps -o ppid= -p "$1" | tr -d ' ')`,
  `[ "$ppid" = "$PPID" ] || [ "$ppid" = "$(ps -o ppid= -p $$ | tr -d ' ')" ] || exit 0`,
  `started=$(ps -o lstart= -p "$1")`,
  `[ -n "$started" ] || exit 0`,
  `while read -r _; do :; done`,
  `[ "$(ps -o lstart= -p "$1")" = "$started" ] && kill -9 "$1"`,
].join("\n");

/**
 * Guards the child process `pid` until the returned function is called. Call it once the child
 * has exited or been killed.
 *
 * Does nothing on Windows, which has no equivalent shell to run the guard in.
 */
export function guardAgainstOrphan(pid: number): () => void {
  if (process.platform === "win32") return () => {};

  const guard = spawn("/bin/sh", ["-c", GUARD_SCRIPT, "sh", String(pid)], {
    stdio: ["pipe", "ignore", "ignore"],
    // Its own process group, so a signal sent to this process's group never reaches it, even
    // before the shell has set its trap.
    detached: true,
  });
  // Without a guard the child is no worse off than before; never let that take this process down.
  guard.on("error", () => {});
  guard.stdin.on("error", () => {});
  // The guard must not keep this process alive: outliving it is the guard's whole purpose.
  guard.unref();
  (guard.stdin as Socket).unref();

  return () => {
    // Kill the guard before closing its pipe, or the close would make it kill the child.
    guard.kill("SIGKILL");
    guard.stdin.destroy();
  };
}

const PARENT_CHECK_INTERVAL_MS = 2_000;

/**
 * Calls `onGone` once if the process that started this one exits first. Nothing notifies a
 * process that its parent was killed or crashed, but the system then hands it to a new parent,
 * so a changed parent id means the original is gone.
 *
 * Never fires on Windows, which keeps reporting the original parent id.
 */
export function watchForParentExit(
  onGone: () => void,
  getParentPid: () => number = () => process.ppid,
): void {
  const parentPid = getParentPid();
  const timer = setInterval(() => {
    if (getParentPid() === parentPid) return;
    clearInterval(timer);
    onGone();
  }, PARENT_CHECK_INTERVAL_MS);
  timer.unref();
}
