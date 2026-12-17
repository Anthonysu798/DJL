import { execFileSync, spawnSync } from "node:child_process";
import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  AGENT_CLI_PACKAGES,
  buildToolsInspectCommand,
  buildToolsInstallCommand,
  NODE_RELEASE,
  parseToolsReport,
  TOOLS_EXIT_CHECKSUM,
  TOOLS_EXIT_NO_NETWORK,
} from "./remoteTools";

const isWindows = process.platform === "win32";

describe("remote tools builders", () => {
  it("pins Node.js by version and SHA-256 and the CLIs by exact version", () => {
    expect(NODE_RELEASE.version).toMatch(/^\d+\.\d+\.\d+$/);
    for (const sha of Object.values(NODE_RELEASE.sha256)) expect(sha).toMatch(/^[0-9a-f]{64}$/);
    for (const spec of Object.values(AGENT_CLI_PACKAGES)) expect(spec).toMatch(/@\d+\.\d+\.\d+$/);
  });

  it("brings Node.js along with an agent CLI and quotes the machine name", () => {
    const script = buildToolsInstallCommand({ tools: ["codex"], machineName: "it's mine" });
    expect(script).toContain("nodejs.org/dist/v$NV/$NDIR.tar.gz");
    expect(script).toContain(NODE_RELEASE.sha256.x64);
    expect(script).toContain(AGENT_CLI_PACKAGES.codex);
    expect(script).not.toContain(AGENT_CLI_PACKAGES.claude);
    expect(() =>
      buildToolsInstallCommand({
        tools: ["node"],
        machineName: "x",
        node: { version: "26.0.0; rm -rf ~", sha256: NODE_RELEASE.sha256 },
      }),
    ).toThrow();
    expect(() =>
      buildToolsInstallCommand({
        tools: ["node"],
        machineName: "x",
        node: { version: "26.0.0", sha256: { x64: "bad", arm64: "bad" } },
      }),
    ).toThrow();
  });

  it("parses the report, ignoring noise and unknown sudo modes", () => {
    const report = parseToolsReport(
      [
        "DJL_STEP node",
        "DJL_TOOL_SKIPPED git",
        "DJL_TOOL_SKIPPED evil",
        "node=26.15.0",
        "npm=11.2.0",
        "git=",
        "claude=2.1.350",
        "codex=garbage",
        "sudo=maybe",
        "pm=apt-get",
        "free_kb=2097152",
      ].join("\n"),
    );
    expect(report).toEqual({
      node: "26.15.0",
      npm: "11.2.0",
      git: null,
      claude: "2.1.350",
      codex: null,
      sudo: "none",
      packageManager: "apt-get",
      freeMb: 2048,
      skipped: ["git"],
    });
  });
});

