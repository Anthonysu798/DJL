// FILE: remoteDesktop.ts
// Purpose: Shell scripts for "Take control": a KasmVNC + XFCE desktop on an SSH machine, reached
//          only through DJL's SSH tunnel.
// Layer: Machines SSH service (pure script builders and parsers)
//
// What the install leaves on the host:
//   - the pinned KasmVNC package (SHA-256 checked) and XFCE, from the system package manager
//   - djl-desktop: an unprivileged user with a locked password and no sudo, who runs the desktop
//   - /usr/local/lib/djl-desktop/session: a root-owned helper that starts, locks and stops it
//   - /etc/sudoers.d/djl-desktop: lets the SSH user run that one helper as djl-desktop, nothing
//     else (not written when the SSH user is root)
// KasmVNC listens on 127.0.0.1 only, over plain HTTP inside the SSH tunnel, behind a random
// password that DJL sends on stdin for each session and replaces when the viewer closes.

import { DOWNLOAD_FUNCTIONS, SHA256_PATTERN, shellQuote, wrapScript } from "./remoteCommands";

export const KASMVNC_VERSION = "1.5.2";

/** KasmVNC's published SHA-256 for each supported distro release and CPU. */
export const KASMVNC_PACKAGES: Readonly<
  Record<string, { readonly file: string; readonly amd64: string; readonly arm64: string }>
> = {
  "ubuntu:jammy": {
    file: "kasmvncserver_ubuntu_jammy_1.5.2_ARCH.deb",
    amd64: "a7fb93f4ce3cfc93a3ddd593c23a437d8929791a79e1598ff2901cc7020b3e8f",
    arm64: "c537cc8be5bb316fdb9144c8296cdc1e111ca735064e66bb208d986dd61e64f6",
  },
  "ubuntu:noble": {
    file: "kasmvncserver_ubuntu_noble_1.5.2_ARCH.deb",
    amd64: "89a5d1fbe9e032b122202be158a2b25f15c97e0a5b8dcf92a5e6835c7b7b2acd",
    arm64: "4d680f3d1eb77fb155ae67af7f9fa25d7fbd38a7f69ae146784c7f738e2eed1a",
  },
  "debian:bookworm": {
    file: "kasmvncserver_debian_bookworm_1.5.2_ARCH.deb",
    amd64: "5f4bfda43e89178782eac37ae463b1d95d16ac5e45da8b7989ec75404e764993",
    arm64: "b847429cbcf95736fdd5c3be682eea38cae4d689f012eec9c2d5f221b175d1c2",
  },
  "debian:trixie": {
    file: "kasmvncserver_debian_trixie_1.5.2_ARCH.deb",
    amd64: "6ed957163275088a5ce52b525f82f145014e3289699d576ce26745a4249407f8",
    arm64: "904615b506c517242f3da3ff2eacd349013fc8cdb2dc205e5e4dad4ec6f62fa9",
  },
};

export const DESKTOP_USER = "djl-desktop";
/** The KasmVNC login name inside the session; the password changes every session. */
export const DESKTOP_LOGIN = "djl";
export const DESKTOP_HELPER = "/usr/local/lib/djl-desktop/session";

export const DESKTOP_EXIT_DISK = 64;
export const DESKTOP_EXIT_CHECKSUM = 65;
export const DESKTOP_EXIT_NO_NETWORK = 66;
export const DESKTOP_EXIT_UNSUPPORTED = 67;
export const DESKTOP_EXIT_SUDO = 68;
export const DESKTOP_EXIT_NOT_INSTALLED = 69;

const DESKTOP_MIN_FREE_KB = 2 * 1024 * 1024;
/**
 * Prints KasmVNC's version only while the package is installed. After a remove, dpkg keeps it as
 * "deinstall ok config-files" and `dpkg-query -W` still prints its version with no binaries left.
 */
export const KASMVNC_INSTALLED_VERSION =
  "dpkg-query -W -f='${Status} ${Version}\\n' kasmvncserver 2>/dev/null | awk '$3 == \"installed\" {print $4}'";
const DESKTOP_MIN_MEM_MB = 512;
const SESSION_PASSWORD_PATTERN = /^[A-Za-z0-9]{24,128}$/;

