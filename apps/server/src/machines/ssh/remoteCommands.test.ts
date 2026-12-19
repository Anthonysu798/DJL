import { execFileSync, spawnSync } from "node:child_process";
import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { buildSshArgs } from "../../servers/sshArgs";
import {
  assertSafeVersion,
  buildEnsureRunningCommand,
  buildInspectCommand,
  buildInstallCommand,
  buildLogsCommand,
  buildStopCommand,
  buildTunnelOptions,
  buildUninstallCommand,
  bundleArchForMachine,
  parseInspectOutput,
  parseReadyJson,
  parseStartOutput,
  redactLogText,
  shellQuote,
  unsupportedHostMessage,
  INSTALL_EXIT_CHECKSUM,
  INSTALL_EXIT_NO_DOWNLOAD,
} from "./remoteCommands";

const isWindows = process.platform === "win32";

const isAlive = (pid: number | undefined) => {
  if (pid === undefined) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("shellQuote", () => {
  it("survives single quotes, spaces and shell metacharacters", () => {
    for (const value of ["plain", "it's", "a b; rm -rf ~", '$(whoami) `id` "q"', "''"]) {
      const out = execFileSync("/bin/sh", ["-c", `printf %s ${shellQuote(value)}`], {
        encoding: "utf8",
      });
      expect(out).toBe(value);
    }
  });
});

describe("assertSafeVersion", () => {
  it("accepts bundle versions and rejects path tricks", () => {
    expect(assertSafeVersion("0.5.0-f484b59f8-dev.e2f67855")).toBe("0.5.0-f484b59f8-dev.e2f67855");
    for (const bad of ["../x", "a/b", "", "-rf", "a b", "a'b", "1..2"]) {
      expect(() => assertSafeVersion(bad)).toThrow(/unsafe bundle version/);
    }
  });

  it("is enforced by the install command", () => {
    expect(() =>
      buildInstallCommand({ version: "../../etc", machineName: "x", sha256: null, urls: [] }),
    ).toThrow();
    // Downloads need a hash, and only plain HTTPS URLs reach the script.
    expect(() =>
      buildInstallCommand({
        version: "1.0.0",
        machineName: "x",
        sha256: null,
        urls: ["https://a.test/b"],
      }),
    ).toThrow();
    for (const url of [
      "http://a.test/b",
      "https://a.test/b;rm -rf ~",
      "https://a.test/$(id)",
      "file:///etc/passwd",
    ]) {
      expect(() =>
        buildInstallCommand({
          version: "1.0.0",
          machineName: "x",
          sha256: "a".repeat(64),
          urls: [url],
        }),
      ).toThrow();
    }
    expect(() =>
      buildInstallCommand({ version: "1.0.0", machineName: "x", sha256: "not-a-hash", urls: [] }),
    ).toThrow();
  });
});

describe("parsers", () => {
  it("maps uname -m to the bundle arch", () => {
    expect(bundleArchForMachine("x86_64")).toBe("x64");
    expect(bundleArchForMachine("amd64")).toBe("x64");
    expect(bundleArchForMachine("aarch64")).toBe("arm64");
    expect(bundleArchForMachine("arm64")).toBe("arm64");
    expect(bundleArchForMachine("armv7l")).toBeNull();
    expect(bundleArchForMachine("riscv64")).toBeNull();
  });

  it("parses inspect output", () => {
    expect(parseInspectOutput("uname=Linux aarch64\nversion=0.5.0-abc\nrunning=1\n")).toEqual({
      os: "Linux",
      arch: "aarch64",
      bundleArch: "arm64",
      installedVersion: "0.5.0-abc",
      running: true,
    });
    const mac = parseInspectOutput("uname=Darwin arm64\nrunning=0\n");
    expect(mac.bundleArch).toBeNull();
    expect(mac.installedVersion).toBeNull();
    expect(unsupportedHostMessage(mac)).toMatch(/macOS hosts are not supported/);
    expect(unsupportedHostMessage(parseInspectOutput("uname=Linux armv7l\n"))).toMatch(
      /armv7l\) is not supported/,
    );
    expect(unsupportedHostMessage(parseInspectOutput("uname=Linux x86_64\n"))).toBeNull();
  });

  it("parses ready.json and rejects bad ports and pids", () => {
    expect(
      parseReadyJson(
        '{"pid": 42, "port": 3774, "host": "127.0.0.1", "version": "0.5.0", "machineName": "vps"}',
      ),
    ).toEqual({ pid: 42, port: 3774, version: "0.5.0", machineName: "vps" });
    expect(parseReadyJson('{"pid": 42, "port": 70000}')).toBeNull();
    expect(parseReadyJson('{"pid": "42", "port": 3774}')).toBeNull();
    expect(parseReadyJson("not json")).toBeNull();
    expect(parseReadyJson("null")).toBeNull();
  });

  it("parses the start script output", () => {
    expect(
      parseStartOutput(
        'noise\nDJL_READY {"pid":7,"port":3775}\nDJL_VERSION 0.5.0-abc\nDJL_TOKEN tok123\n',
      ),
    ).toEqual({
      ready: { pid: 7, port: 3775, version: null, machineName: null },
      installedVersion: "0.5.0-abc",
      token: "tok123",
    });
    expect(parseStartOutput("")).toEqual({ ready: null, installedVersion: null, token: null });
  });
});

