// FILE: remoteTools.ts
// Purpose: Pure builders for the scripts that check and install the tools agents need on an SSH
//          host (Node.js with npm, git, Claude Code, Codex), and the parser for what they print.
// Layer: Machines SSH domain helpers
//
// Everything lands under ~/.djl-remote/tools without sudo and without touching the user's dotfiles:
//   tools/node-v<version>-linux-<arch>/   the official Node.js tarball, SHA-256 checked
//   tools/node -> node-v…                  the one in use
//   tools/npm-global/                      npm's global prefix (CLIs survive a Node update)
// `djl serve` puts tools/node/bin and tools/npm-global/bin first on its PATH (start_serve and the
// bundle's launcher), so agents find them. Only git needs the system package manager: it is
// installed when the SSH user is root or has passwordless sudo, and reported as skipped otherwise.

import {
  ACQUIRE_INSTALL_LOCK,
  DOWNLOAD_FUNCTIONS,
  FUNCTIONS,
  PRELUDE,
  SHA256_PATTERN,
  shellQuote,
  wrapScript,
} from "./remoteCommands";

/** Node.js LTS the tools install pins, with each tarball's SHA-256 from nodejs.org's SHASUMS256.txt. */
export const NODE_RELEASE = {
  version: "26.15.0",
  sha256: {
    x64: "a531f5c08156828506cb0db029ef0ed4c4411482a2961763bcb1408ff2dbc0c0",
    arm64: "7fee839b2ac4e5f1ed4cf56c2e484b317e9ca8e06b7829fa10ba465a98251e67",
  },
} as const;

/** Agent CLIs, pinned; npm checks each tarball against the registry's integrity hash. */
export const AGENT_CLI_PACKAGES = {
  claude: "@anthropic-ai/claude-code@2.1.350",
  codex: "@openai/codex@0.178.0",
} as const;

export type RemoteToolId = "node" | "git" | "claude" | "codex";
export const REMOTE_TOOL_IDS: ReadonlyArray<RemoteToolId> = ["node", "git", "claude", "codex"];

export type RemoteSudoMode = "root" | "nopasswd" | "password" | "none";

/** Exit code when the host could not download Node.js or a package. */
export const TOOLS_EXIT_NO_NETWORK = 66;
/** Exit code when a download failed its checksum. */
export const TOOLS_EXIT_CHECKSUM = 65;
/** Exit code when the host lacks disk space for the tools. */
export const TOOLS_EXIT_DISK = 64;
/** Free space the tools need in $HOME: Node.js unpacked plus the agent CLIs. */
export const TOOLS_MIN_FREE_KB = 800 * 1024;

/** Puts the DJL tools first on PATH, the way `djl serve` sees them. */
const TOOLS_ENV = [
  'TL="$R/tools"',
  'PATH="$TL/node/bin:$TL/npm-global/bin:$PATH"',
  "export PATH",
  'if [ -d "$TL/npm-global" ]; then NPM_CONFIG_PREFIX="$TL/npm-global"; export NPM_CONFIG_PREFIX; fi',
];

// report_tools prints `key=value` lines: each tool's version, the sudo mode, package manager, space.
const REPORT_FUNCTIONS = [
  "first_version() {",
  `  sed -n "s/[^0-9]*\\([0-9][0-9]*\\.[0-9][0-9]*\\(\\.[0-9][0-9]*\\)\\{0,1\\}\\).*/\\1/p" | head -n 1`,
  "}",
  "tool_version() {",
  '  command -v "$1" >/dev/null 2>&1 || return 0',
  '  "$@" < /dev/null 2>/dev/null | first_version',
  "}",
  "sudo_mode() {",
  '  if [ "$(id -u)" = 0 ]; then echo root',
  "  elif command -v sudo >/dev/null 2>&1 && sudo -n true >/dev/null 2>&1; then echo nopasswd",
  "  elif command -v sudo >/dev/null 2>&1; then echo password",
  "  else echo none; fi",
  "}",
  "package_manager() {",
  "  for pm in apt-get dnf yum apk zypper; do",
  '    if command -v "$pm" >/dev/null 2>&1; then echo "$pm"; return 0; fi',
  "  done",
  "  echo none",
  "}",
  "report_tools() {",
  '  echo "node=$(tool_version node --version)"',
  '  echo "npm=$(tool_version npm --version)"',
  '  echo "git=$(tool_version git --version)"',
  '  echo "claude=$(tool_version claude --version)"',
  '  echo "codex=$(tool_version codex --version)"',
  '  echo "sudo=$(sudo_mode)"',
  '  echo "pm=$(package_manager)"',
  '  echo "free_kb=$(df -Pk "$HOME" 2>/dev/null | awk \'NR==2 {print $4}\')"',
  "}",
];

/** Reports which agent tools the host has (as DJL's server sees them) and how it can install more. */
export function buildToolsInspectCommand(): string {
  return wrapScript([...PRELUDE, ...TOOLS_ENV, ...REPORT_FUNCTIONS, "report_tools"]);
}