export type DesktopSudoMode = "root" | "nopasswd" | "password" | "none";

const SUDO_MODE_FUNCTION = [
  "sudo_mode() {",
  '  if [ "$(id -u)" = 0 ]; then echo root',
  "  elif command -v sudo >/dev/null 2>&1 && sudo -n true >/dev/null 2>&1; then echo nopasswd",
  "  elif command -v sudo >/dev/null 2>&1; then echo password",
  "  else echo none; fi",
  "}",
];

/**
 * The only environment the desktop session gets. A root SSH login carries root's session bus
 * and runtime folder (DBUS_SESSION_BUS_ADDRESS, XDG_RUNTIME_DIR=/run/user/0); runuser keeps
 * them, and XFCE then waits forever on a bus djl-desktop may not open: a black screen.
 */
export const DESKTOP_CLEAN_ENV = "PATH=/usr/sbin:/usr/bin:/sbin:/bin LANG=C.UTF-8";

// Runs the helper as djl-desktop: directly when root, else through the sudoers rule (no prompt;
// sudo resets the environment itself).
const HELPER_FUNCTION = [
  "helper() {",
  `  [ -x ${DESKTOP_HELPER} ] || { echo "The remote desktop is not set up on this server." >&2; exit ${DESKTOP_EXIT_NOT_INSTALLED}; }`,
  `  if [ "$(id -u)" = 0 ]; then runuser -u ${DESKTOP_USER} -- env -i ${DESKTOP_CLEAN_ENV} ${DESKTOP_HELPER} "$@"`,
  `  else sudo -n -u ${DESKTOP_USER} ${DESKTOP_HELPER} "$@"; fi`,
  "}",
];

/** What the host is and whether the desktop can go there. Never needs sudo. */
export function buildDesktopInspectCommand(): string {
  return wrapScript([
    ...SUDO_MODE_FUNCTION,
    "if [ -r /etc/os-release ]; then . /etc/os-release; fi",
    'echo "distro=${ID:-}:${VERSION_CODENAME:-}"',
    'echo "pretty=${PRETTY_NAME:-$(uname -s)}"',
    'echo "arch=$(uname -m)"',
    'echo "sudo=$(sudo_mode)"',
    "echo \"mem_mb=$(awk '/^MemTotal:/ {print int($2/1024)}' /proc/meminfo 2>/dev/null)\"",
    "echo \"free_kb=$(df -Pk / 2>/dev/null | awk 'NR==2 {print $4}')\"",
    `echo "kasmvnc=$(${KASMVNC_INSTALLED_VERSION})"`,
    `echo "helper=$([ -x ${DESKTOP_HELPER} ] && echo yes)"`,
  ]);
}

export interface DesktopInspectReport {
  /** `<os-release ID>:<VERSION_CODENAME>`, e.g. "ubuntu:noble". */
  readonly distro: string;
  readonly prettyName: string;
  readonly arch: string;
  readonly sudo: DesktopSudoMode;
  readonly memMb: number | null;
  readonly freeMb: number | null;
  readonly installedVersion: string | null;
  readonly helperInstalled: boolean;
  /** Why the desktop can't be installed here, or null. */
  readonly unsupportedReason: string | null;
}

function keyValues(stdout: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of stdout.split("\n")) {
    const match = /^([a-z_]+)=(.*)$/.exec(line.trim());
    if (match) values.set(match[1]!, match[2]!.trim());
  }
  return values;
}

function debArch(arch: string): "amd64" | "arm64" | null {
  if (arch === "x86_64" || arch === "amd64") return "amd64";
  if (arch === "aarch64" || arch === "arm64") return "arm64";
  return null;
}

