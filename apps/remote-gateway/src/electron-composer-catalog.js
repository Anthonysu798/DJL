// FILE: electron-composer-catalog.js
// Purpose: Everything the desktop composer's `$`, `@` and `/` menus list, read from the
//          DJL backend for the phone's pop-up. Each source fails on its own.
// Layer: CLI helper
// Exports: createComposerCatalog, djlPluginSuggestions, mcpMention

const MCP_MENTION_PREFIX = "plugin://djl-mcp/";
const DJL_PLUGIN_MENTION_PREFIX = "plugin://djl-plugin/";
const MAX_PLUGIN_READS = 16;
// Providers whose CLI lists its own subagents (the desktop's `@` list).
const AGENT_PROVIDERS = new Set(["claudeAgent", "kilo", "opencode", "codex"]);

function text(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function list(value, key) {
  const items = value && typeof value === "object" ? value[key] : null;
  return Array.isArray(items) ? items.filter((item) => item && typeof item === "object") : [];
}

// Same as mcpMention in packages/contracts/src/builtInPlugins.ts.
function mcpMention(name, pluginMention) {
  return {
    name: `mcp:${name} (${pluginMention.path.slice("plugin://".length)})`,
    path: `${MCP_MENTION_PREFIX}${encodeURIComponent(pluginMention.path)}/${encodeURIComponent(name)}`,
  };
}

// Port of apps/web/src/lib/composerPluginSuggestions.ts: DJL catalog plugins that would
// work in a chat right now.
function djlPluginSuggestions(snapshot, builtInPluginIds) {
  const installed = list(snapshot, "installed");
  const connections = list(snapshot, "connections");
  return list(snapshot, "sources")
    .flatMap((source) => list(source, "plugins"))
    .filter((plugin) => {
      if (builtInPluginIds.has(plugin.id)) return false;
      if (plugin.builtIn) return true;
      const entry = installed.find((item) => item.pluginId === plugin.id);
      return (
        entry?.enabled === true &&
        list(plugin, "apps").every((app) =>
          connections.some(
            (connection) =>
              connection.pluginId === plugin.id &&
              connection.appId === app.id &&
              connection.state === "connected",
          ),
        )
      );
    })
    .map((plugin) => {
      const path = `${DJL_PLUGIN_MENTION_PREFIX}${plugin.id}`;
      return {
        plugin: {
          id: plugin.id,
          name: plugin.name,
          interface: {
            displayName: plugin.displayName,
            shortDescription: plugin.shortDescription,
          },
        },
        mention: { name: plugin.name, path },
      };
    });
}

function pluginEntry(plugin, mention, extra = {}) {
  const ui = plugin.interface && typeof plugin.interface === "object" ? plugin.interface : {};
  return {
    id: String(plugin.id ?? mention.path),
    name: String(plugin.name ?? mention.name),
    ...(text(ui.displayName) ? { displayName: ui.displayName } : {}),
    ...(text(ui.shortDescription) ? { shortDescription: ui.shortDescription } : {}),
    ...extra,
    mention,
  };
}

function skillEntry(skill) {
  const ui = skill.interface && typeof skill.interface === "object" ? skill.interface : {};
  return {
    name: skill.name,
    path: skill.path,
    enabled: skill.enabled !== false,
    ...(text(skill.scope) ? { scope: skill.scope } : {}),
    ...(text(skill.plugin) ? { plugin: skill.plugin } : {}),
    ...(text(skill.description) ? { description: skill.description } : {}),
    ...(text(ui.displayName) ? { displayName: ui.displayName } : {}),
    ...(text(ui.shortDescription) ? { shortDescription: ui.shortDescription } : {}),
  };
}

function isInstalled(plugin) {
  return (
    plugin.installed === true ||
    plugin.enabled === true ||
    plugin.installPolicy === "INSTALLED_BY_DEFAULT"
  );
}

function createComposerCatalog({ request, builtIns = { plugins: [], skills: [] } }) {
  const builtInPlugins = Array.isArray(builtIns?.plugins) ? builtIns.plugins : [];
  const builtInSkills = Array.isArray(builtIns?.skills) ? builtIns.skills : [];

  async function read({ provider, cwd = null, threadId = null }) {
    const errors = [];
    const scoped = {
      ...(cwd ? { cwd } : {}),
      ...(threadId ? { threadId } : {}),
    };
    const caps = await request("provider.getComposerCapabilities", { provider }).catch((error) => {
      errors.push({ source: "capabilities", message: error?.message || String(error) });
      return {};
    });
    const ownSkills = provider === "pi" || caps?.supportsSkillDiscovery === true;

    const settle = async (source, run) => {
      try {
        return await run();
      } catch (error) {
        errors.push({ source, message: error?.message || String(error) });
        return null;
      }
    };

    const [skills, disabled, commands, providerPlugins, djlSnapshot, servers, agents] =
      await Promise.all([
        settle("skills", async () => {
          if (ownSkills) {
            if (!cwd) return [];
            return list(
              await request("provider.listSkills", {
                provider,
                cwd,
                ...(threadId ? { threadId } : {}),
              }),
              "skills",
            );
          }
          return list(await request("provider.listSkillsCatalog", cwd ? { cwd } : {}), "skills");
        }),
        ownSkills
          ? Promise.resolve([])
          : settle("skills", async () => {
              const settings = await request("server.getSettings", {});
              const names = settings?.skills?.disabled;
              return Array.isArray(names) ? names.filter((name) => typeof name === "string") : [];
            }),
        caps?.supportsNativeSlashCommandDiscovery === true && cwd
          ? settle("commands", async () =>
              list(
                await request("provider.listCommands", {
                  provider,
                  cwd,
                  ...(threadId ? { threadId } : {}),
                }),
                "commands",
              ),
            )
          : Promise.resolve([]),
        caps?.supportsPluginDiscovery === true
          ? settle("plugins", () => request("provider.listPlugins", { provider, ...scoped }))
          : Promise.resolve(null),
        settle("djlPlugins", () => request("plugins.getSnapshot", {})),
        settle("servers", async () => list(await request("servers.list", {}), "servers")),
        AGENT_PROVIDERS.has(provider)
          ? settle("agents", async () =>
              list(
                await request("provider.listAgents", { provider, ...(cwd ? { cwd } : {}) }),
                "agents",
              ),
            )
          : Promise.resolve([]),
      ]);

    const installed = list(providerPlugins, "marketplaces").flatMap((marketplace) =>
      list(marketplace, "plugins")
        .filter(isInstalled)
        .map((plugin) => ({
          plugin,
          marketplace,
          mention: { name: plugin.name, path: `plugin://${plugin.name}@${marketplace.name}` },
        })),
    );
    const mcpReads = await Promise.all(
      installed.slice(0, MAX_PLUGIN_READS).map(async (entry) => {
        try {
          const result = await request("provider.readPlugin", {
            provider,
            marketplacePath: entry.marketplace.path,
            pluginName: entry.plugin.name,
            ...scoped,
          });
          const names = result?.plugin?.mcpServers ?? result?.mcpServers;
          return Array.isArray(names) ? names.filter((name) => typeof name === "string") : [];
        } catch (error) {
          errors.push({ source: "mcp", message: error?.message || String(error) });
          return [];
        }
      }),
    );

    const builtInIds = new Set(builtInPlugins.map((entry) => entry.plugin?.id));
    const label = (entry) => entry.plugin?.interface?.displayName || entry.plugin?.name;
    const plugins = [
      ...builtInPlugins.map((entry) => pluginEntry(entry.plugin, entry.mention)),
      ...(djlSnapshot ? djlPluginSuggestions(djlSnapshot, builtInIds) : []).map((entry) =>
        pluginEntry(entry.plugin, entry.mention),
      ),
      ...installed.map((entry) => pluginEntry(entry.plugin, entry.mention)),
      ...builtInPlugins.flatMap((entry) =>
        (entry.mcpServers ?? []).map((name) =>
          pluginEntry({ id: `mcp:${name}`, name }, mcpMention(name, entry.mention), {
            mcpOf: label(entry),
          }),
        ),
      ),
      ...installed.slice(0, MAX_PLUGIN_READS).flatMap((entry, index) =>
        mcpReads[index].map((name) =>
          pluginEntry({ id: `mcp:${name}`, name }, mcpMention(name, entry.mention), {
            mcpOf: label(entry),
          }),
        ),
      ),
    ];

    return {
      provider,
      cwd: cwd ?? null,
      skillsSource: ownSkills ? "provider" : "catalog",
      disabledSkillNames: ownSkills ? [] : (disabled ?? []),
      skills: [...builtInSkills, ...(skills ?? [])]
        .filter((skill) => text(skill.name) && text(skill.path))
        .map(skillEntry),
      commands: (commands ?? [])
        .filter((command) => text(command.name))
        .map((command) => ({
          name: command.name,
          ...(text(command.description) ? { description: command.description } : {}),
        })),
      plugins,
      servers: (servers ?? [])
        .filter((server) => text(server.id) && text(server.name))
        .map((server) => ({
          id: server.id,
          name: server.name,
          host: server.host ?? null,
          port: server.port ?? null,
          username: server.username ?? null,
          tags: Array.isArray(server.tags) ? server.tags : [],
          permissionTier: server.permissionTier ?? null,
          mention: { name: server.name, path: `ssh://${server.id}` },
        })),
      agents: (agents ?? [])
        .filter((agent) => text(agent.name))
        .map((agent) => ({
          name: agent.name,
          displayName: text(agent.displayName) ?? agent.name,
          ...(text(agent.description) ? { description: agent.description } : {}),
        })),
      errors,
    };
  }

  return { read };
}

module.exports = { createComposerCatalog, djlPluginSuggestions, mcpMention };
