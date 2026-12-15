// FILE: remoteCommands.ts
// Purpose: Pure builders for the shell commands that install, start, stop and inspect DJL on an
//          SSH host, and parsers for what they print. No IO.
// Layer: Machines SSH domain helpers
//
// Remote layout, all under $HOME with umask 077:
//   ~/.djl-remote/versions/<version>/   extracted bundles (current + one previous for rollback)
//   ~/.djl-remote/current -> versions/<version>
//   ~/.djl-remote/serve.log, serve.pid  output and pid of `djl serve`
//   ~/.djl-remote/.lock                 held while installing
//   ~/.djl/serve/ready.json, owner-token written by `djl serve` (its default base dir)
//   ~/.config/systemd/user/djl.service  when `djl serve service install` ran: then start, stop and
//                                        uninstall go through systemd so the service stays in charge

export const REMOTE_ROOT = "$HOME/.djl-remote";
export const REMOTE_DATA_DIR = "$HOME/.djl";

/** Single-quotes a value for POSIX sh (also valid in bash, zsh and fish). */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'"'"'`)}'`;
}

/** Wraps a script so it runs under sh whatever the user's login shell is. */
export function wrapScript(lines: ReadonlyArray<string>): string {
  return `sh -c ${shellQuote(lines.join("\n"))}`;
}

const VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._+-]{0,80}$/;

export function assertSafeVersion(version: string): string {
  if (!VERSION_PATTERN.test(version) || version.includes("..")) {
    throw new Error(`Refusing an unsafe bundle version: ${JSON.stringify(version)}`);
  }
  return version;
}

const PRELUDE = [
  "umask 077",
  `R="${REMOTE_ROOT}"`,
  `D="${REMOTE_DATA_DIR}"`,
  'READY="$D/serve/ready.json"',
];