export function parseDesktopInspect(stdout: string): DesktopInspectReport {
  const values = keyValues(stdout);
  const number = (key: string) => {
    const value = Number.parseInt(values.get(key) ?? "", 10);
    return Number.isFinite(value) ? value : null;
  };
  const sudoValue = values.get("sudo");
  const sudo: DesktopSudoMode =
    sudoValue === "root" || sudoValue === "nopasswd" || sudoValue === "password"
      ? sudoValue
      : "none";
  const distro = values.get("distro") ?? "";
  const arch = values.get("arch") ?? "";
  const memMb = number("mem_mb");
  const freeKb = number("free_kb");
  const installed = values.get("kasmvnc") || null;
  const prettyName = values.get("pretty") || distro || "This system";
  let unsupportedReason: string | null = null;
  if (!(distro in KASMVNC_PACKAGES)) {
    unsupportedReason = `${prettyName} is not supported yet. The remote desktop needs Ubuntu 22.04 or 24.04, or Debian 12 or 13.`;
  } else if (debArch(arch) === null) {
    unsupportedReason = `The remote desktop has no build for this CPU (${arch || "unknown"}).`;
  } else if (memMb !== null && memMb < DESKTOP_MIN_MEM_MB) {
    unsupportedReason = `This server has ${memMb} MB of memory. A desktop needs at least ${DESKTOP_MIN_MEM_MB} MB.`;
  } else if (sudo === "none") {
    unsupportedReason = "Installing the desktop needs root or sudo, and this user has neither.";
  }
  return {
    distro,
    prettyName,
    arch,
    sudo,
    memMb,
    freeMb: freeKb === null ? null : Math.floor(freeKb / 1024),
    installedVersion: installed,
    helperInstalled: values.get("helper") === "yes",
    unsupportedReason,
  };
}