// The scripts run for real under the local sh with HOME in a temp dir, a fake curl that serves a
// fake Node.js tarball, and a fake npm inside it that "installs" CLIs into the npm prefix.
describe.skipIf(isWindows)("remote tools scripts under sh", () => {
  let home: string;
  let bin: string;
  let nodeTarball: string;
  let nodeRelease: { version: string; sha256: { x64: string; arm64: string } };

  const arch = ["arm64", "aarch64"].includes(os.arch()) ? "arm64" : "x64";

  const run = (command: string) => {
    const result = spawnSync("/bin/sh", ["-c", command], {
      env: { PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: home },
      encoding: "utf8",
      timeout: 60_000,
    });
    return { code: result.status, stdout: result.stdout, stderr: result.stderr };
  };

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), "djl-tools-home-"));
    bin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-tools-bin-"));
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), "djl-fake-node-"));
    const dir = `node-v9.9.9-linux-${arch}`;
    fs.mkdirSync(path.join(stage, dir, "bin"), { recursive: true });
    fs.writeFileSync(path.join(stage, dir, "bin/node"), "#!/bin/sh\necho v9.9.9\n", {
      mode: 0o755,
    });
    fs.writeFileSync(
      path.join(stage, dir, "bin/npm"),
      [
        "#!/bin/sh",
        'if [ "$1" = "--version" ]; then echo 11.0.0; exit 0; fi',
        'echo "npm $* prefix=$NPM_CONFIG_PREFIX" >> "$HOME/npm.log"',
        'for arg in "$@"; do case "$arg" in',
        '  @anthropic-ai/claude-code@*) n=claude; v="${arg##*@}" ;;',
        '  @openai/codex@*) n=codex; v="${arg##*@}" ;;',
        "  *) continue ;;",
        "esac",
        'mkdir -p "$NPM_CONFIG_PREFIX/bin"',
        'printf "#!/bin/sh\\necho %s\\n" "$v" > "$NPM_CONFIG_PREFIX/bin/$n"',
        'chmod +x "$NPM_CONFIG_PREFIX/bin/$n"',
        "done",
      ].join("\n"),
      { mode: 0o755 },
    );
    nodeTarball = path.join(stage, "node.tar.gz");
    execFileSync("tar", ["-czf", nodeTarball, "-C", stage, dir], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    const sha = Crypto.createHash("sha256").update(fs.readFileSync(nodeTarball)).digest("hex");
    nodeRelease = { version: "9.9.9", sha256: { x64: sha, arm64: sha } };
    // CI runners have passwordless sudo; the scripts must never install packages on the test machine.
    fs.writeFileSync(path.join(bin, "sudo"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    fs.writeFileSync(
      path.join(bin, "curl"),
      [
        "#!/bin/sh",
        'echo "curl $*" >> "$HOME/curl.log"',
        'out=""; url=""',
        'while [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift 2 ;; *) url="$1"; shift ;; esac; done',
        'case "$url" in',
        `  https://nodejs.org/dist/v9.9.9/*) cp ${JSON.stringify(nodeTarball)} "$out" ;;`,
        "  *) exit 22 ;;",
        "esac",
      ].join("\n"),
      { mode: 0o755 },
    );
  });

  afterEach(() => {
    for (const dir of [home, bin, path.dirname(nodeTarball)]) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("installs Node.js and both CLIs without sudo, then reports them on DJL's PATH", () => {
    const before = parseToolsReport(run(buildToolsInspectCommand()).stdout);
    expect(before.claude).toBeNull();

    const install = run(
      buildToolsInstallCommand({
        tools: ["claude", "codex"],
        machineName: "box",
        node: nodeRelease,
      }),
    );
    expect(install.stderr).toBe("");
    expect(install.code).toBe(0);
    const report = parseToolsReport(install.stdout);
    expect(report).toMatchObject({
      node: "9.9.9",
      npm: "11.0.0",
      claude: AGENT_CLI_PACKAGES.claude.split("@").at(-1),
      codex: AGENT_CLI_PACKAGES.codex.split("@").at(-1),
    });
    const tools = path.join(home, ".djl-remote/tools");
    expect(fs.readlinkSync(path.join(tools, "node"))).toBe(`node-v9.9.9-linux-${arch}`);
    expect(fs.readFileSync(path.join(home, "npm.log"), "utf8")).toContain(
      `prefix=${path.join(tools, "npm-global")}`,
    );
    expect(fs.readFileSync(path.join(home, "curl.log"), "utf8")).toContain("--proto =https");
    // No dotfile edits, no leftovers, lock released.
    expect(fs.existsSync(path.join(home, ".npmrc"))).toBe(false);
    expect(fs.readdirSync(tools).filter((name) => name.startsWith("."))).toEqual([]);
    expect(fs.existsSync(path.join(home, ".djl-remote/.lock"))).toBe(false);

    // The same version again downloads nothing.
    fs.rmSync(path.join(home, "curl.log"));
    expect(
      run(buildToolsInstallCommand({ tools: ["node"], machineName: "box", node: nodeRelease }))
        .code,
    ).toBe(0);
    expect(fs.existsSync(path.join(home, "curl.log"))).toBe(false);
  });

  it("names the missing libatomic package instead of blaming npm when Node.js can't start", () => {
    expect(
      run(buildToolsInstallCommand({ tools: ["node"], machineName: "box", node: nodeRelease }))
        .code,
    ).toBe(0);
    const node = path.join(home, `.djl-remote/tools/node-v9.9.9-linux-${arch}/bin/node`);
    fs.writeFileSync(
      node,
      "#!/bin/sh\necho 'node: error while loading shared libraries: libatomic.so.1: cannot open shared object file' >&2\nexit 127\n",
    );
    fs.rmSync(path.join(home, "curl.log"));
    const install = run(
      buildToolsInstallCommand({ tools: ["codex"], machineName: "box", node: nodeRelease }),
    );
    if (
      parseToolsReport(run(buildToolsInspectCommand()).stdout).sudo !== "none" &&
      install.code === 0
    )
      return;
    expect(install.code).toBe(1);
    expect(install.stderr).toContain("libatomic1");
    expect(install.stderr).not.toContain("npm could not install");
    // A node that can't start is not downloaded again on every try.
    expect(fs.existsSync(path.join(home, "curl.log"))).toBe(false);
  });

  it("refuses a Node.js tarball that fails its checksum", () => {
    const bad = { version: "9.9.9", sha256: { x64: "0".repeat(64), arm64: "0".repeat(64) } };
    const install = run(
      buildToolsInstallCommand({ tools: ["node"], machineName: "box", node: bad }),
    );
    expect(install.code).toBe(TOOLS_EXIT_CHECKSUM);
    expect(fs.existsSync(path.join(home, ".djl-remote/tools/node"))).toBe(false);
    expect(fs.readdirSync(path.join(home, ".djl-remote/tools"))).toEqual([]);
  });

  it("reports no network when nodejs.org cannot be reached", () => {
    const missing = { ...nodeRelease, version: "8.8.8" };
    const install = run(
      buildToolsInstallCommand({ tools: ["node"], machineName: "box", node: missing }),
    );
    expect(install.code).toBe(TOOLS_EXIT_NO_NETWORK);
    expect(install.stderr).toContain("could not download Node.js");
  });

  it("skips git without sudo instead of prompting for a password", () => {
    // A PATH with no git and no sudo: the script must not hang or fail.
    const noGitBin = fs.mkdtempSync(path.join(os.tmpdir(), "djl-tools-nogit-"));
    try {
      for (const tool of [
        "sh",
        "uname",
        "df",
        "awk",
        "sed",
        "head",
        "mkdir",
        "rm",
        "find",
        "rmdir",
        "id",
        "cat",
        "tr",
        "basename",
      ]) {
        const found = spawnSync("/bin/sh", ["-c", `command -v ${tool}`], {
          encoding: "utf8",
        }).stdout.trim();
        if (found.startsWith("/")) fs.symlinkSync(found, path.join(noGitBin, tool));
      }
      const result = spawnSync(
        "/bin/sh",
        ["-c", buildToolsInstallCommand({ tools: ["git"], machineName: "box" })],
        { env: { PATH: noGitBin, HOME: home }, encoding: "utf8", timeout: 30_000 },
      );
      const report = parseToolsReport(result.stdout);
      if (report.sudo === "root") return; // Running as root in CI containers: git would install.
      expect(result.status).toBe(0);
      expect(report.skipped).toEqual(["git"]);
    } finally {
      fs.rmSync(noGitBin, { recursive: true, force: true });
    }
  });
});
