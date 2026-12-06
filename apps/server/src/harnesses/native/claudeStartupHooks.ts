import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Where one of Claude's SessionStart hooks is configured. */
export type ClaudeHookSource = { source: "settings" } | { source: "plugin"; name: string };

type Json = Record<string, unknown>;
const readJson = async (path: string): Promise<Json> => {
  try {
    const value: unknown = JSON.parse(await readFile(path, "utf8"));
    return value && typeof value === "object" ? (value as Json) : {};
  } catch {
    return {};
  }
};
const record = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};

// Matchers are regular expressions over the trigger (`startup|resume`); none matches every trigger.
const matches = (matcher: unknown, trigger: string) => {
  if (typeof matcher !== "string" || matcher === "" || matcher === "*") return true;
  try {
    return new RegExp(`^(?:${matcher})$`).test(trigger);
  } catch {
    return matcher === trigger;
  }
};
const countSessionStart = (hooks: unknown, trigger: string) => {
  const groups = record(hooks).SessionStart;
  if (!Array.isArray(groups)) return 0;
  return groups.reduce<number>((sum, group) => {
    const entry = record(group);
    return matches(entry.matcher, trigger) && Array.isArray(entry.hooks)
      ? sum + entry.hooks.length
      : sum;
  }, 0);
};

/**
 * The SessionStart hooks Claude Code runs for `trigger` (`startup`, `resume`), in the order it
 * starts them: the settings files' own hooks, then each enabled plugin's. Claude reports a
 * running hook only as `SessionStart:startup`, so this names them by position.
 */
export async function claudeSessionStartHookSources(input: {
  configDir: string;
  cwd: string;
  trigger: string;
}): Promise<ClaudeHookSource[]> {
  const settings = await Promise.all(
    [
      join(input.configDir, "settings.json"),
      join(input.cwd, ".claude", "settings.json"),
      join(input.cwd, ".claude", "settings.local.json"),
    ].map(readJson),
  );
  const sources: ClaudeHookSource[] = settings.flatMap((file) =>
    Array.from({ length: countSessionStart(file.hooks, input.trigger) }, () => ({
      source: "settings" as const,
    })),
  );
  const enabled = new Map<string, boolean>();
  for (const file of settings)
    for (const [id, on] of Object.entries(record(file.enabledPlugins)))
      enabled.set(id, on === true);
  const installed = record(
    (await readJson(join(input.configDir, "plugins", "installed_plugins.json"))).plugins,
  );
  for (const [id, on] of enabled) {
    const installs = installed[id];
    const installPath = Array.isArray(installs) ? record(installs[0]).installPath : undefined;
    if (!on || typeof installPath !== "string") continue;
    const manifest = await readJson(join(installPath, ".claude-plugin", "plugin.json"));
    const inline = record(manifest.hooks);
    const hooks =
      typeof manifest.hooks === "string"
        ? (await readJson(join(installPath, manifest.hooks))).hooks
        : Object.keys(inline).length > 0
          ? inline
          : (await readJson(join(installPath, "hooks", "hooks.json"))).hooks;
    const name = id.split("@")[0] || id;
    for (let index = countSessionStart(hooks, input.trigger); index > 0; index -= 1)
      sources.push({ source: "plugin", name });
  }
  return sources;
}
