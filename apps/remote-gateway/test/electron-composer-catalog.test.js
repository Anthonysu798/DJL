const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createComposerCatalog,
  djlPluginSuggestions,
  mcpMention,
} = require("../src/electron-composer-catalog");

const BUILT_INS = {
  plugins: [
    {
      plugin: {
        id: "djl-multipost",
        name: "multipost",
        interface: { displayName: "DJL MultiPost" },
      },
      mention: { name: "multipost", path: "plugin://djl/multipost" },
      mcpServers: ["DJL multipost mcp"],
    },
  ],
  skills: [
    { name: "post", path: "builtin://djl/multipost/post", enabled: true, scope: "built-in" },
  ],
};

function fakeRequest(handlers) {
  const calls = [];
  const request = async (tag, payload) => {
    calls.push({ tag, payload });
    const handler = handlers[tag];
    if (!handler) return {};
    return handler(payload);
  };
  return { calls, request };
}

test("catalog lists a provider's own skills when it can discover them, built-ins first", async () => {
  const { calls, request } = fakeRequest({
    "provider.getComposerCapabilities": () => ({ supportsSkillDiscovery: true }),
    "provider.listSkills": () => ({
      skills: [{ name: "lint", path: "/repo/.skills/lint", enabled: true }],
    }),
  });
  const catalog = createComposerCatalog({ request, builtIns: BUILT_INS });
  const result = await catalog.read({ provider: "cursor", cwd: "/repo" });
  assert.deepEqual(calls.find((c) => c.tag === "provider.listSkills").payload, {
    provider: "cursor",
    cwd: "/repo",
  });
  assert.equal(result.skills[0].path, "builtin://djl/multipost/post");
  assert.equal(result.skills[1].name, "lint");
  assert.equal(result.skillsSource, "provider");
  assert.equal(
    calls.some((c) => c.tag === "provider.listSkillsCatalog"),
    false,
  );
});

test("Pi always uses its own skill list", async () => {
  const { calls, request } = fakeRequest({ "provider.getComposerCapabilities": () => ({}) });
  await createComposerCatalog({ request, builtIns: BUILT_INS }).read({
    provider: "pi",
    cwd: "/repo",
  });
  assert.ok(calls.some((c) => c.tag === "provider.listSkills"));
});

test("catalog falls back to the cross-provider skills catalog and passes disabled names", async () => {
  const { calls, request } = fakeRequest({
    "provider.getComposerCapabilities": () => ({}),
    "provider.listSkillsCatalog": () => ({
      skills: [
        {
          name: "Deploy",
          path: "/repo/.claude/skills/deploy",
          enabled: true,
          scope: "claude",
          plugin: "ops",
          interface: { displayName: "Deploy app", shortDescription: "Ship it" },
          description: "Deploys",
        },
      ],
    }),
    "server.getSettings": () => ({ skills: { disabled: ["Old"] } }),
  });
  const result = await createComposerCatalog({ request, builtIns: BUILT_INS }).read({
    provider: "claudeAgent",
    cwd: "/repo",
  });
  assert.deepEqual(calls.find((c) => c.tag === "provider.listSkillsCatalog").payload, {
    cwd: "/repo",
  });
  assert.equal(result.skillsSource, "catalog");
  assert.deepEqual(result.disabledSkillNames, ["Old"]);
  const deploy = result.skills.find((s) => s.name === "Deploy");
  assert.equal(deploy.scope, "claude");
  assert.equal(deploy.path, "/repo/.claude/skills/deploy");
  assert.equal(deploy.plugin, "ops");
  assert.equal(deploy.displayName, "Deploy app");
  assert.equal(deploy.shortDescription, "Ship it");
});

test("catalog asks the thread's provider for plugins and reads each one's MCP servers", async () => {
  const { calls, request } = fakeRequest({
    "provider.getComposerCapabilities": () => ({ supportsPluginDiscovery: true }),
    "provider.listPlugins": () => ({
      marketplaces: [
        {
          name: "openai",
          path: "/m",
          plugins: [
            { id: "linear", name: "Linear", installed: true, interface: { displayName: "Linear" } },
            { id: "other", name: "Other", installed: false },
          ],
        },
      ],
    }),
    "provider.readPlugin": () => ({ plugin: { mcpServers: ["linear-api"] } }),
  });
  const result = await createComposerCatalog({ request, builtIns: BUILT_INS }).read({
    provider: "claudeAgent",
    cwd: "/repo",
    threadId: "t1",
  });
  assert.deepEqual(calls.find((c) => c.tag === "provider.listPlugins").payload, {
    provider: "claudeAgent",
    cwd: "/repo",
    threadId: "t1",
  });
  const linear = result.plugins.find((p) => p.name === "Linear" && !p.mcpOf);
  assert.deepEqual(linear.mention, { name: "Linear", path: "plugin://Linear@openai" });
  assert.equal(
    result.plugins.some((p) => p.name === "Other"),
    false,
  );
  const mcp = result.plugins.find((p) => p.mcpOf === "Linear");
  assert.deepEqual(mcp.mention, mcpMention("linear-api", linear.mention));
  assert.ok(result.plugins.some((p) => p.mention.path === "plugin://djl/multipost"));
  assert.ok(result.plugins.some((p) => p.mcpOf === "DJL MultiPost"));
});