export interface NodeRelease {
  readonly version: string;
  readonly sha256: { readonly x64: string; readonly arm64: string };
}

export interface ToolsInstallInput {
  readonly tools: ReadonlyArray<RemoteToolId>;
  /** Defaults to NODE_RELEASE; tests pass their own. */
  readonly node?: NodeRelease;
  /** Passed to `djl serve --name` when the server restarts to pick up the new PATH. */
  readonly machineName: string;
}

// sys_install <apt/zypper name> <dnf/yum/apk name>: root or passwordless sudo only (returns 2
// without either, so the caller can say which command to run instead).
const SYSTEM_INSTALL_FUNCTION = [
  "sys_install() {",
  '  case "$(sudo_mode)" in root) S="" ;; nopasswd) S="sudo -n" ;; *) return 2 ;; esac',
  '  case "$(package_manager)" in',
  // Waits up to 5 minutes for unattended-upgrades instead of failing on a held dpkg lock.
  '    apt-get) $S env DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=300 update -qq >/dev/null && $S env DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=300 install -y -qq --no-install-recommends "$1" >/dev/null ;;',
  '    dnf) $S dnf install -y -q "$2" >/dev/null ;;',
  '    yum) $S yum install -y -q "$2" >/dev/null ;;',
  '    apk) $S apk add --no-cache -q "$2" >/dev/null ;;',
  '    zypper) $S zypper -n -q install "$1" >/dev/null ;;',
  "    *) return 1 ;;",
  "  esac",
  "}",
];

const GIT_INSTALL_LINES = [
  "if ! command -v git >/dev/null 2>&1; then",
  '  echo "DJL_STEP git"',
  "  sys_install git git; code=$?",
  '  if [ "$code" -eq 2 ]; then',
  '    echo "DJL_TOOL_SKIPPED git"',
  '  elif [ "$code" -ne 0 ]; then',
  '    echo "Could not install git with the system package manager." >&2; exit 1',
  "  fi",
  "fi",
];

function nodeInstallLines(node: NodeRelease): ReadonlyArray<string> {
  return [
    `NV=${shellQuote(node.version)}`,
    'case "$(uname -m)" in',
    `  x86_64|amd64) NA=x64; NSHA=${shellQuote(node.sha256.x64)} ;;`,
    `  aarch64|arm64) NA=arm64; NSHA=${shellQuote(node.sha256.arm64)} ;;`,
    '  *) echo "Node.js has no build for this CPU ($(uname -m))." >&2; exit 1 ;;',
    "esac",
    'NDIR="node-v$NV-linux-$NA"',
    // Checked by file, not by running node: a node that can't start must not loop re-downloads.
    'if [ ! -x "$TL/$NDIR/bin/node" ] || [ "$(readlink "$TL/node" 2>/dev/null)" != "$NDIR" ]; then',
    '  echo "DJL_STEP node"',
    '  NTGZ="$TL/.node-$$.tar.gz"',
    `  fetch_url "https://nodejs.org/dist/v$NV/$NDIR.tar.gz" "$NTGZ" || { rm -f "$NTGZ"; echo "This host could not download Node.js from nodejs.org." >&2; exit ${TOOLS_EXIT_NO_NETWORK}; }`,
    `  [ "$(sha256_of "$NTGZ")" = "$NSHA" ] || { rm -f "$NTGZ"; echo "The Node.js download failed its checksum and was deleted." >&2; exit ${TOOLS_EXIT_CHECKSUM}; }`,
    '  rm -rf "${TL:?}/$NDIR"',
    '  tar xzf "$NTGZ" -C "$TL" || { rm -rf "$NTGZ" "${TL:?}/$NDIR"; echo "Could not unpack Node.js." >&2; exit 1; }',
    '  rm -f "$NTGZ"',
    '  ln -sfn "$NDIR" "$TL/node"',
    // Older Node versions DJL installed; CLIs live in npm-global, so nothing else is lost.
    '  for dir in "$TL"/node-v*; do [ "$(basename "$dir")" = "$NDIR" ] || rm -rf "$dir"; done',
    "  changed=1",
    "fi",
    // Official Node builds need libatomic, which minimal images (Docker, some VPS) leave out.
    'if ! "$TL/node/bin/node" --version >/dev/null 2>&1; then',
    '  if "$TL/node/bin/node" --version 2>&1 | grep -q libatomic; then',
    "    sys_install libatomic1 libatomic; code=$?",
    '    if [ "$code" -eq 2 ]; then echo "Node.js needs the libatomic1 system package. Run on the server: sudo apt install libatomic1 (or sudo dnf install libatomic), then try again." >&2; exit 1; fi',
    '    [ "$code" -eq 0 ] || { echo "Could not install libatomic, which Node.js needs." >&2; exit 1; }',
    "  fi",
    '  "$TL/node/bin/node" --version >/dev/null 2>&1 || { echo "Node.js does not start on this host: $("$TL/node/bin/node" --version 2>&1 | head -n 1)" >&2; exit 1; }',
    "fi",
  ];
}

