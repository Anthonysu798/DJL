import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { claudeSessionStartHookSources } from "./claudeStartupHooks";

const json = async (path: string, value: unknown) => {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, JSON.stringify(value));
};
const sessionStart = (
  ...groups: Array<{ matcher?: string; hooks: Array<Record<string, unknown>> }>
) => ({ SessionStart: groups });
const command = (text: string, extra: Record<string, unknown> = {}) => ({
  type: "command",
  command: text,
  ...extra,
});

describe("Claude SessionStart hook sources", () => {
  it("lists settings hooks, then each loaded plugin's, as Claude runs them", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-claude-hooks-"));
    const configDir = join(root, "config");
    const cwd = join(root, "project");
    const managed = join(root, "managed-settings.json");
    const plugin = (name: string) => join(root, "plugins", name);
    await json(managed, { hooks: sessionStart({ hooks: [command("policy")] }) });
    await json(join(configDir, "settings.json"), {
      hooks: sessionStart(
        { hooks: [command("user"), command("user")] },
        { matcher: "compact", hooks: [command("compact only")] },
        // Claude skips conditional and HTTP hooks at session start.
        { hooks: [command("conditional", { if: "x" }), { type: "http", url: "https://x" }] },
      ),
    });
    await json(join(cwd, ".claude", "settings.local.json"), {
      hooks: sessionStart({ matcher: "startup|resume", hooks: [command("local")] }),
    });
    // A plugin's hooks file and its manifest's hooks both count.
    await json(join(plugin("superpowers"), "hooks", "hooks.json"), {
      hooks: sessionStart({
        matcher: "startup|clear",
        hooks: [command("${CLAUDE_PLUGIN_ROOT}/a")],
      }),
    });
    await json(join(plugin("superpowers"), ".claude-plugin", "plugin.json"), {
      hooks: sessionStart({ hooks: [command("${CLAUDE_PLUGIN_ROOT}/b")] }),
    });
    await json(join(plugin("stripe"), "hooks", "hooks.json"), {
      hooks: { ...sessionStart({ matcher: "startup", hooks: [command("node", { args: ["s"] })] }) },
    });
    // A manifest can point at hook files instead.
    await json(join(plugin("listed"), ".claude-plugin", "plugin.json"), {
      hooks: ["./extra/one.json", "./extra/two.json"],
    });
    await json(join(plugin("listed"), "extra", "one.json"), {
      hooks: sessionStart({ hooks: [command("one")] }),
    });
    await json(join(plugin("listed"), "extra", "two.json"), {
      hooks: sessionStart({ matcher: "resume", hooks: [command("two")] }),
    });
    const plugins = [
      { name: "superpowers", path: plugin("superpowers") },
      { name: "no-hooks", path: plugin("no-hooks") },
      { name: "stripe", path: plugin("stripe") },
      { name: "listed", path: plugin("listed") },
      { name: "cc-plugin-verbs", path: "builtin" },
    ];

    expect(
      await claudeSessionStartHookSources({
        configDir,
        cwd,
        trigger: "startup",
        plugins,
        managedSettingsPath: managed,
      }),
    ).toEqual([
      { source: "settings" },
      { source: "settings" },
      { source: "settings" },
      { source: "plugin", name: "superpowers" },
      { source: "plugin", name: "superpowers" },
      { source: "plugin", name: "stripe" },
      { source: "plugin", name: "listed" },
    ]);
    expect(
      await claudeSessionStartHookSources({
        configDir,
        cwd,
        trigger: "resume",
        plugins,
        managedSettingsPath: managed,
      }),
    ).toEqual([
      { source: "settings" },
      { source: "settings" },
      { source: "settings" },
      { source: "plugin", name: "superpowers" },
      { source: "plugin", name: "listed" },
      { source: "plugin", name: "listed" },
    ]);
  });

  it("finds nothing when Claude has no settings or plugins", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-claude-hooks-"));
    expect(
      await claudeSessionStartHookSources({
        configDir: root,
        cwd: root,
        trigger: "startup",
        plugins: [],
        managedSettingsPath: join(root, "none.json"),
      }),
    ).toEqual([]);
  });
});
