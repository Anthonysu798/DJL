import { describe, expect, it } from "vitest";

import { renderLaunchdPlist, renderSystemdUnit, resolveLauncher, serviceFilePath } from "./service";

describe("djl serve service", () => {
  it("keeps a machine name literal in the systemd unit", () => {
    const unit = renderSystemdUnit({
      command: ["/opt/djl/bin/djl", "serve", "--name", "50% $HOME box"],
    });
    // systemd expands % specifiers and $VARIABLES inside ExecStart, even in quotes.
    expect(unit).toContain('"50%% $$HOME box"');
    const withEnv = renderSystemdUnit({ command: ["/opt/djl/bin/djl"], env: { TAG: "$x 5%" } });
    expect(withEnv).toContain('Environment="TAG=$x 5%%"');
    expect(() =>
      renderSystemdUnit({
        command: ["/opt/djl/bin/djl", "serve", "--name", "a\nExecStartPost=/bin/sh"],
      }),
    ).toThrow(/control characters/);
  });

  it("uses the bundle launcher when there is one, else this runtime and script", () => {
    expect(resolveLauncher({ env: { DJL_BUNDLE_ROOT: "/opt/djl" } })).toEqual(["/opt/djl/bin/djl"]);
    expect(
      resolveLauncher({
        env: {},
        argv: ["/usr/bin/bun", "/srv/djl/dist/index.mjs"],
        execPath: "/usr/bin/bun",
      }),
    ).toEqual(["/usr/bin/bun", "/srv/djl/dist/index.mjs"]);
  });

  it("keeps the linked path the launcher was started by, so updates do not break the unit", () => {
    expect(
      resolveLauncher({
        env: {
          DJL_LAUNCHER: "/home/u/.djl-remote/current/bin/djl",
          DJL_BUNDLE_ROOT: "/home/u/.djl-remote/versions/0.5.0",
        },
      }),
    ).toEqual(["/home/u/.djl-remote/current/bin/djl"]);
  });

  it("writes a systemd user unit that restarts with a start limit", () => {
    const unit = renderSystemdUnit({
      command: ["/opt/djl/bin/djl", "serve", "--home-dir", "/home/u/my djl"],
      env: { DJL_BUNDLE_ROOT: "/opt/djl" },
    });
    expect(unit).toContain('ExecStart=/opt/djl/bin/djl serve --home-dir "/home/u/my djl"');
    expect(unit).toContain("Restart=on-failure");
    expect(unit).toContain("RestartSec=5");
    expect(unit).toContain("StartLimitIntervalSec=900");
    expect(unit).toContain("StartLimitBurst=6");
    expect(unit).toContain("Environment=DJL_BUNDLE_ROOT=/opt/djl");
    expect(unit).toContain("WantedBy=default.target");
    expect(serviceFilePath("linux", "/home/u")).toBe("/home/u/.config/systemd/user/djl.service");
  });

  it("writes a launchd agent that restarts after a failure", () => {
    const plist = renderLaunchdPlist({
      command: ["/usr/local/bin/bun", "/x/index.mjs", "serve"],
      logPath: "/Users/u/.djl/serve/service.log",
      env: { PATH: "/usr/bin" },
    });
    expect(plist).toContain("<string>app.djl.serve</string>");
    expect(plist).toContain("<string>serve</string>");
    expect(plist).toContain("<key>SuccessfulExit</key>");
    expect(serviceFilePath("darwin", "/Users/u")).toBe(
      "/Users/u/Library/LaunchAgents/app.djl.serve.plist",
    );
  });
});