/**
 * Installs the chosen tools under the shared install lock. Claude Code and Codex bring Node.js
 * with them. When anything changed and DJL is running, restarts it so its agents see the tools.
 * Ends with the same report as the inspect command.
 */
export function buildToolsInstallCommand(input: ToolsInstallInput): string {
  const tools = new Set(input.tools.filter((tool) => REMOTE_TOOL_IDS.includes(tool)));
  if (tools.has("claude") || tools.has("codex")) tools.add("node");
  const node = input.node ?? NODE_RELEASE;
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(node.version)) throw new Error("Bad Node.js version.");
  for (const sha of Object.values(node.sha256)) {
    if (!SHA256_PATTERN.test(sha)) throw new Error("The pinned Node.js checksum is malformed.");
  }
  const clis = (["claude", "codex"] as const).filter((tool) => tools.has(tool));
  return wrapScript([
    ...PRELUDE,
    `NAME=${shellQuote(input.machineName)}`,
    ...FUNCTIONS,
    ...DOWNLOAD_FUNCTIONS,
    ...TOOLS_ENV,
    ...REPORT_FUNCTIONS,
    ...SYSTEM_INSTALL_FUNCTION,
    'mkdir -p "$R" "$TL" || exit 1',
    ...ACQUIRE_INSTALL_LOCK,
    'rm -f "$TL"/.node-*.tar.gz',
    'free_kb="$(df -Pk "$HOME" 2>/dev/null | awk \'NR==2 {print $4}\')"',
    `if [ -n "$free_kb" ] && [ "$free_kb" -lt ${TOOLS_MIN_FREE_KB} ]; then echo "This host needs at least 800 MB free in $HOME for the agent tools." >&2; exit ${TOOLS_EXIT_DISK}; fi`,
    "changed=",
    ...(tools.has("node") ? nodeInstallLines(node) : []),
    ...(tools.has("git") ? GIT_INSTALL_LINES : []),
    ...(clis.length > 0
      ? [
          'mkdir -p "$TL/npm-global"',
          'NPM_CONFIG_PREFIX="$TL/npm-global"',
          "export NPM_CONFIG_PREFIX",
          ...clis.flatMap((tool) => [
            `echo "DJL_STEP ${tool}"`,
            `npm install -g --no-fund --no-audit --loglevel=error ${shellQuote(AGENT_CLI_PACKAGES[tool])} >&2 || { echo "npm could not install ${AGENT_CLI_PACKAGES[tool]}. Is registry.npmjs.org reachable from this host?" >&2; exit ${TOOLS_EXIT_NO_NETWORK}; }`,
          ]),
          "changed=1",
        ]
      : []),
    // A running server keeps its old PATH: restart it so its agents find the new tools.
    'if [ -n "$changed" ] && serve_running; then',
    '  echo "DJL_STEP restart"',
    "  stop_serve",
    "  start_serve >/dev/null || exit 1",
    "fi",
    "report_tools",
  ]);
}

export interface RemoteToolsReport {
  readonly node: string | null;
  readonly npm: string | null;
  readonly git: string | null;
  readonly claude: string | null;
  readonly codex: string | null;
  readonly sudo: RemoteSudoMode;
  readonly packageManager: string | null;
  readonly freeMb: number | null;
  /** Tools the script could not install without a password (git without sudo). */
  readonly skipped: ReadonlyArray<RemoteToolId>;
}

export function parseToolsReport(stdout: string): RemoteToolsReport {
  const values = new Map<string, string>();
  const skipped: RemoteToolId[] = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("DJL_TOOL_SKIPPED ")) {
      const tool = trimmed.slice("DJL_TOOL_SKIPPED ".length).trim() as RemoteToolId;
      if (REMOTE_TOOL_IDS.includes(tool)) skipped.push(tool);
      continue;
    }
    const index = trimmed.indexOf("=");
    if (index > 0) values.set(trimmed.slice(0, index), trimmed.slice(index + 1).trim());
  }
  const version = (key: string) => {
    const value = values.get(key);
    return value && /^[0-9]+\.[0-9]+/.test(value) ? value : null;
  };
  const sudo = values.get("sudo");
  const pm = values.get("pm");
  const freeKb = Number(values.get("free_kb"));
  return {
    node: version("node"),
    npm: version("npm"),
    git: version("git"),
    claude: version("claude"),
    codex: version("codex"),
    sudo: sudo === "root" || sudo === "nopasswd" || sudo === "password" ? sudo : "none",
    packageManager: pm && pm !== "none" ? pm : null,
    freeMb: Number.isFinite(freeKb) && freeKb > 0 ? Math.floor(freeKb / 1024) : null,
    skipped,
  };
}
