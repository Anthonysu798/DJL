import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Where one of Claude's SessionStart hooks is configured. */
export type ClaudeHookSource = { source: "settings" } | { source: "plugin"; name: string };

type Json = Record<string, unknown>;
const record = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
const readJson = async (path: string): Promise<Json> => {
  try {
    return record(JSON.parse(await readFile(path, "utf8")));
  } catch {
    return {};
  }
};

const MANAGED_SETTINGS = "/Library/Application Support/ClaudeCode/managed-settings.json";

// Matchers are regular expressions over the trigger (`startup|resume`); none matches every trigger.
const matches = (matcher: unknown, trigger: string) => {
  if (typeof matcher !== "string" || matcher === "" || matcher === "*") return true;
  try {
    return new RegExp(`^(?:${matcher})$`).test(trigger);
  } catch {
    return matcher === trigger;
  }
};

/**
 * The SessionStart hooks Claude Code runs for `trigger` (`startup`, `resume`), in the order it
 * starts them: the settings files' own hooks, then each plugin's in the order Claude loaded them
 * (its `init` message). Claude reports a running hook only as `SessionStart:startup`, so this
 * names them by position. Like Claude, it runs command hooks only (not conditional or HTTP ones)
 * and runs a command once however often it is configured.
 */
export async function claudeSessionStartHookSources(input: {
  configDir: string;
  cwd: string;
  trigger: string;
  plugins: ReadonlyArray<{ name: string; path: string }>;
  managedSettingsPath?: string;
}): Promise<ClaudeHookSource[]> {
  const seen = new Set<string>();
  const sources: ClaudeHookSource[] = [];
  const add = (hooks: unknown, source: ClaudeHookSource, root?: string) => {
    const groups = record(hooks).SessionStart;
    for (const group of Array.isArray(groups) ? groups : []) {
      const entry = record(group);
      if (!matches(entry.matcher, input.trigger) || !Array.isArray(entry.hooks)) continue;
      for (const value of entry.hooks) {
        const hook = record(value);
        if (hook.type !== "command" || typeof hook.command !== "string" || "if" in hook) continue;
        const command = root
          ? hook.command.replaceAll("${CLAUDE_PLUGIN_ROOT}", root)
          : hook.command;
        const key = JSON.stringify([hook.shell ?? null, command, hook.args ?? null]);
        if (seen.has(key)) continue;
        seen.add(key);
        sources.push(source);
      }
    }
  };
  for (const path of [
    input.managedSettingsPath ?? MANAGED_SETTINGS,
    join(input.configDir, "settings.json"),
    join(input.cwd, ".claude", "settings.json"),
    join(input.cwd, ".claude", "settings.local.json"),
  ])
    add((await readJson(path)).hooks, { source: "settings" });
  for (const plugin of input.plugins) {
    // Built-in plugins have no folder to read.
    if (!plugin.path.startsWith("/")) continue;
    const source = { source: "plugin" as const, name: plugin.name };
    add((await readJson(join(plugin.path, "hooks", "hooks.json"))).hooks, source, plugin.path);
    const declared = (await readJson(join(plugin.path, ".claude-plugin", "plugin.json"))).hooks;
    for (const item of Array.isArray(declared) ? declared : [declared])
      add(
        typeof item === "string" ? (await readJson(join(plugin.path, item))).hooks : item,
        source,
        plugin.path,
      );
  }
  return sources;
}