// The helper djl-desktop runs. Owned by root, so neither user can change what sudo lets them run.
const SESSION_HELPER = String.raw`#!/bin/sh
# DJL remote desktop helper. Installed by DJL, owned by root, run as djl-desktop.
#   start   reads a new password on stdin, starts the desktop if needed, prints its port
#   lock    swaps the password for a random one nobody knows (the viewer closed)
#   stop    ends the desktop session
#   status  prints the running session's port, or none
# Start from an empty environment: whatever the caller's login carried (root's session bus and
# runtime folder above all) would reach the desktop, which then cannot start.
[ "$DJL_DESKTOP_ENV" = clean ] || exec /usr/bin/env -i DJL_DESKTOP_ENV=clean PATH=/usr/sbin:/usr/bin:/sbin:/bin LANG=C.UTF-8 /bin/sh "$0" "$@"
set -u
umask 077
[ "$(id -un)" = djl-desktop ] || { echo "Run this as djl-desktop." >&2; exit 1; }
HOME="$(getent passwd djl-desktop | cut -d: -f6)"
USER=djl-desktop
LOGNAME=djl-desktop
SHELL=/bin/sh
export HOME USER LOGNAME SHELL
cd "$HOME" || exit 1
V="$HOME/.vnc"
mkdir -p "$V" || exit 1

set_password() {
  printf '%s\n%s\n' "$1" "$1" | kasmvncpasswd -u djl -wo >/dev/null 2>&1
}
random_password() {
  head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n' | cut -c1-64
}
running_display() {
  vncserver -list 2>/dev/null | awk '/^:[0-9]+/ {sub(":", "", $1); print $1; exit}'
}
desktop_alive() {
  ps -u djl-desktop -o comm= 2>/dev/null | grep -qx xfce4-session
}
listeners() {
  ss -ltnH 2>/dev/null | awk '{print $4}'
}
# True when 127.0.0.1:<port> is listened on by djl-desktop itself, not by another local user who
# took the port first (who would then receive the session password).
own_listener() {
  ss -ltnHe 2>/dev/null | awk -v a="127.0.0.1:$1" -v u="uid:$(id -u)" '$4 == a { for (i = 5; i <= NF; i++) if ($i == u) f = 1 } END { exit !f }'
}
# KasmVNC loads a certificate even with TLS off. Its own one keeps the desktop user out of the
# ssl-cert group, which can read the host's shared snakeoil key.
ensure_cert() {
  [ -s "$V/djl-tls.key" ] && [ -s "$V/djl-tls.pem" ] && return 0
  openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj /CN=localhost \
    -keyout "$V/djl-tls.key" -out "$V/djl-tls.pem" >/dev/null 2>&1
}
stop_all() {
  for n in $(vncserver -list 2>/dev/null | awk '/^:[0-9]+/ {sub(":", "", $1); print $1}'); do
    vncserver -kill ":$n" >/dev/null 2>&1
  done
  rm -f "$V/djl-port"
}

[ "$#" -gt 0 ] || set -- ""
case "$1" in
  start)
    IFS= read -r pw || { echo "No session password on stdin." >&2; exit 1; }
    case "$pw" in *[!A-Za-z0-9]*|"") echo "Bad session password." >&2; exit 1 ;; esac
    [ "$(printf %s "$pw" | wc -c)" -ge 24 ] || { echo "Bad session password." >&2; exit 1; }
    set_password "$pw" || { echo "Could not set the desktop password." >&2; exit 1; }
    n="$(running_display)"
    # Rejoin a running session, unless its desktop has gone (then start a fresh one).
    if [ -n "$n" ] && [ -s "$V/djl-port" ] && desktop_alive && own_listener "$(cat "$V/djl-port")"; then
      port="$(cat "$V/djl-port")"
      echo "DJL_DESKTOP port=$port display=$n"
      exit 0
    fi
    stop_all
    ensure_cert || { echo "Could not make the desktop certificate." >&2; exit 1; }
    n=10
    while :; do
      port=$((6900 + n))
      if [ ! -e "/tmp/.X11-unix/X$n" ] && [ ! -e "/tmp/.X$n-lock" ] && ! listeners | grep -q ":$port\$"; then break; fi
      n=$((n + 1))
      [ "$n" -le 60 ] || { echo "No free display for the desktop." >&2; exit 1; }
    done
    cat > "$V/kasmvnc.yaml" <<YAML
network:
  protocol: http
  interface: 127.0.0.1
  websocket_port: $port
  use_ipv4: true
  use_ipv6: false
  ssl:
    pem_certificate: $V/djl-tls.pem
    pem_key: $V/djl-tls.key
    require_ssl: false
  udp:
    public_ip: 127.0.0.1
desktop:
  allow_resize: true
user_session:
  idle_timeout: 1800
data_loss_prevention:
  clipboard:
    server_to_client:
      size: 1048576
    client_to_server:
      size: 1048576
server:
  auto_shutdown:
    no_user_session_timeout: 1800
command_line:
  prompt: false
YAML
    vncserver ":$n" -select-de xfce > "$V/djl-start.log" 2>&1 || { tail -n 5 "$V/djl-start.log" >&2; exit 1; }
    tries=0
    until listeners | grep -qx "127.0.0.1:$port"; do
      tries=$((tries + 1))
      [ "$tries" -le 60 ] || { echo "The desktop did not start listening." >&2; stop_all; exit 1; }
      sleep 0.25
    done
    if ! own_listener "$port"; then
      echo "Another program took the desktop port, so DJL stopped." >&2
      stop_all
      exit 1
    fi
    if listeners | grep -Eq "^(0\.0\.0\.0|\*|\[::\]|::):$port\$"; then
      echo "The desktop listened beyond this server, so DJL stopped it." >&2
      stop_all
      exit 1
    fi
    echo "$port" > "$V/djl-port"
    echo "DJL_DESKTOP port=$port display=$n"
    ;;
  lock)
    set_password "$(random_password)"
    echo "DJL_DESKTOP locked"
    ;;
  stop)
    stop_all
    set_password "$(random_password)"
    echo "DJL_DESKTOP stopped"
    ;;
  status)
    n="$(running_display)"
    if [ -n "$n" ] && [ -s "$V/djl-port" ]; then echo "DJL_DESKTOP port=$(cat "$V/djl-port") display=$n"
    else echo "DJL_DESKTOP none"; fi
    ;;
  *)
    echo "Usage: session start|lock|stop|status" >&2
    exit 2
    ;;
esac
`;

export const DESKTOP_HELPER_SCRIPT = SESSION_HELPER;

function packageCaseLines(): ReadonlyArray<string> {
  const lines = ['case "$DISTRO:$DA" in'];
  for (const [distro, pin] of Object.entries(KASMVNC_PACKAGES)) {
    for (const arch of ["amd64", "arm64"] as const) {
      const sha = pin[arch];
      if (!SHA256_PATTERN.test(sha)) throw new Error(`Malformed KasmVNC checksum for ${distro}.`);
      lines.push(
        `  ${distro}:${arch}) PKG=${shellQuote(pin.file.replace("ARCH", arch))}; PSHA=${sha} ;;`,
      );
    }
  }
  lines.push(
    `  *) echo "The remote desktop does not support $DISTRO on $DA yet." >&2; exit ${DESKTOP_EXIT_UNSUPPORTED} ;;`,
    "esac",
  );
  return lines;
}

