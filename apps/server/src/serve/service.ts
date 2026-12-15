// FILE: service.ts
// Purpose: `djl serve service install|status|uninstall`: keeps `djl serve` running as a systemd
//          user unit on Linux or a launchd agent on macOS, restarting it when it fails.
// Layer: Server CLI support

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const SYSTEMD_UNIT_NAME = "djl.service";
export const LAUNCHD_LABEL = "app.djl.serve";

/** The command that starts this DJL: the path the bundle's launcher was run by, else this runtime and script. */
export function resolveLauncher(
  input: {
    readonly env?: NodeJS.ProcessEnv;
    readonly argv?: ReadonlyArray<string>;
    readonly execPath?: string;
  } = {},
): string[] {
  const env = input.env ?? process.env;
  const launcher = env.DJL_LAUNCHER?.trim();
  if (launcher) return [launcher];
  const bundleRoot = env.DJL_BUNDLE_ROOT?.trim();
  if (bundleRoot) return [path.join(path.resolve(bundleRoot), "bin", "djl")];
  const argv = input.argv ?? process.argv;
  const script = argv[1];
  return [input.execPath ?? process.execPath, ...(script ? [path.resolve(script)] : [])];
}

// systemd expands % specifiers and $VARIABLES even inside quotes, and a line break would start
// a new directive: keep every argument literal.
function quoteSystemdArg(arg: string, expandsVariables = true): string {
  if (/[\u0000-\u001f\u007f]/.test(arg))
    throw new Error("A service argument cannot contain control characters.");
  // Environment= expands specifiers but not $VARIABLES; ExecStart= expands both.
  const specifiers = arg.replace(/%/g, "%%");
  const literal = expandsVariables ? specifiers.replace(/\$/g, "$$$$") : specifiers;
  return /^[A-Za-z0-9_@+=:,./-]+$/.test(literal)
    ? literal
    : `"${literal.replace(/(["\\])/g, "\\$1")}"`;
}

export function renderSystemdUnit(input: {
  readonly command: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string>>;
}): string {
  const environment = Object.entries(input.env ?? {}).map(
    ([key, value]) => `Environment=${quoteSystemdArg(`${key}=${value}`, false)}`,
  );
  return [
    "[Unit]",
    "Description=DJL machine (djl serve)",
    "After=network-online.target",
    "Wants=network-online.target",
    "StartLimitIntervalSec=900",
    "StartLimitBurst=6",
    "",
    "[Service]",
    "Type=simple",
    `ExecStart=${input.command.map((arg) => quoteSystemdArg(arg)).join(" ")}`,
    ...environment,
    "Restart=on-failure",
    "RestartSec=5",
    "UMask=0077",
    "",
    "[Install]",
    "WantedBy=default.target",
    "",
  ].join("\n");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderLaunchdPlist(input: {
  readonly command: ReadonlyArray<string>;
  readonly logPath: string;
  readonly env?: Readonly<Record<string, string>>;
}): string {
  const args = input.command.map((arg) => `    <string>${escapeXml(arg)}</string>`).join("\n");
  const env = Object.entries(input.env ?? {})
    .map(
      ([key, value]) =>
        `    <key>${escapeXml(key)}</key>\n    <string>${escapeXml(value)}</string>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LAUNCHD_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
${args}
  </array>
  <key>EnvironmentVariables</key>
  <dict>
${env}
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key>
    <false/>
  </dict>
  <key>ThrottleInterval</key>
  <integer>5</integer>
  <key>StandardOutPath</key>
  <string>${escapeXml(input.logPath)}</string>
  <key>StandardErrorPath</key>
  <string>${escapeXml(input.logPath)}</string>
</dict>
</plist>
`;
}

export function serviceFilePath(platform: NodeJS.Platform, homeDir = os.homedir()): string {
  return platform === "darwin"
    ? path.join(homeDir, "Library", "LaunchAgents", `${LAUNCHD_LABEL}.plist`)
    : path.join(homeDir, ".config", "systemd", "user", SYSTEMD_UNIT_NAME);
}

function run(command: string, args: string[]): { ok: boolean; output: string } {
  try {
    const output = execFileSync(command, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ok: true, output: output.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim() || failure.message || "",
    };
  }
}

export interface ServiceCommandInput {
  readonly baseDir: string;
  /** Extra `djl serve` arguments, e.g. --home-dir or --bind, kept in the unit. */
  readonly serveArgs: ReadonlyArray<string>;
  readonly print: (line: string) => void;
}

function launchdDomain(): string {
  return `gui/${process.getuid?.() ?? 0}`;
}

export function installService(input: ServiceCommandInput): void {
  const platform = process.platform;
  if (platform !== "linux" && platform !== "darwin") {
    throw new Error("`djl serve service` supports Linux (systemd) and macOS (launchd).");
  }
  const command = [...resolveLauncher(), "serve", ...input.serveArgs];
  const env: Record<string, string> = { PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin" };
  if (process.env.DJL_BUNDLE_ROOT) env.DJL_BUNDLE_ROOT = path.resolve(process.env.DJL_BUNDLE_ROOT);
  const file = serviceFilePath(platform);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (platform === "linux") {
    fs.writeFileSync(file, renderSystemdUnit({ command, env }), { mode: 0o644 });
    for (const args of [
      ["--user", "daemon-reload"],
      ["--user", "enable", "--now", SYSTEMD_UNIT_NAME],
    ]) {
      const result = run("systemctl", args);
      if (!result.ok) throw new Error(`systemctl ${args.join(" ")} failed: ${result.output}`);
    }
    input.print(`Installed ${file} and started ${SYSTEMD_UNIT_NAME}.`);
    input.print(
      `To keep DJL running after you log out, run once: loginctl enable-linger ${os.userInfo().username}`,
    );
    return;
  }
  const logPath = path.join(input.baseDir, "serve", "service.log");
  fs.mkdirSync(path.dirname(logPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, renderLaunchdPlist({ command, logPath, env }), { mode: 0o644 });
  run("launchctl", ["bootout", `${launchdDomain()}/${LAUNCHD_LABEL}`]);
  const result = run("launchctl", ["bootstrap", launchdDomain(), file]);
  if (!result.ok) throw new Error(`launchctl bootstrap failed: ${result.output}`);
  input.print(`Installed ${file} and started ${LAUNCHD_LABEL}. Log: ${logPath}`);
}

export function serviceStatus(input: Pick<ServiceCommandInput, "print">): void {
  const platform = process.platform;
  const file = serviceFilePath(platform);
  if (!fs.existsSync(file)) {
    input.print("The DJL service is not installed. Run `djl serve service install`.");
    return;
  }
  const result =
    platform === "darwin"
      ? run("launchctl", ["print", `${launchdDomain()}/${LAUNCHD_LABEL}`])
      : run("systemctl", ["--user", "status", "--no-pager", SYSTEMD_UNIT_NAME]);
  input.print(`Service file: ${file}`);
  input.print(result.output || (result.ok ? "running" : "not running"));
}

export function uninstallService(input: Pick<ServiceCommandInput, "print">): void {
  const platform = process.platform;
  const file = serviceFilePath(platform);
  if (platform === "darwin") {
    run("launchctl", ["bootout", `${launchdDomain()}/${LAUNCHD_LABEL}`]);
  } else {
    run("systemctl", ["--user", "disable", "--now", SYSTEMD_UNIT_NAME]);
  }
  fs.rmSync(file, { force: true });
  if (platform === "linux") run("systemctl", ["--user", "daemon-reload"]);
  input.print(`Removed the DJL service (${file}).`);
}