// Shell functions shared by the scripts below.
const FUNCTIONS = [
  // The pid `djl serve` wrote into ready.json, if any.
  "ready_pid() {",
  '  [ -f "$READY" ] || return 0',
  `  tr -d "\\n" < "$READY" | sed -n "s/.*\\"pid\\"[^0-9]*\\([0-9][0-9]*\\).*/\\1/p"`,
  "}",
  // True when the pid is alive and (where /proc exists) is a DJL server.
  "is_djl() {",
  '  [ -n "$1" ] || return 1',
  '  kill -0 "$1" 2>/dev/null || return 1',
  // A process that exits between the check and the read is simply not ours: no error text.
  '  if [ -r "/proc/$1/cmdline" ]; then { tr "\\000" " " < "/proc/$1/cmdline"; } 2>/dev/null | grep -q "index.mjs"; fi',
  "}",
  'serve_running() { is_djl "$(ready_pid)"; }',
  // True when `djl serve service install` set up an enabled systemd user unit.
  'UNIT="$HOME/.config/systemd/user/djl.service"',
  "has_unit() {",
  '  [ -f "$UNIT" ] && command -v systemctl >/dev/null 2>&1 && systemctl --user is-enabled --quiet djl.service 2>/dev/null',
  "}",
  "stop_serve() {",
  "  if has_unit; then systemctl --user stop djl.service 2>/dev/null; fi",
  '  pids="$(ready_pid)"',
  '  [ -f "$R/serve.pid" ] && pids="$pids $(cat "$R/serve.pid")"',
  "  targets=",
  '  for p in $pids; do if is_djl "$p"; then kill -TERM "$p" 2>/dev/null; targets="$targets $p"; fi; done',
  '  live="$targets"',
  "  i=0",
  '  while [ -n "$live" ] && [ $i -lt 20 ]; do',
  "    still=",
  '    for p in $live; do kill -0 "$p" 2>/dev/null && still="$still $p"; done',
  '    live="$still"',
  '    [ -n "$live" ] && sleep 0.5',
  "    i=$((i+1))",
  "  done",
  // Then the whole process group setsid made, so agents and the gateway go too.
  '  for p in $targets; do kill -KILL -- "-$p" 2>/dev/null || kill -KILL "$p" 2>/dev/null; done',
  '  rm -f "$R/serve.pid" "$READY"',
  "}",
  "print_ready() {",
  '  printf "DJL_READY %s\\n" "$(tr -d "\\n" < "$READY")"',
  '  [ -f "$R/current/VERSION" ] && printf "DJL_VERSION %s\\n" "$(cat "$R/current/VERSION")"',
  "  return 0",
  "}",
  "start_serve() {",
  '  [ -x "$R/current/bin/djl" ] || { echo "DJL is not installed on this host." >&2; return 1; }',
  '  rm -f "$READY"',
  "  if has_unit; then",
  '    systemctl --user restart djl.service || { echo "systemctl could not start djl.service." >&2; return 1; }',
  "    i=0",
  "    while [ $i -lt 60 ]; do",
  '      if [ -s "$READY" ] && is_djl "$(ready_pid)"; then print_ready; return 0; fi',
  "      sleep 0.5",
  "      i=$((i+1))",
  "    done",
  '    echo "djl.service did not become ready within 30 seconds. Last log lines:" >&2',
  "    journalctl --user -u djl.service -n 40 --no-pager >&2 2>/dev/null",
  "    return 1",
  "  fi",
  '  cd "$HOME"',
  "  if command -v setsid >/dev/null 2>&1; then",
  '    nohup setsid "$R/current/bin/djl" serve --host 127.0.0.1 --name "$NAME" >> "$R/serve.log" 2>&1 < /dev/null &',
  "  else",
  '    nohup "$R/current/bin/djl" serve --host 127.0.0.1 --name "$NAME" >> "$R/serve.log" 2>&1 < /dev/null &',
  "  fi",
  "  pid=$!",
  '  echo "$pid" > "$R/serve.pid"',
  "  i=0",
  "  while [ $i -lt 60 ]; do",
  '    if [ -s "$READY" ] && is_djl "$(ready_pid)"; then print_ready; return 0; fi',
  '    if ! kill -0 "$pid" 2>/dev/null; then',
  '      echo "djl serve exited during startup. Last log lines:" >&2',
  '      tail -n 40 "$R/serve.log" >&2',
  "      return 1",
  "    fi",
  "    sleep 0.5",
  "    i=$((i+1))",
  "  done",
  '  echo "djl serve did not become ready within 30 seconds." >&2',
  "  return 1",
  "}",
];

/** Prints `key=value` lines: uname, version (when installed), running. */
export function buildInspectCommand(): string {
  return wrapScript([
    ...PRELUDE,
    ...FUNCTIONS,
    'echo "uname=$(uname -sm)"',
    '[ -f "$R/current/VERSION" ] && echo "version=$(cat "$R/current/VERSION")"',
    "if serve_running; then echo running=1; else echo running=0; fi",
  ]);
}

/**
 * Reads the bundle tarball from stdin and installs it under a lock: extract beside the current
 * version, stop the old server, switch `current`, keep one previous version, start, wait ready.
 */
export function buildInstallCommand(input: { version: string; machineName: string }): string {
  const version = assertSafeVersion(input.version);
  return wrapScript([
    ...PRELUDE,
    `V=${shellQuote(version)}`,
    `NAME=${shellQuote(input.machineName)}`,
    ...FUNCTIONS,
    'mkdir -p "$R/versions" || exit 1',
    // A lock older than 15 minutes belongs to an install that died.
    'if [ -d "$R/.lock" ] && [ -n "$(find "$R/.lock" -maxdepth 0 -mmin +15 2>/dev/null)" ]; then rmdir "$R/.lock"; fi',
    'mkdir "$R/.lock" 2>/dev/null || { echo "Another DJL install is running on this host." >&2; exit 75; }',
    "trap 'rmdir \"$R/.lock\" 2>/dev/null' EXIT",
    'T="$R/versions/.incoming-$$"',
    'rm -rf "$T" && mkdir -p "$T" || exit 1',
    'tar xzf - -C "$T" || { rm -rf "$T"; echo "Could not unpack the DJL bundle." >&2; exit 1; }',
    '[ -x "$T/bin/djl" ] && [ -x "$T/runtime/bun" ] || { rm -rf "$T"; echo "The DJL bundle is incomplete." >&2; exit 1; }',
    'previous=""',
    '[ -L "$R/current" ] && previous="$(basename "$(readlink "$R/current")")"',
    "stop_serve",
    'if [ "$previous" = "$V" ]; then previous=""; fi',
    'rm -rf "$R/versions/$V" && mv "$T" "$R/versions/$V" || exit 1',
    'ln -sfn "versions/$V" "$R/current" || exit 1',
    // Keep the new version and the one it replaced; delete the rest.
    'for dir in "$R"/versions/*; do',
    '  [ -d "$dir" ] || continue',
    '  name="$(basename "$dir")"',
    '  [ "$name" = "$V" ] || [ "$name" = "$previous" ] || rm -rf "$dir"',
    "done",
    "start_serve",
  ]);
}