// Runs as root. $1 is the SSH user the sudoers rule is for ("root" writes no rule).
function privilegedInstallScript(): string {
  return [
    "set -u",
    "umask 022",
    "PATH=/usr/sbin:/usr/bin:/sbin:/bin",
    'U="$1"',
    'case "$U" in ""|*[!a-z0-9_.-]*|-*) echo "Unexpected user name." >&2; exit 1 ;; esac',
    ...DOWNLOAD_FUNCTIONS,
    "if [ -r /etc/os-release ]; then . /etc/os-release; fi",
    'DISTRO="${ID:-}:${VERSION_CODENAME:-}"',
    'DA="$(dpkg --print-architecture 2>/dev/null)"',
    ...packageCaseLines(),
    "free_kb=\"$(df -Pk / | awk 'NR==2 {print $4}')\"",
    `if [ -n "$free_kb" ] && [ "$free_kb" -lt ${DESKTOP_MIN_FREE_KB} ]; then echo "The desktop needs about 2 GB free on /." >&2; exit ${DESKTOP_EXIT_DISK}; fi`,
    'W="$(mktemp -d)" || exit 1',
    "trap 'rm -rf \"$W\"' EXIT",
    `if [ "$(${KASMVNC_INSTALLED_VERSION})" != "${KASMVNC_VERSION}-1" ]; then`,
    '  echo "DJL_STEP download"',
    `  fetch_url "https://github.com/kasmtech/KasmVNC/releases/download/v${KASMVNC_VERSION}/$PKG" "$W/$PKG" || { echo "This server could not download KasmVNC from github.com." >&2; exit ${DESKTOP_EXIT_NO_NETWORK}; }`,
    `  [ "$(sha256_of "$W/$PKG")" = "$PSHA" ] || { echo "The KasmVNC download failed its checksum and was deleted." >&2; exit ${DESKTOP_EXIT_CHECKSUM}; }`,
    "fi",
    'echo "DJL_STEP packages"',
    "export DEBIAN_FRONTEND=noninteractive",
    // Waits up to 5 minutes for unattended-upgrades instead of failing on a held dpkg lock.
    'APT="apt-get -o DPkg::Lock::Timeout=300 -y -qq"',
    '$APT update >/dev/null </dev/null || { echo "apt-get update failed." >&2; exit 1; }',
    "set -- xfce4 xfce4-terminal dbus-x11 xfonts-base iproute2",
    '[ -f "$W/$PKG" ] && set -- "$W/$PKG" "$@"',
    '$APT install --no-install-recommends "$@" >"$W/apt.log" 2>&1 </dev/null || { tail -n 5 "$W/apt.log" >&2; echo "Could not install the desktop packages." >&2; exit 1; }',
    'echo "DJL_STEP user"',
    `if ! id ${DESKTOP_USER} >/dev/null 2>&1; then useradd -m -s /bin/bash ${DESKTOP_USER} || exit 1; fi`,
    `passwd -l ${DESKTOP_USER} >/dev/null 2>&1`,
    // Older installs added the desktop user to ssl-cert; its own certificate replaced that.
    `gpasswd -d ${DESKTOP_USER} ssl-cert >/dev/null 2>&1`,
    // The desktop user must never get sudo, even if an image adds new users to a sudo group.
    `for g in sudo wheel admin; do gpasswd -d ${DESKTOP_USER} "$g" >/dev/null 2>&1; done`,
    `mkdir -p ${DESKTOP_HELPER.slice(0, DESKTOP_HELPER.lastIndexOf("/"))}`,
    `cat > "$W/session" <<'DJL_HELPER_EOF'`,
    SESSION_HELPER.trimEnd(),
    "DJL_HELPER_EOF",
    `install -o root -g root -m 0755 "$W/session" ${DESKTOP_HELPER} || exit 1`,
    'if [ "$U" != root ]; then',
    `  printf '%s\\n' "Defaults!${DESKTOP_HELPER} !requiretty" "$U ALL=(${DESKTOP_USER}) NOPASSWD: ${DESKTOP_HELPER}" > "$W/sudoers"`,
    '  visudo -cf "$W/sudoers" >/dev/null || { echo "The sudoers rule did not validate." >&2; exit 1; }',
    '  install -o root -g root -m 0440 "$W/sudoers" /etc/sudoers.d/djl-desktop || exit 1',
    "fi",
    'echo "DJL_STEP done"',
  ].join("\n");
}