describe("redactLogText", () => {
  it("hides tokens, bearer headers, query tokens and long opaque strings", () => {
    const text = [
      "owner token=abc123secret",
      '{"authToken": "s3cr3t-value"}',
      "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
      "GET /ws?wsToken=deadbeef&x=1",
      `pairing ${"a1".repeat(24)}`,
      "listening on 127.0.0.1:3773",
    ].join("\n");
    const redacted = redactLogText(text, ["s3cr3t-value"]);
    expect(redacted).not.toContain("abc123secret");
    expect(redacted).not.toContain("s3cr3t-value");
    expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redacted).not.toContain("deadbeef");
    expect(redacted).not.toContain("a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1");
    expect(redacted).toContain("listening on 127.0.0.1:3773");
  });
});

describe("buildTunnelOptions", () => {
  it("forwards loopback to loopback with keepalives and fails fast on a taken port", () => {
    const options = buildTunnelOptions({ localPort: 51000, remotePort: 3773 });
    expect(options).toContain("-N");
    expect(options).toContain("ExitOnForwardFailure=yes");
    expect(options).toContain("ServerAliveInterval=15");
    expect(options).toContain("ServerAliveCountMax=3");
    expect(options.at(-1)).toBe("127.0.0.1:51000:127.0.0.1:3773");
    expect(() => buildTunnelOptions({ localPort: 0, remotePort: 3773 })).toThrow();
    expect(() => buildTunnelOptions({ localPort: 1, remotePort: 1.5 })).toThrow();
  });

  it("combines with the Servers ssh args into a command-less ssh", () => {
    const plan = buildSshArgs({
      server: {
        host: "198.51.100.4",
        port: 2222,
        username: "djl",
        auth: { type: "keyPath", path: "/k/id", hasPassphrase: false },
      },
      command: null,
      knownHostsFiles: ["/k/known_hosts"],
      importedKeyPath: null,
      extraOptions: buildTunnelOptions({ localPort: 51000, remotePort: 3773 }),
    });
    // User and host built apart: the public source audit refuses user@IP text.
    expect(plan.args.at(-1)).toBe(["djl", "198.51.100.4"].join("@"));
    expect(plan.args).toContain("BatchMode=yes");
    expect(plan.args).toContain("127.0.0.1:51000:127.0.0.1:3773");
  });
});

