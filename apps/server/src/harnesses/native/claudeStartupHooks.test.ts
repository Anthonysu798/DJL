import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { claudeSessionStartHookSources } from "./claudeStartupHooks";

const json = async (path: string, value: unknown) => {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, JSON.stringify(value));
};
const sessionStart = (...entries: Array<{ matcher?: string; count: number }>) => ({
  SessionStart: entries.map(({ matcher, count }) =>
    Object.assign(matcher === undefined ? {} : { matcher }, {
      hooks: Array.from({ length: count }, (_, index) => ({
        type: "command",
        command: `h${index}`,
      })),
    }),
  ),
});

describe("Claude SessionStart hook sources", () => {
  it("lists settings hooks, then each enabled plugin's, in the order Claude runs them", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-claude-hooks-"));
    const configDir = join(root, "config");
    const cwd = join(root, "project");
    const plugin = (name: string) => join(configDir, "plugins", "cache", name);
    await json(join(configDir, "settings.json"), {
      hooks: sessionStart({ count: 1 }, { matcher: "compact", count: 1 }),
      enabledPlugins: {
        "superpowers@official": true,
        "off@official": false,
        "stripe@official": true,
        "inline@official": true,
      },
    });
    await json(join(cwd, ".claude", "settings.local.json"), {
      hooks: sessionStart({ matcher: "startup|resume", count: 1 }),
      enabledPlugins: { "codex@openai": true },
    });
    await json(join(configDir, "plugins", "installed_plugins.json"), {
      version: 2,
      plugins: {
        "superpowers@official": [{ scope: "user", installPath: plugin("superpowers") }],
        "off@official": [{ scope: "user", installPath: plugin("off") }],
        "stripe@official": [
          { scope: "user", installPath: plugin("stripe") },
          { scope: "project", installPath: plugin("stripe") },
        ],
        "inline@official": [{ scope: "user", installPath: plugin("inline") }],
        "codex@openai": [{ scope: "user", installPath: plugin("codex") }],
      },
    });
    await json(join(plugin("superpowers"), "hooks", "hooks.json"), {
      hooks: sessionStart({ matcher: "startup|clear|compact", count: 1 }),
    });
    await json(join(plugin("off"), "hooks", "hooks.json"), { hooks: sessionStart({ count: 1 }) });
    await json(join(plugin("stripe"), "hooks", "hooks.json"), {
      hooks: { ...sessionStart({ matcher: "startup", count: 1 }), PostToolUse: [] },
    });
    await json(join(plugin("inline"), ".claude-plugin", "plugin.json"), {
      name: "inline",
      hooks: sessionStart({ matcher: "resume", count: 1 }),
    });
    await json(join(plugin("codex"), "hooks", "hooks.json"), { hooks: sessionStart({ count: 2 }) });

    expect(await claudeSessionStartHookSources({ configDir, cwd, trigger: "startup" })).toEqual([
      { source: "settings" },
      { source: "settings" },
      { source: "plugin", name: "superpowers" },
      { source: "plugin", name: "stripe" },
      { source: "plugin", name: "codex" },
      { source: "plugin", name: "codex" },
    ]);
    expect(await claudeSessionStartHookSources({ configDir, cwd, trigger: "resume" })).toEqual([
      { source: "settings" },
      { source: "settings" },
      { source: "plugin", name: "inline" },
      { source: "plugin", name: "codex" },
      { source: "plugin", name: "codex" },
    ]);
  });

  it("finds nothing when Claude has no settings", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-claude-hooks-"));
    expect(
      await claudeSessionStartHookSources({ configDir: root, cwd: root, trigger: "startup" }),
    ).toEqual([]);
  });
});