test("mcpMention matches the desktop's encoding", () => {
  assert.deepEqual(
    mcpMention("DJL Work Tools", { name: "multipost", path: "plugin://djl/multipost" }),
    {
      name: "mcp:DJL Work Tools (djl/multipost)",
      path: "plugin://djl-mcp/plugin%3A%2F%2Fdjl%2Fmultipost/DJL%20Work%20Tools",
    },
  );
});

test("catalog offers ready DJL plugins and registered servers without their credentials", async () => {
  const snapshot = {
    sources: [
      {
        plugins: [
          { id: "notes", name: "notes", displayName: "Notes", builtIn: true, apps: [] },
          { id: "gh", name: "gh", displayName: "GitHub", apps: [{ id: "app" }] },
          { id: "slack", name: "slack", displayName: "Slack", apps: [{ id: "app" }] },
          { id: "djl-multipost", name: "multipost", builtIn: true, apps: [] },
        ],
      },
    ],
    installed: [
      { pluginId: "gh", enabled: true },
      { pluginId: "slack", enabled: true },
    ],
    connections: [
      { pluginId: "gh", appId: "app", state: "connected" },
      { pluginId: "slack", appId: "app", state: "disconnected" },
    ],
  };
  const suggestions = djlPluginSuggestions(snapshot, new Set(["djl-multipost"]));
  assert.deepEqual(
    suggestions.map((s) => s.mention.path),
    ["plugin://djl-plugin/notes", "plugin://djl-plugin/gh"],
  );
  const { request } = fakeRequest({
    "provider.getComposerCapabilities": () => ({}),
    "plugins.getSnapshot": () => snapshot,
    "servers.list": () => ({
      servers: [
        {
          id: "s1",
          name: "box",
          host: "h",
          port: 22,
          username: "u",
          tags: ["a"],
          permissionTier: "read",
          auth: { password: "x" },
          notes: "secret",
        },
      ],
    }),
  });
  const result = await createComposerCatalog({ request, builtIns: BUILT_INS }).read({
    provider: "codex",
    cwd: "/repo",
  });
  assert.deepEqual(Object.keys(result.servers[0]).sort(), [
    "host",
    "id",
    "mention",
    "name",
    "permissionTier",
    "port",
    "tags",
    "username",
  ]);
  assert.deepEqual(result.servers[0].mention, { name: "box", path: "ssh://s1" });
});

test("one failing source is reported and the rest of the catalog still arrives", async () => {
  const { request } = fakeRequest({
    "provider.getComposerCapabilities": () => ({ supportsPluginDiscovery: true }),
    "provider.listSkillsCatalog": () => ({ skills: [{ name: "a", path: "/a", enabled: true }] }),
    "provider.listPlugins": () => ({
      marketplaces: [{ name: "m", path: "/m", plugins: [{ id: "x", name: "X", installed: true }] }],
    }),
    "provider.readPlugin": () => {
      throw new Error("read failed");
    },
    "servers.list": () => {
      throw new Error("no servers");
    },
  });
  const result = await createComposerCatalog({ request, builtIns: BUILT_INS }).read({
    provider: "codex",
    cwd: "/repo",
  });
  assert.deepEqual(result.servers, []);
  assert.ok(result.errors.some((e) => e.source === "servers"));
  assert.ok(result.errors.some((e) => e.source === "mcp"));
  assert.ok(result.skills.some((s) => s.name === "a"));
  assert.ok(result.plugins.some((p) => p.name === "X"));
});

test("commands come only from providers that list them", async () => {
  const listing = fakeRequest({
    "provider.getComposerCapabilities": () => ({ supportsNativeSlashCommandDiscovery: true }),
    "provider.listCommands": () => ({ commands: [{ name: "review", description: "Review" }] }),
  });
  const withCommands = await createComposerCatalog({
    request: listing.request,
    builtIns: BUILT_INS,
  }).read({
    provider: "claudeAgent",
    cwd: "/repo",
  });
  assert.deepEqual(withCommands.commands, [{ name: "review", description: "Review" }]);
  const silent = fakeRequest({ "provider.getComposerCapabilities": () => ({}) });
  const without = await createComposerCatalog({
    request: silent.request,
    builtIns: BUILT_INS,
  }).read({
    provider: "codex",
    cwd: "/repo",
  });
  assert.deepEqual(without.commands, []);
  assert.equal(
    silent.calls.some((c) => c.tag === "provider.listCommands"),
    false,
  );
});