function privilegedRemoveScript(): string {
  return [
    "set -u",
    "PATH=/usr/sbin:/usr/bin:/sbin:/bin",
    `pkill -u ${DESKTOP_USER} >/dev/null 2>&1`,
    "sleep 1",
    `pkill -9 -u ${DESKTOP_USER} >/dev/null 2>&1`,
    `rm -f /etc/sudoers.d/djl-desktop ${DESKTOP_HELPER}`,
    `rmdir ${DESKTOP_HELPER.slice(0, DESKTOP_HELPER.lastIndexOf("/"))} 2>/dev/null`,
    "export DEBIAN_FRONTEND=noninteractive",
    "apt-get -o DPkg::Lock::Timeout=300 -y -qq remove kasmvncserver >/dev/null 2>&1 </dev/null",
    // The user goes; their home folder stays, as an uninstall should not delete files.
    `userdel ${DESKTOP_USER} >/dev/null 2>&1`,
    'echo "DJL_STEP done"',
  ].join("\n");
}

// Runs a root script as root: directly, with passwordless sudo, or with the password from the
// first line of stdin (never argv). Exits DESKTOP_EXIT_SUDO when sudo refuses.
function asRoot(script: string): ReadonlyArray<string> {
  const quoted = shellQuote(script);
  return [
    ...SUDO_MODE_FUNCTION,
    'U="$(id -un)"',
    'case "$(sudo_mode)" in',
    `  root) sh -c ${quoted} djl-desktop "$U" ;;`,
    `  nopasswd) sudo -n sh -c ${quoted} djl-desktop "$U" ;;`,
    "  password)",
    '    IFS= read -r PW || PW=""',
    `    [ -n "$PW" ] || { echo "This server needs your sudo password." >&2; exit ${DESKTOP_EXIT_SUDO}; }`,
    `    printf '%s\\n' "$PW" | sudo -S -p '' -k -v >/dev/null 2>&1 || { echo "sudo refused the password, or this user may not use sudo." >&2; exit ${DESKTOP_EXIT_SUDO}; }`,
    `    printf '%s\\n' "$PW" | sudo -S -p '' -k sh -c ${quoted} djl-desktop "$U" ;;`,
    `  *) echo "This user has no sudo." >&2; exit ${DESKTOP_EXIT_SUDO} ;;`,
    "esac",
  ];
}

/** Installs KasmVNC, XFCE, the djl-desktop user, the helper and its sudoers rule. */
export function buildDesktopInstallCommand(): string {
  return wrapScript(asRoot(privilegedInstallScript()));
}

/** Removes the package, the helper, the sudoers rule and the user (not their files). */
export function buildDesktopRemoveCommand(): string {
  return wrapScript(asRoot(privilegedRemoveScript()));
}

/** Runs the helper; `start` reads the session password from stdin. */
export function buildDesktopSessionCommand(action: "start" | "lock" | "stop" | "status"): string {
  return wrapScript([...HELPER_FUNCTION, `helper ${action}`]);
}

export function isValidSessionPassword(password: string): boolean {
  return SESSION_PASSWORD_PATTERN.test(password);
}

/** The port the helper printed, or null for none/locked/stopped. */
export function parseDesktopSession(stdout: string): { port: number; display: number } | null {
  const match = /^DJL_DESKTOP port=(\d+) display=(\d+)$/m.exec(stdout);
  if (!match) return null;
  const port = Number.parseInt(match[1]!, 10);
  const display = Number.parseInt(match[2]!, 10);
  return port > 0 && port < 65536 ? { port, display } : null;
}