/** Starts the installed server when it is not running, then prints its ready file and token. */
export function buildEnsureRunningCommand(input: { machineName: string }): string {
  return wrapScript([
    ...PRELUDE,
    `NAME=${shellQuote(input.machineName)}`,
    ...FUNCTIONS,
    "if serve_running; then print_ready; else start_serve || exit 1; fi",
    '[ -s "$D/serve/owner-token" ] || { echo "djl serve wrote no owner token." >&2; exit 1; }',
    'printf "DJL_TOKEN %s\\n" "$(tr -d " \\n\\r" < "$D/serve/owner-token")"',
  ]);
}

export function buildStopCommand(): string {
  return wrapScript([...PRELUDE, ...FUNCTIONS, "stop_serve"]);
}

export const LOG_TAIL_LINES = 300;

export function buildLogsCommand(): string {
  return wrapScript([...PRELUDE, `tail -n ${LOG_TAIL_LINES} "$R/serve.log" 2>/dev/null || true`]);
}

/** Removes the install and its service but keeps ~/.djl (chats, projects and AI accounts). */
export function buildUninstallCommand(): string {
  return wrapScript([
    ...PRELUDE,
    ...FUNCTIONS,
    "stop_serve",
    "if has_unit; then systemctl --user disable djl.service 2>/dev/null; fi",
    'if [ -f "$UNIT" ]; then rm -f "$UNIT"; systemctl --user daemon-reload 2>/dev/null; fi',
    'rm -rf "$R"',
  ]);
}

// Parsers

export type BundleArch = "x64" | "arm64";

export interface RemoteInspection {
  readonly os: string;
  readonly arch: string;
  readonly bundleArch: BundleArch | null;
  readonly installedVersion: string | null;
  readonly running: boolean;
}

/** `uname -m` → bundle arch; null for anything without a Linux bundle. */
export function bundleArchForMachine(machine: string): BundleArch | null {
  switch (machine.trim().toLowerCase()) {
    case "x86_64":
    case "amd64":
      return "x64";
    case "aarch64":
    case "arm64":
    case "armv8l":
      return "arm64";
    default:
      return null;
  }
}

export function parseInspectOutput(stdout: string): RemoteInspection {
  const values = new Map<string, string>();
  for (const line of stdout.split("\n")) {
    const index = line.indexOf("=");
    if (index > 0) values.set(line.slice(0, index).trim(), line.slice(index + 1).trim());
  }
  const [os = "", arch = ""] = (values.get("uname") ?? "").split(/\s+/);
  const version = values.get("version");
  return {
    os,
    arch,
    bundleArch: os === "Linux" ? bundleArchForMachine(arch) : null,
    installedVersion: version && version.length > 0 ? version : null,
    running: values.get("running") === "1",
  };
}

export function unsupportedHostMessage(inspection: RemoteInspection): string | null {
  if (inspection.os === "Linux" && inspection.bundleArch) return null;
  if (inspection.os === "Darwin") {
    return "macOS hosts are not supported yet. Install DJL on that Mac and share it with an access link instead.";
  }
  if (inspection.os === "Linux") {
    return `This Linux host's CPU (${inspection.arch || "unknown"}) is not supported. DJL runs on x86_64 and aarch64.`;
  }
  return `This host (${[inspection.os, inspection.arch].filter(Boolean).join(" ") || "unknown"}) is not supported. DJL machines need Linux on x86_64 or aarch64.`;
}

