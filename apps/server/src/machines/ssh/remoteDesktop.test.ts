import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import {
  buildDesktopInspectCommand,
  buildDesktopInstallCommand,
  buildDesktopRemoveCommand,
  buildDesktopSessionCommand,
  DESKTOP_CLEAN_ENV,
  DESKTOP_HELPER,
  DESKTOP_HELPER_SCRIPT,
  isValidSessionPassword,
  KASMVNC_INSTALLED_VERSION,
  KASMVNC_PACKAGES,
  KASMVNC_VERSION,
  parseDesktopInspect,
  parseDesktopSession,
} from "./remoteDesktop";

const isWindows = process.platform === "win32";

/** `sh -n`: parses the script without running it. */
function syntaxError(script: string): string {
  const result = spawnSync("/bin/sh", ["-n"], { input: script, encoding: "utf8" });
  return result.status === 0 ? "" : result.stderr || `exit ${result.status}`;
}

/** The body of `sh -c '<body>'` as wrapScript quotes it. */
function unwrap(command: string): string {
  expect(command.startsWith("sh -c '")).toBe(true);
  return command.slice("sh -c '".length, -1).replaceAll("'\"'\"'", "'");
}

describe("remote desktop scripts", () => {
  it("pins every KasmVNC package to the pinned version with a SHA-256 per CPU", () => {
    for (const pin of Object.values(KASMVNC_PACKAGES)) {
      expect(pin.file).toContain(`_${KASMVNC_VERSION}_ARCH.deb`);
      expect(pin.amd64).toMatch(/^[0-9a-f]{64}$/);
      expect(pin.arm64).toMatch(/^[0-9a-f]{64}$/);
    }
    const install = buildDesktopInstallCommand();
    for (const pin of Object.values(KASMVNC_PACKAGES)) {
      expect(install).toContain(pin.amd64);
      expect(install).toContain(pin.arm64);
    }
    expect(install).toContain(`releases/download/v${KASMVNC_VERSION}/`);
  });

  it.skipIf(isWindows)("generates scripts that parse under sh, helper included", () => {
    for (const command of [
      buildDesktopInspectCommand(),
      buildDesktopInstallCommand(),
      buildDesktopRemoveCommand(),
      buildDesktopSessionCommand("start"),
      buildDesktopSessionCommand("lock"),
    ]) {
      expect(syntaxError(unwrap(command))).toBe("");
    }
    expect(syntaxError(DESKTOP_HELPER_SCRIPT)).toBe("");
  });

  it("keeps secrets off argv: sudo and session passwords come from stdin", () => {
    const install = unwrap(buildDesktopInstallCommand());
    expect(install).toContain("IFS= read -r PW");
    expect(install).toContain("sudo -S -p ''");
    expect(install).not.toMatch(/sudo -S[^|]*\$PW/);
    expect(DESKTOP_HELPER_SCRIPT).toContain("IFS= read -r pw");
    expect(DESKTOP_HELPER_SCRIPT).toContain("kasmvncpasswd -u djl -wo");
  });

  // A root SSH login carries root's session bus and runtime folder. When they reached the
  // desktop, XFCE waited forever on a bus djl-desktop may not open: Take control showed black.
  it.skipIf(isWindows)("runs the desktop helper with an empty environment, even as root", () => {
    for (const action of ["start", "lock", "stop", "status"] as const) {
      expect(unwrap(buildDesktopSessionCommand(action))).toContain(
        `runuser -u djl-desktop -- env -i ${DESKTOP_CLEAN_ENV} ${DESKTOP_HELPER} "$@"`,
      );
    }
    // The helper itself drops what it inherited, so a sudo setup that keeps the environment
    // gets the same result. Run its real preamble in a shell with root's login environment.
    const userCheck =
      '[ "$(id -un)" = djl-desktop ] || { echo "Run this as djl-desktop." >&2; exit 1; }';
    expect(DESKTOP_HELPER_SCRIPT).toContain(userCheck);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-desktop-helper-"));
    try {
      const file = path.join(dir, "session");
      fs.writeFileSync(file, DESKTOP_HELPER_SCRIPT.replace(userCheck, "env; exit 0"));
      const result = spawnSync("/bin/sh", [file, "status"], {
        encoding: "utf8",
        env: {
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          HOME: "/root",
          XDG_RUNTIME_DIR: "/run/user/0",
          DBUS_SESSION_BUS_ADDRESS: "unix:path=/run/user/0/bus",
          XDG_SESSION_ID: "11223",
          DISPLAY: ":0",
          SSH_AUTH_SOCK: "/tmp/ssh-root/agent.1",
        },
      });
      expect(result.status).toBe(0);
      const env = result.stdout.split("\n").filter(Boolean).toSorted();
      expect(env).toEqual(
        [
          "DJL_DESKTOP_ENV=clean",
          "LANG=C.UTF-8",
          "PATH=/usr/sbin:/usr/bin:/sbin:/bin",
          // Some shells export PWD on their own; nothing from the caller survives.
          ...env.filter(
            (line) =>
              line.startsWith("PWD=") || line.startsWith("SHLVL=") || line === "_=/usr/bin/env",
          ),
        ].toSorted(),
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejoins a running session only while its desktop is still alive", () => {
    expect(DESKTOP_HELPER_SCRIPT).toContain(
      "ps -u djl-desktop -o comm= 2>/dev/null | grep -qx xfce4-session",
    );
    expect(DESKTOP_HELPER_SCRIPT).toContain(
      'if [ -n "$n" ] && [ -s "$V/djl-port" ] && desktop_alive && own_listener "$(cat "$V/djl-port")"; then',
    );
  });

  it.skipIf(isWindows)(
    "trusts the desktop port only while djl-desktop itself listens on it",
    () => {
      const fn = /^own_listener\(\) \{\n[\s\S]*?\n\}\n/m.exec(DESKTOP_HELPER_SCRIPT)?.[0];
      expect(fn).toBeDefined();
      const bin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-ss-"));
      fs.writeFileSync(path.join(bin, "id"), "#!/bin/sh\necho 1001\n");
      const ownedWhen = (ssLines: string) => {
        fs.writeFileSync(path.join(bin, "ss"), `#!/bin/sh\nprintf '%s' '${ssLines}'\n`);
        for (const name of ["id", "ss"]) fs.chmodSync(path.join(bin, name), 0o755);
        return spawnSync("/bin/sh", ["-c", `${fn}own_listener 6910`], {
          env: { PATH: `${bin}:/usr/bin:/bin` },
        }).status;
      };
      try {
        const mine = "LISTEN 0 5 127.0.0.1:6910 0.0.0.0:* uid:1001 ino:1 sk:2 <->\n";
        const theirs = "LISTEN 0 5 127.0.0.1:6910 0.0.0.0:* uid:1002 ino:1 sk:2 <->\n";
        const otherPort = "LISTEN 0 5 127.0.0.1:69100 0.0.0.0:* uid:1001 ino:1 sk:2 <->\n";
        expect(ownedWhen(mine)).toBe(0);
        expect(ownedWhen(theirs)).toBe(1);
        // Root's sockets carry no uid field at all.
        expect(ownedWhen("LISTEN 0 5 127.0.0.1:6910 0.0.0.0:* ino:1 sk:2 <->\n")).toBe(1);
        expect(ownedWhen(otherPort)).toBe(1);
        expect(ownedWhen("")).toBe(1);
      } finally {
        fs.rmSync(bin, { recursive: true, force: true });
      }
      expect(DESKTOP_HELPER_SCRIPT).toContain('if ! own_listener "$port"; then');
    },
  );

  it("gives the desktop its own certificate instead of the host's ssl-cert group", () => {
    expect(DESKTOP_HELPER_SCRIPT).toContain("pem_key: $V/djl-tls.key");
    expect(DESKTOP_HELPER_SCRIPT).toContain("pem_certificate: $V/djl-tls.pem");
    const install = unwrap(buildDesktopInstallCommand());
    expect(install).not.toContain("usermod -aG ssl-cert");
    expect(install).toContain("gpasswd -d djl-desktop ssl-cert");
  });

  it.skipIf(isWindows)(
    "counts KasmVNC as installed only while dpkg says so, not after a remove",
    () => {
      const bin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-dpkg-"));
      const versionWhen = (status: string | null) => {
        const fake = path.join(bin, "dpkg-query");
        fs.writeFileSync(
          fake,
          status === null
            ? "#!/bin/sh\necho 'dpkg-query: no packages found' >&2\nexit 1\n"
            : `#!/bin/sh\nprintf '%s 1.5.2-1\\n' '${status}'\n`,
        );
        fs.chmodSync(fake, 0o755);
        return spawnSync("/bin/sh", ["-c", KASMVNC_INSTALLED_VERSION], {
          encoding: "utf8",
          env: { PATH: `${bin}:/usr/bin:/bin` },
        }).stdout.trim();
      };
      try {
        expect(versionWhen("install ok installed")).toBe("1.5.2-1");
        expect(versionWhen("deinstall ok config-files")).toBe("");
        expect(versionWhen("install ok half-configured")).toBe("");
        expect(versionWhen(null)).toBe("");
      } finally {
        fs.rmSync(bin, { recursive: true, force: true });
      }
      // Both the inspect and the install use it (the install's script is quoted twice).
      for (const command of [buildDesktopInspectCommand(), buildDesktopInstallCommand()]) {
        expect(command).toContain("${Status} ${Version}");
        expect(command).not.toContain("{Version}' kasmvncserver");
      }
    },
  );

  it("binds the desktop to localhost and limits sudo to the one helper", () => {
    expect(DESKTOP_HELPER_SCRIPT).toContain("interface: 127.0.0.1");
    expect(DESKTOP_HELPER_SCRIPT).toContain("require_ssl: false");
    expect(DESKTOP_HELPER_SCRIPT).toContain("listened beyond this server");
    const install = unwrap(buildDesktopInstallCommand());
    expect(install).toContain(`NOPASSWD: ${DESKTOP_HELPER}`);
    expect(install).toContain("visudo -cf");
    expect(install).toContain("install -o root -g root -m 0755");
    // The sudoers user name is checked before it is written.
    expect(install).toContain('case "$U" in ""|*[!a-z0-9_.-]*|-*)');
  });

  it("parses inspect output and explains unsupported hosts", () => {
    const ok = parseDesktopInspect(
      [
        "distro=ubuntu:noble",
        "pretty=Ubuntu 24.04.1 LTS",
        "arch=aarch64",
        "sudo=password",
        "mem_mb=3900",
        "free_kb=10485760",
        "kasmvnc=1.5.2-1",
        "helper=yes",
      ].join("\n"),
    );
    expect(ok).toMatchObject({
      sudo: "password",
      memMb: 3900,
      freeMb: 10240,
      installedVersion: "1.5.2-1",
      helperInstalled: true,
      unsupportedReason: null,
    });
    expect(
      parseDesktopInspect("distro=alpine:\npretty=Alpine Linux v3.20\narch=x86_64\nsudo=root")
        .unsupportedReason,
    ).toContain("Alpine Linux v3.20 is not supported");
    expect(
      parseDesktopInspect("distro=debian:bookworm\narch=riscv64\nsudo=root").unsupportedReason,
    ).toContain("riscv64");
    expect(
      parseDesktopInspect("distro=debian:bookworm\narch=x86_64\nsudo=root\nmem_mb=256")
        .unsupportedReason,
    ).toContain("256 MB");
    expect(
      parseDesktopInspect("distro=debian:bookworm\narch=x86_64\nsudo=bogus").unsupportedReason,
    ).toContain("root or sudo");
  });

  it("parses the helper's session line and rejects junk", () => {
    expect(parseDesktopSession("noise\nDJL_DESKTOP port=6910 display=10\n")).toEqual({
      port: 6910,
      display: 10,
    });
    expect(parseDesktopSession("DJL_DESKTOP locked")).toBeNull();
    expect(parseDesktopSession("DJL_DESKTOP port=70000 display=1")).toBeNull();
    expect(isValidSessionPassword("a".repeat(32))).toBe(true);
    expect(isValidSessionPassword("short")).toBe(false);
    expect(isValidSessionPassword(`${"a".repeat(30)}'; rm -rf /`)).toBe(false);
  });
});