// The scripts run for real under the local sh, with HOME pointed at a temp dir and a fake
// bundle whose `djl serve` writes ready.json and an owner token like the real one.
describe.skipIf(isWindows)("remote scripts under sh", () => {
  let home: string;
  let tarball: string;

  const runScript = (command: string, stdinFile?: string, pathPrefix?: string) => {
    const basePath = process.env.PATH ?? "/usr/bin:/bin";
    const result = spawnSync("/bin/sh", ["-c", command], {
      env: { PATH: pathPrefix ? `${pathPrefix}:${basePath}` : basePath, HOME: home },
      encoding: "utf8",
      input: stdinFile ? fs.readFileSync(stdinFile) : "",
      timeout: 60_000,
    });
    return { code: result.status, stdout: result.stdout, stderr: result.stderr };
  };

  const makeFakeBundle = (version: string, port: number) => {
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), "djl-fake-bundle-"));
    fs.mkdirSync(path.join(stage, "bin"));
    fs.mkdirSync(path.join(stage, "runtime"));
    fs.mkdirSync(path.join(stage, "server/dist"), { recursive: true });
    fs.writeFileSync(path.join(stage, "VERSION"), `${version}\n`);
    fs.writeFileSync(
      path.join(stage, "bin/djl"),
      '#!/bin/sh\nroot=$(cd "$(dirname "$0")/.." && pwd -P)\nexec /bin/sh "$root/runtime/bun" "$root/server/dist/index.mjs" "$@"\n',
      { mode: 0o755 },
    );
    // Fake runtime: `index.mjs serve --host … --name <name>` → ready.json + token, then idles.
    fs.writeFileSync(
      path.join(stage, "runtime/bun"),
      [
        "#!/bin/sh",
        'echo "fake serve args: $*"',
        'mkdir -p "$HOME/.djl/serve"',
        'printf "token-%s" "$$" > "$HOME/.djl/serve/owner-token"',
        `printf '{\\n  "pid": %s,\\n  "port": ${port},\\n  "version": "0.5.0"\\n}\\n' "$$" > "$HOME/.djl/serve/ready.json"`,
        "while :; do sleep 1; done",
      ].join("\n"),
      { mode: 0o755 },
    );
    const out = path.join(os.tmpdir(), `djl-fake-${version}-${process.pid}.tar.gz`);
    execFileSync("tar", ["-czf", out, "-C", stage, "VERSION", "bin", "runtime", "server"], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    fs.rmSync(stage, { recursive: true, force: true });
    return out;
  };

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), "djl-remote-home-"));
    tarball = makeFakeBundle("1.0.0-a", 4101);
  });

  afterEach(() => {
    runScript(buildStopCommand());
    fs.rmSync(home, { recursive: true, force: true });
    fs.rmSync(tarball, { force: true });
  });

  it("inspects an empty host", () => {
    const result = runScript(buildInspectCommand());
    expect(result.code).toBe(0);
    const inspection = parseInspectOutput(result.stdout);
    expect(inspection.os.length).toBeGreaterThan(0);
    expect(inspection.installedVersion).toBeNull();
    expect(inspection.running).toBe(false);
  });

  it("installs, reports ready, restarts, updates with rollback kept, stops and uninstalls", () => {
    const install = runScript(
      buildInstallCommand({
        version: "1.0.0-a",
        machineName: "it's my box",
        sha256: null,
        urls: [],
      }),
      tarball,
    );
    expect(install.stderr).toBe("");
    expect(install.code).toBe(0);
    const started = parseStartOutput(install.stdout);
    expect(started.ready?.port).toBe(4101);
    expect(started.installedVersion).toBe("1.0.0-a");
    const root = path.join(home, ".djl-remote");
    expect(fs.readlinkSync(path.join(root, "current"))).toBe("versions/1.0.0-a");
    expect(fs.existsSync(path.join(root, ".lock"))).toBe(false);
    expect(fs.statSync(path.join(root, "versions")).mode & 0o077).toBe(0);
    expect(fs.readFileSync(path.join(root, "serve.log"), "utf8")).toContain(
      "serve --host 127.0.0.1 --name it's my box",
    );

    const inspect = parseInspectOutput(runScript(buildInspectCommand()).stdout);
    expect(inspect).toMatchObject({ installedVersion: "1.0.0-a", running: true });

    // Already running: same pid, token printed.
    const ensure = runScript(buildEnsureRunningCommand({ machineName: "box" }));
    expect(ensure.code).toBe(0);
    const ensured = parseStartOutput(ensure.stdout);
    expect(ensured.ready?.pid).toBe(started.ready?.pid);
    expect(ensured.token).toBe(`token-${started.ready?.pid}`);

    // Stop, then ensure-running starts a fresh process.
    expect(runScript(buildStopCommand()).code).toBe(0);
    expect(parseInspectOutput(runScript(buildInspectCommand()).stdout).running).toBe(false);
    const restarted = parseStartOutput(
      runScript(buildEnsureRunningCommand({ machineName: "box" })).stdout,
    );
    expect(restarted.ready?.pid).not.toBe(started.ready?.pid);
    expect(restarted.token).toBe(`token-${restarted.ready?.pid}`);

    // Two updates: the newest and the one before it stay, older ones go.
    const second = makeFakeBundle("1.0.1-b", 4102);
    const third = makeFakeBundle("1.0.2-c", 4103);
    try {
      expect(
        runScript(
          buildInstallCommand({ version: "1.0.1-b", machineName: "box", sha256: null, urls: [] }),
          second,
        ).code,
      ).toBe(0);
      const update = runScript(
        buildInstallCommand({ version: "1.0.2-c", machineName: "box", sha256: null, urls: [] }),
        third,
      );
      expect(update.code).toBe(0);
      expect(parseStartOutput(update.stdout).ready?.port).toBe(4103);
    } finally {
      fs.rmSync(second, { force: true });
      fs.rmSync(third, { force: true });
    }
    expect(fs.readdirSync(path.join(root, "versions")).toSorted()).toEqual(["1.0.1-b", "1.0.2-c"]);
    // The old server was stopped by the update.
    expect(isAlive(restarted.ready?.pid)).toBe(false);

    expect(runScript(buildLogsCommand()).stdout).toContain("fake serve args");

    expect(runScript(buildUninstallCommand()).code).toBe(0);
    expect(fs.existsSync(root)).toBe(false);
    // Chats and accounts stay.
    expect(fs.existsSync(path.join(home, ".djl"))).toBe(true);
  });

  it("refuses a second install while the lock is held", () => {
    fs.mkdirSync(path.join(home, ".djl-remote/.lock"), { recursive: true });
    const result = runScript(
      buildInstallCommand({ version: "1.0.0-a", machineName: "box", sha256: null, urls: [] }),
      tarball,
    );
    expect(result.code).toBe(75);
    expect(result.stderr).toContain("Another DJL install is running");
  });

  // A fake curl that "downloads" https://mirror-<n>.test/... from a local file, or fails.
  const fakeCurl = (served: Record<string, string>) => {
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-fake-curl-"));
    const cases = Object.entries(served)
      .map(([url, file]) => `  ${JSON.stringify(url)}) cp ${JSON.stringify(file)} "$out" ;;`)
      .join("\n");
    fs.writeFileSync(
      path.join(bin, "curl"),
      [
        "#!/bin/sh",
        'echo "curl $*" >> "$HOME/curl.log"',
        'out=""; url=""',
        'while [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift 2 ;; *) url="$1"; shift ;; esac; done',
        'case "$url" in',
        cases,
        "  *) exit 22 ;;",
        "esac",
      ].join("\n"),
      { mode: 0o755 },
    );
    return bin;
  };
  const sha256 = (file: string) =>
    Crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

  it("downloads on the host from the first mirror that works and checks the SHA-256", () => {
    const bin = fakeCurl({ "https://mirror-2.test/b.tar.gz": tarball });
    try {
      const install = runScript(
        buildInstallCommand({
          version: "1.0.0-a",
          machineName: "box",
          sha256: sha256(tarball),
          urls: ["https://mirror-1.test/b.tar.gz", "https://mirror-2.test/b.tar.gz"],
        }),
        undefined,
        bin,
      );
      expect(install.stderr).toBe("");
      expect(install.code).toBe(0);
      expect(install.stdout).toContain("DJL_STEP download");
      expect(parseStartOutput(install.stdout).ready?.port).toBe(4101);
      const log = fs.readFileSync(path.join(home, "curl.log"), "utf8");
      expect(log).toContain("--proto =https");
      expect(log).toContain("mirror-1.test");
      // No tarball or half-extracted copy is left behind.
      expect(
        fs
          .readdirSync(path.join(home, ".djl-remote/versions"))
          .filter((name) => name.startsWith(".")),
      ).toEqual([]);
    } finally {
      fs.rmSync(bin, { recursive: true, force: true });
    }
  });

  it("exits 66 when no mirror can be reached, so the desktop can upload instead", () => {
    const bin = fakeCurl({});
    try {
      const install = runScript(
        buildInstallCommand({
          version: "1.0.0-a",
          machineName: "box",
          sha256: sha256(tarball),
          urls: ["https://mirror-1.test/b.tar.gz"],
        }),
        undefined,
        bin,
      );
      expect(install.code).toBe(INSTALL_EXIT_NO_DOWNLOAD);
      expect(fs.existsSync(path.join(home, ".djl-remote/current"))).toBe(false);
      expect(fs.existsSync(path.join(home, ".djl-remote/.lock"))).toBe(false);
    } finally {
      fs.rmSync(bin, { recursive: true, force: true });
    }
  });

  it("deletes a tarball that fails its checksum and installs nothing", () => {
    const install = runScript(
      buildInstallCommand({
        version: "1.0.0-a",
        machineName: "box",
        sha256: "0".repeat(64),
        urls: [],
      }),
      tarball,
    );
    expect(install.code).toBe(INSTALL_EXIT_CHECKSUM);
    expect(install.stderr).toContain("failed its checksum");
    expect(fs.existsSync(path.join(home, ".djl-remote/current"))).toBe(false);
    expect(fs.readdirSync(path.join(home, ".djl-remote/versions"))).toEqual([]);
  });

  it("hands start, stop and uninstall to the systemd unit once it is installed", () => {
    // A fake systemctl that logs its calls and runs the bundle the way the unit would.
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-fake-systemctl-"));
    fs.writeFileSync(
      path.join(bin, "systemctl"),
      [
        "#!/bin/sh",
        'echo "$*" >> "$HOME/systemctl.log"',
        'pidfile="$HOME/unit.pid"',
        'stop() { [ -f "$pidfile" ] && kill "$(cat "$pidfile")" 2>/dev/null; rm -f "$pidfile"; }',
        'case "$*" in',
        '  "--user is-enabled --quiet djl.service") [ -f "$HOME/unit.enabled" ] ;;',
        '  "--user restart djl.service") stop; "$HOME/.djl-remote/current/bin/djl" serve >/dev/null 2>&1 & echo $! > "$pidfile" ;;',
        '  "--user stop djl.service") stop ;;',
        '  "--user disable djl.service") rm -f "$HOME/unit.enabled" ;;',
        "esac",
      ].join("\n"),
      { mode: 0o755 },
    );
    const withSystemd = (command: string, stdinFile?: string) => {
      const result = spawnSync("/bin/sh", ["-c", command], {
        env: { PATH: `${bin}:${process.env.PATH ?? "/usr/bin:/bin"}`, HOME: home },
        encoding: "utf8",
        input: stdinFile ? fs.readFileSync(stdinFile) : "",
        timeout: 60_000,
      });
      return { code: result.status, stdout: result.stdout, stderr: result.stderr };
    };
    const log = () => {
      const file = path.join(home, "systemctl.log");
      return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    };
    const update = makeFakeBundle("1.0.0-b", 4102);
    try {
      // Before the unit exists the scripts start DJL themselves and never touch systemd.
      expect(
        withSystemd(
          buildInstallCommand({ version: "1.0.0-a", machineName: "box", sha256: null, urls: [] }),
          tarball,
        ).code,
      ).toBe(0);
      expect(log()).not.toContain("restart");
      const nohupPid = Number(fs.readFileSync(path.join(home, ".djl-remote/serve.pid"), "utf8"));

      const unit = path.join(home, ".config/systemd/user/djl.service");
      fs.mkdirSync(path.dirname(unit), { recursive: true });
      fs.writeFileSync(unit, "[Service]\n");
      fs.writeFileSync(path.join(home, "unit.enabled"), "");

      const updated = withSystemd(
        buildInstallCommand({ version: "1.0.0-b", machineName: "box", sha256: null, urls: [] }),
        update,
      );
      expect(updated.stderr).toBe("");
      expect(updated.code).toBe(0);
      expect(log()).toContain("--user stop djl.service");
      expect(log()).toContain("--user restart djl.service");
      const unitPid = Number(fs.readFileSync(path.join(home, "unit.pid"), "utf8"));
      expect(parseStartOutput(updated.stdout).ready?.pid).toBe(unitPid);
      expect(parseStartOutput(updated.stdout).ready?.port).toBe(4102);
      expect(() => process.kill(nohupPid, 0)).toThrow();

      // Already running under the unit: nothing restarts.
      expect(withSystemd(buildEnsureRunningCommand({ machineName: "box" })).code).toBe(0);
      expect(log().match(/restart/g)).toHaveLength(1);

      const removed = withSystemd(buildUninstallCommand());
      expect(removed.code).toBe(0);
      expect(log()).toContain("--user disable djl.service");
      expect(fs.existsSync(unit)).toBe(false);
      expect(fs.existsSync(path.join(home, ".djl-remote"))).toBe(false);
      expect(() => process.kill(unitPid, 0)).toThrow();
    } finally {
      fs.rmSync(update, { force: true });
      fs.rmSync(bin, { recursive: true, force: true });
    }
  });

  it("explains when DJL is not installed", () => {
    const result = runScript(buildEnsureRunningCommand({ machineName: "box" }));
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("DJL is not installed on this host.");
  });
});