export interface ServeReadyInfo {
  readonly pid: number;
  readonly port: number;
  readonly version: string | null;
  readonly machineName: string | null;
}

/** Parses ready.json; null unless it has a numeric pid and a valid port. */
export function parseReadyJson(text: string): ServeReadyInfo | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const pid = record.pid;
  const port = record.port;
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return null;
  if (typeof port !== "number" || !Number.isInteger(port) || port <= 0 || port > 65535) return null;
  return {
    pid,
    port,
    version: typeof record.version === "string" ? record.version : null,
    machineName: typeof record.machineName === "string" ? record.machineName : null,
  };
}

export interface RemoteStartOutput {
  readonly ready: ServeReadyInfo | null;
  readonly installedVersion: string | null;
  readonly token: string | null;
}

/** Reads the `DJL_READY`, `DJL_VERSION` and `DJL_TOKEN` lines the scripts print. */
export function parseStartOutput(stdout: string): RemoteStartOutput {
  let ready: ServeReadyInfo | null = null;
  let installedVersion: string | null = null;
  let token: string | null = null;
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("DJL_READY ")) ready = parseReadyJson(trimmed.slice(10));
    else if (trimmed.startsWith("DJL_VERSION "))
      installedVersion = trimmed.slice(12).trim() || null;
    else if (trimmed.startsWith("DJL_TOKEN ")) token = trimmed.slice(10).trim() || null;
  }
  return { ready, installedVersion, token };
}

const TOKEN_PATTERNS: ReadonlyArray<RegExp> = [
  // key=value / key: value / "key": "value" for anything token-, secret- or password-like.
  /((?:token|secret|password|passwd|authorization|bearer|api[_-]?key)["']?\s*[:=]\s*["']?(?:Bearer\s+)?)([^\s"'&,;]+)/gi,
  // Bearer headers.
  /(Bearer\s+)([A-Za-z0-9._~+/=-]{8,})/g,
  // URL query tokens (?token=…, &wsToken=…).
  /([?&][A-Za-z]*[Tt]oken=)([^&\s"']+)/g,
];

/** Hides anything in server output that looks like a token or secret. */
export function redactLogText(text: string, extraSecrets: ReadonlyArray<string> = []): string {
  let result = text;
  for (const secret of extraSecrets) {
    if (secret.length >= 4) result = result.split(secret).join("[redacted]");
  }
  for (const pattern of TOKEN_PATTERNS) {
    result = result.replace(pattern, (_match, prefix: string) => `${prefix}[redacted]`);
  }
  // Long opaque strings (hex or base64url of 32+ chars) are almost always credentials.
  return result.replace(/\b[A-Za-z0-9_-]{40,}\b/g, (candidate) =>
    /[0-9]/.test(candidate) && /[A-Za-z]/.test(candidate) ? "[redacted]" : candidate,
  );
}

// Tunnel

export interface TunnelOptionsInput {
  readonly localPort: number;
  readonly remotePort: number;
}

/** ssh options for `ssh -N -L 127.0.0.1:<local>:127.0.0.1:<remote>`; auth options come from buildSshArgs. */
export function buildTunnelOptions(input: TunnelOptionsInput): ReadonlyArray<string> {
  for (const port of [input.localPort, input.remotePort]) {
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
      throw new Error(`Refusing an invalid tunnel port: ${port}`);
    }
  }
  return [
    "-N",
    "-o",
    "ExitOnForwardFailure=yes",
    "-o",
    "ServerAliveInterval=15",
    "-o",
    "ServerAliveCountMax=3",
    "-o",
    "ControlMaster=no",
    "-o",
    "ControlPath=none",
    "-L",
    `127.0.0.1:${input.localPort}:127.0.0.1:${input.remotePort}`,
  ];
}
