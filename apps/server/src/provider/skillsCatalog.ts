// FILE: skillsCatalog.ts
// Purpose: Generic Agent Skill discovery primitives (frontmatter parsing, SKILL.md
//          walking) plus the unified cross-provider skills catalog backing DJL
//          portable skills. Aggregates `~/.djl/skills` with every provider-native
//          skills folder, deduping by name with provider-native copies winning for
//          the active provider.
// Layer: Server provider discovery helper
// Exports: parseSkillFrontmatter, collectSkillsFromRoots, discoverSkillsCatalog,
//          mergeSkillsIntoCatalog, filterDisabledSkills, ensureDjlSkillsDir

import * as fs from "node:fs/promises";
import * as nodePath from "node:path";

import type { ProviderKind, ProviderSkillDescriptor } from "@djl/contracts";

import { starterSkillsDir } from "./starterSkills.ts";

type FrontmatterValue = string | boolean;

export interface SkillRoot {
  readonly path: string;
  readonly scope: string;
  readonly includeMarkdownFiles?: boolean;
  /** Set for a Claude Code plugin's skills folder. */
  readonly plugin?: string;
}

// ── Frontmatter parsing ──────────────────────────────────────────────

function stripYamlQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseYamlScalar(value: string): FrontmatterValue {
  const unquoted = stripYamlQuotes(value);
  const normalized = unquoted.toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return unquoted;
}

// Parses the small scalar frontmatter subset used by Agent Skills without pulling in YAML.
export function parseSkillFrontmatter(markdown: string): Record<string, FrontmatterValue> {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const match = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/.exec(normalized);
  if (!match) {
    return {};
  }

  const record: Record<string, FrontmatterValue> = {};
  const lines = (match[1] ?? "").split("\n");
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const separatorIndex = trimmed.indexOf(":");
    if (separatorIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    if (!key || !value) {
      continue;
    }
    // `>` / `|` block scalars: the text is on the indented lines below.
    const block = /^([>|])[+-]?$/.exec(value);
    if (block) {
      const indent = line.length - line.trimStart().length;
      const body: string[] = [];
      while (index + 1 < lines.length) {
        const next = lines[index + 1] ?? "";
        if (next.trim() && next.length - next.trimStart().length <= indent) break;
        body.push(next.trim());
        index++;
      }
      record[key] = (block[1] === ">" ? body.join(" ") : body.join("\n")).trim();
      continue;
    }
    record[key] = parseYamlScalar(value);
  }
  return record;
}

function readStringField(
  frontmatter: Record<string, FrontmatterValue>,
  keys: ReadonlyArray<string>,
): string | undefined {
  for (const key of keys) {
    const value = frontmatter[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
}

function readBooleanField(
  frontmatter: Record<string, FrontmatterValue>,
  keys: ReadonlyArray<string>,
): boolean | undefined {
  for (const key of keys) {
    const value = frontmatter[key];
    if (typeof value === "boolean") {
      return value;
    }
  }
  return undefined;
}

// ── Filesystem walking ───────────────────────────────────────────────

export function ancestorsFromDeepest(cwd: string): string[] {
  const resolved = nodePath.resolve(cwd);
  const ancestors: string[] = [];
  let current = resolved;
  while (true) {
    ancestors.push(current);
    const parent = nodePath.dirname(current);
    if (parent === current) {
      return ancestors;
    }
    current = parent;
  }
}

async function readdirOrEmpty(path: string): Promise<import("node:fs").Dirent[]> {
  try {
    return await fs.readdir(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function isWalkableSkillDirectory(
  parentPath: string,
  dirent: import("node:fs").Dirent,
): Promise<boolean> {
  if (dirent.isDirectory()) {
    return true;
  }
  if (!dirent.isSymbolicLink()) {
    return false;
  }
  try {
    return (await fs.stat(nodePath.join(parentPath, dirent.name))).isDirectory();
  } catch {
    return false;
  }
}

// Skills may be nested one namespace deep, e.g. `.cursor/skills/skills-sh/find-skills`.
// Subdirectories are visited concurrently but results are flattened in sorted name
// order so name-dedup always picks the same winner across runs. Provider skill
// folders may be symlinked, so directory checks intentionally follow symlinks.
async function isReadableMarkdownFile(
  parentPath: string,
  dirent: import("node:fs").Dirent,
): Promise<boolean> {
  if (!dirent.name.toLowerCase().endsWith(".md") || dirent.name.toLowerCase() === "skill.md") {
    return false;
  }
  if (dirent.isFile()) {
    return true;
  }
  if (!dirent.isSymbolicLink()) {
    return false;
  }
  try {
    return (await fs.stat(nodePath.join(parentPath, dirent.name))).isFile();
  } catch {
    return false;
  }
}

export async function collectSkillMarkdownPaths(
  rootPath: string,
  options?: { readonly includeMarkdownFiles?: boolean },
): Promise<string[]> {
  async function visit(dir: string, depth: number): Promise<string[]> {
    const skillPath = nodePath.join(dir, "SKILL.md");
    try {
      const stat = await fs.stat(skillPath);
      if (stat.isFile()) {
        return [skillPath];
      }
    } catch {
      // Keep walking; this directory may be a namespace rather than a skill.
    }

    if (depth >= 2) {
      return [];
    }

    const dirents = await readdirOrEmpty(dir);
    const directMarkdownFiles =
      depth === 0 && options?.includeMarkdownFiles
        ? (
            await Promise.all(
              dirents.map(async (dirent) => ({
                name: dirent.name,
                isMarkdownFile: await isReadableMarkdownFile(dir, dirent),
              })),
            )
          )
            .filter((entry) => entry.isMarkdownFile)
            .map((entry) => nodePath.join(dir, entry.name))
            .toSorted()
        : [];
    const subdirNames = (
      await Promise.all(
        dirents.map(async (dirent) => ({
          name: dirent.name,
          isDirectory: await isWalkableSkillDirectory(dir, dirent),
        })),
      )
    )
      .filter((entry) => entry.isDirectory)
      .map((entry) => entry.name)
      .toSorted();
    const nested = await Promise.all(
      subdirNames.map((name) => visit(nodePath.join(dir, name), depth + 1)),
    );
    return [...directMarkdownFiles, ...nested.flat()];
  }

  return visit(rootPath, 0);
}

export async function readSkillDescriptor(input: {
  readonly skillPath: string;
  readonly scope: string;
  readonly plugin?: string;
}): Promise<ProviderSkillDescriptor | null> {
  let raw: string;
  try {
    raw = await fs.readFile(input.skillPath, "utf8");
  } catch {
    return null;
  }

  const frontmatter = parseSkillFrontmatter(raw);
  const skillFilename = nodePath.basename(input.skillPath);
  const fallbackName =
    skillFilename.toLowerCase() === "skill.md"
      ? nodePath.basename(nodePath.dirname(input.skillPath))
      : nodePath.basename(input.skillPath, nodePath.extname(input.skillPath));
  const baseName = readStringField(frontmatter, ["name"]) ?? fallbackName;
  // Claude Code invokes plugin skills as `plugin:skill`, so that is the skill's real name.
  const name = input.plugin ? `${input.plugin}:${baseName}` : baseName;
  const description = readStringField(frontmatter, ["description"]);
  const displayName = readStringField(frontmatter, ["display-name", "displayName", "title"]);
  const shortDescription = readStringField(frontmatter, [
    "short-description",
    "shortDescription",
    "summary",
  ]);
  const disabled =
    readBooleanField(frontmatter, ["disable-model-invocation", "disableModelInvocation"]) === true;
  // Plugin skills show their own name; the plugin is shown beside it.
  const shownName = displayName ?? (input.plugin ? baseName : undefined);

  return {
    name,
    ...(description ? { description } : {}),
    path: input.skillPath,
    enabled: !disabled,
    scope: input.scope,
    ...(input.plugin ? { plugin: input.plugin } : {}),
    ...(shownName || shortDescription
      ? {
          interface: {
            ...(shownName ? { displayName: shownName } : {}),
            ...(shortDescription ? { shortDescription } : {}),
          },
        }
      : {}),
  };
}

export function skillNameKey(name: string): string {
  return name.trim().toLowerCase();
}

async function collectSkillDescriptorsFromRoots(
  roots: ReadonlyArray<SkillRoot>,
): Promise<ProviderSkillDescriptor[]> {
  const skillsPerRoot = await Promise.all(
    roots.map(async (root) => {
      const skillPaths = await collectSkillMarkdownPaths(
        root.path,
        root.includeMarkdownFiles ? { includeMarkdownFiles: true } : undefined,
      );
      const descriptors = await Promise.all(
        skillPaths.map((skillPath) =>
          readSkillDescriptor({
            skillPath,
            scope: root.scope,
            ...(root.plugin ? { plugin: root.plugin } : {}),
          }),
        ),
      );
      return descriptors.filter((skill) => skill !== null);
    }),
  );
  return skillsPerRoot.flat();
}

// Scans all roots concurrently, then dedupes by name in root order so earlier
// roots keep precedence. Within a root, SKILL.md path order is preserved.
export async function collectSkillsFromRoots(
  roots: ReadonlyArray<SkillRoot>,
): Promise<ProviderSkillDescriptor[]> {
  const allSkills = await collectSkillDescriptorsFromRoots(roots);
  const byName = new Map<string, ProviderSkillDescriptor>();
  for (const skill of allSkills) {
    const key = skillNameKey(skill.name);
    if (!byName.has(key)) {
      byName.set(key, skill);
    }
  }
  return [...byName.values()];
}

// ── Unified cross-provider catalog ───────────────────────────────────

export interface SkillsCatalogDiscoveryInput {
  /** Optional workspace cwd; when present, project-level skill folders are included. */
  readonly cwd?: string | null;
  readonly homeDir: string;
  /** DJL base dir (usually `~/.djl`); skills live in `{base}/skills`. */
  readonly djlBaseDir: string;
  /** Provider whose native copies should win when the same skill exists in several roots. */
  readonly provider?: ProviderKind | null;
  /** Settings needs every origin; composer/provider pickers keep one winner by name. */
  readonly includeDuplicateOrigins?: boolean;
  /** Bypass the short-lived discovery cache. */
  readonly forceReload?: boolean;
}

export interface SkillsCatalogRootInput extends SkillsCatalogDiscoveryInput {
  /** Native provider scans can opt out; the catalog itself always includes DJL. */
  readonly includeDjlRoot?: boolean;
}

const HOME_ORIGIN_ORDER = [
  "djl",
  "codex",
  "claude",
  "cursor",
  "gemini",
  "grok",
  "factory",
  "kilo",
  "opencode",
  "pi",
  "agents",
] as const;
export type SkillsCatalogOrigin = (typeof HOME_ORIGIN_ORDER)[number] | "project";

// Composer skill pickers refetch aggressively (per keystroke, per provider); a
// short TTL absorbs that burst while still picking up new skill files quickly.
const SKILLS_CATALOG_CACHE_TTL_MS = 15_000;
const SKILLS_CATALOG_CACHE_MAX_ENTRIES = 64;

interface SkillsCatalogCacheEntry {
  readonly at: number;
  readonly skills: ReadonlyArray<ProviderSkillDescriptor>;
}

const skillsCatalogCache = new Map<string, SkillsCatalogCacheEntry>();
const skillsCatalogInflight = new Map<string, Promise<ReadonlyArray<ProviderSkillDescriptor>>>();
const ensuredDjlSkillsDirs = new Set<string>();

export function clearSkillsCatalogCacheForTests(): void {
  skillsCatalogCache.clear();
  skillsCatalogInflight.clear();
  ensuredDjlSkillsDirs.clear();
}

/** Call after writing a skill file, so the next listing reads the folders again. */
export function invalidateSkillsCatalogCache(): void {
  skillsCatalogCache.clear();
}

export function djlSkillsDir(djlBaseDir: string): string {
  return nodePath.join(djlBaseDir, "skills");
}

// Creates the portable skills folder on first use so users have a drop-in target.
export async function ensureDjlSkillsDir(djlBaseDir: string): Promise<string> {
  const dir = djlSkillsDir(djlBaseDir);
  if (ensuredDjlSkillsDirs.has(dir)) {
    return dir;
  }
  try {
    await fs.mkdir(dir, { recursive: true });
    ensuredDjlSkillsDirs.add(dir);
  } catch {
    // Discovery still works without the folder; reads simply return nothing.
  }
  return dir;
}

type SkillsHomeOrigin = (typeof HOME_ORIGIN_ORDER)[number];

interface SkillOriginRootSpec {
  readonly homeRoots: (input: SkillsCatalogDiscoveryInput) => string[];
  readonly projectRootNames: readonly string[];
}

const SKILL_ORIGIN_ROOTS = {
  djl: {
    homeRoots: (input) => [djlSkillsDir(input.djlBaseDir)],
    projectRootNames: [".djl", ".djl"],
  },
  codex: {
    // Keep DJL's existing Codex-local root. Official Codex discovery uses
    // `.agents/skills`, which is represented separately by the shared origin.
    homeRoots: (input) => [nodePath.join(input.homeDir, ".codex", "skills")],
    projectRootNames: [".codex"],
  },
  claude: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".claude", "skills")],
    projectRootNames: [".claude"],
  },
  cursor: {
    homeRoots: (input) => [
      nodePath.join(input.homeDir, ".cursor", "skills-cursor"),
      nodePath.join(input.homeDir, ".cursor", "skills"),
    ],
    projectRootNames: [".cursor"],
  },
  gemini: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".gemini", "skills")],
    projectRootNames: [".gemini"],
  },
  grok: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".grok", "skills")],
    projectRootNames: [".grok"],
  },
  factory: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".factory", "skills")],
    projectRootNames: [".factory"],
  },
  kilo: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".kilo", "skills")],
    projectRootNames: [".kilo"],
  },
  opencode: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".config", "opencode", "skills")],
    projectRootNames: [".opencode"],
  },
  pi: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".pi", "agent", "skills")],
    projectRootNames: [".pi"],
  },
  agents: {
    homeRoots: (input) => [nodePath.join(input.homeDir, ".agents", "skills")],
    projectRootNames: [".agents"],
  },
} as const satisfies Record<SkillsHomeOrigin, SkillOriginRootSpec>;

const PROVIDER_SKILL_ORIGIN_PREFERENCES = {
  codex: ["codex", "agents"],
  claudeAgent: ["claude"],
  cursor: ["cursor", "agents", "claude", "codex"],
  gemini: ["agents", "gemini"],
  grok: ["grok", "claude", "agents"],
  kimi: ["agents"],
  iflow: ["agents"],
  qwen: ["agents"],
  copilot: ["agents"],
  codebuddy: ["agents"],
  droid: ["factory", "agents", "claude", "codex"],
  kilo: ["kilo", "agents", "claude"],
  opencode: ["opencode", "claude", "agents"],
  pi: ["pi", "agents"],
  // Muse Code reads .agents, .claude and .codex skill folders itself.
  muse: ["agents", "claude", "codex"],
  // The Claude Code harness serves these coding plans, so Claude skills are native.
  doubao: ["claude"],
  deepseek: ["claude"],
  djlCloud: [],
  localChat: [],
} as const satisfies Partial<Record<ProviderKind, readonly SkillsHomeOrigin[]>>;

function homeRootsForOrigin(
  origin: SkillsHomeOrigin,
  input: SkillsCatalogDiscoveryInput,
): string[] {
  return SKILL_ORIGIN_ROOTS[origin].homeRoots(input);
}

function projectRootNamesForOrigin(origin: SkillsHomeOrigin): readonly string[] {
  return SKILL_ORIGIN_ROOTS[origin].projectRootNames;
}

// Native copies first so an agent keeps using its own skill, then DJL as the
// portable fallback, then the remaining provider homes for cross-provider reuse.
function preferredOriginsForProvider(
  provider: ProviderKind | null | undefined,
): ReadonlyArray<SkillsHomeOrigin> {
  return provider && provider !== "group"
    ? (PROVIDER_SKILL_ORIGIN_PREFERENCES[provider] ?? [])
    : [];
}

function orderedOriginsForProvider(
  provider: ProviderKind | null | undefined,
  includeDjlRoot = true,
  includeRemainingOrigins = true,
): SkillsHomeOrigin[] {
  const preferred = preferredOriginsForProvider(provider);
  const ordered = [...preferred];
  if (includeDjlRoot && !ordered.includes("djl")) {
    ordered.push("djl");
  }
  if (!includeRemainingOrigins) {
    return ordered.filter((origin) => includeDjlRoot || origin !== "djl");
  }
  for (const origin of HOME_ORIGIN_ORDER) {
    if (!includeDjlRoot && origin === "djl") {
      continue;
    }
    if (!ordered.includes(origin)) {
      ordered.push(origin);
    }
  }
  return ordered;
}

function rootsForOrderedOrigins(
  input: SkillsCatalogRootInput,
  orderedOrigins: ReadonlyArray<SkillsHomeOrigin>,
): SkillRoot[] {
  const homeRoots = orderedOrigins.flatMap((origin) =>
    homeRootsForOrigin(origin, input).map((path) =>
      Object.assign({ path, scope: origin }, origin === `pi` ? { includeMarkdownFiles: true } : {}),
    ),
  );
  const homeRootPaths = new Set(homeRoots.map((root) => nodePath.resolve(root.path)));

  const projectRoots: SkillRoot[] = [];
  const cwd = input.cwd?.trim();
  if (cwd) {
    for (const ancestor of ancestorsFromDeepest(cwd)) {
      const seenRootNames = new Set<string>();
      for (const origin of orderedOrigins) {
        for (const rootName of projectRootNamesForOrigin(origin)) {
          if (seenRootNames.has(rootName)) {
            continue;
          }
          seenRootNames.add(rootName);
          const rootPath = nodePath.join(ancestor, rootName, "skills");
          // A cwd under the home dir reaches the home skill folders as
          // "project ancestors"; skip them here so each folder is scanned once
          // and keeps its true origin scope. Precedence is unchanged because
          // project and home roots share the same origin ordering.
          if (homeRootPaths.has(nodePath.resolve(rootPath))) {
            continue;
          }
          projectRoots.push({
            path: rootPath,
            scope: "project",
            ...(origin === "pi" ? { includeMarkdownFiles: true } : {}),
          });
        }
      }
    }
  }

  return [...projectRoots, ...homeRoots];
}

async function readJsonRecord(path: string): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function enabledPluginKeys(settings: Record<string, unknown> | null): Set<string> {
  const enabled = settings?.enabledPlugins;
  if (!enabled || typeof enabled !== "object" || Array.isArray(enabled)) return new Set();
  return new Set(
    Object.entries(enabled as Record<string, unknown>)
      .filter(([, value]) => value === true)
      .map(([key]) => key),
  );
}

function isWithin(child: string, parent: string): boolean {
  const relative = nodePath.relative(nodePath.resolve(parent), nodePath.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !nodePath.isAbsolute(relative));
}

/**
 * Skills folders of the Claude Code plugins that are installed and enabled: user-scoped
 * plugins enabled in ~/.claude/settings.json, and project-scoped plugins when the cwd is
 * inside that project and the project (or user) settings enable them.
 */
export async function claudePluginSkillRoots(input: {
  readonly homeDir: string;
  readonly cwd?: string | null;
}): Promise<SkillRoot[]> {
  const claudeDir = nodePath.join(input.homeDir, ".claude");
  const installed = await readJsonRecord(
    nodePath.join(claudeDir, "plugins", "installed_plugins.json"),
  );
  const plugins = installed?.plugins;
  if (!plugins || typeof plugins !== "object" || Array.isArray(plugins)) return [];
  const userEnabled = enabledPluginKeys(
    await readJsonRecord(nodePath.join(claudeDir, "settings.json")),
  );
  const cwd = input.cwd?.trim();
  const roots: SkillRoot[] = [];
  for (const [key, entries] of Object.entries(plugins as Record<string, unknown>)) {
    const pluginName = key.split("@")[0]?.trim();
    if (!pluginName || !Array.isArray(entries)) continue;
    for (const raw of entries) {
      const entry = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
      const installPath = typeof entry?.installPath === "string" ? entry.installPath : null;
      if (!installPath) continue;
      let enabled = false;
      if (entry?.scope === "project") {
        const projectPath = typeof entry.projectPath === "string" ? entry.projectPath : null;
        if (!projectPath || !cwd || !isWithin(cwd, projectPath)) continue;
        const projectEnabled = new Set([
          ...enabledPluginKeys(
            await readJsonRecord(nodePath.join(projectPath, ".claude", "settings.json")),
          ),
          ...enabledPluginKeys(
            await readJsonRecord(nodePath.join(projectPath, ".claude", "settings.local.json")),
          ),
        ]);
        enabled = projectEnabled.has(key) || userEnabled.has(key);
      } else {
        enabled = userEnabled.has(key);
      }
      if (!enabled) continue;
      roots.push({
        path: nodePath.join(installPath, "skills"),
        scope: "claude",
        plugin: pluginName,
      });
      break;
    }
  }
  return roots.toSorted((a, b) => (a.plugin ?? "").localeCompare(b.plugin ?? ""));
}

export function skillsCatalogRoots(input: SkillsCatalogRootInput): SkillRoot[] {
  return rootsForOrderedOrigins(
    input,
    orderedOriginsForProvider(input.provider, input.includeDjlRoot !== false),
  );
}

export function providerNativeSkillRoots(input: SkillsCatalogRootInput): SkillRoot[] {
  return rootsForOrderedOrigins(input, orderedOriginsForProvider(input.provider, false, false));
}

export async function discoverSkillsCatalog(
  input: SkillsCatalogDiscoveryInput,
): Promise<ProviderSkillDescriptor[]> {
  if (process.env.DJL_COMPUTER_QA_PROFILE === "1") return [];
  const cacheKey = [
    input.cwd?.trim() ?? "",
    input.provider ?? "",
    input.homeDir,
    input.djlBaseDir,
    input.includeDuplicateOrigins ? "all-origins" : "deduped",
  ].join("\u0000");

  if (!input.forceReload) {
    const entry = skillsCatalogCache.get(cacheKey);
    if (entry && Date.now() - entry.at <= SKILLS_CATALOG_CACHE_TTL_MS) {
      return [...entry.skills];
    }
  }

  const inflight = skillsCatalogInflight.get(cacheKey);
  if (inflight) {
    return [...(await inflight)];
  }

  const scan = (async () => {
    await ensureDjlSkillsDir(input.djlBaseDir);
    // Plugin skills come last: a user's own skill of the same name wins.
    // DJL's bundled starter skills (the new-chat topics) come after everything the user owns.
    // Settings lists only the user's own skills, which it can edit.
    const starterDir = input.includeDuplicateOrigins ? null : starterSkillsDir();
    const roots = [
      ...skillsCatalogRoots(input),
      ...(await claudePluginSkillRoots(input)),
      ...(starterDir ? [{ path: starterDir, scope: "built-in" }] : []),
    ];
    const skills = input.includeDuplicateOrigins
      ? await collectSkillDescriptorsFromRoots(roots)
      : await collectSkillsFromRoots(roots);

    skillsCatalogCache.delete(cacheKey);
    skillsCatalogCache.set(cacheKey, { at: Date.now(), skills });
    while (skillsCatalogCache.size > SKILLS_CATALOG_CACHE_MAX_ENTRIES) {
      const oldestKey = skillsCatalogCache.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      skillsCatalogCache.delete(oldestKey);
    }
    return skills;
  })();

  skillsCatalogInflight.set(cacheKey, scan);
  try {
    return [...(await scan)];
  } finally {
    skillsCatalogInflight.delete(cacheKey);
  }
}

// Provider-native discovery results win on name conflicts; catalog entries fill the gaps.
export function mergeSkillsIntoCatalog(input: {
  readonly native: ReadonlyArray<ProviderSkillDescriptor>;
  readonly catalog: ReadonlyArray<ProviderSkillDescriptor>;
}): ProviderSkillDescriptor[] {
  const byName = new Map<string, ProviderSkillDescriptor>();
  for (const skill of [...input.native, ...input.catalog]) {
    const key = skillNameKey(skill.name);
    if (!byName.has(key)) {
      byName.set(key, skill);
    }
  }
  return [...byName.values()];
}

export function filterDisabledSkills(
  skills: ReadonlyArray<ProviderSkillDescriptor>,
  disabledNames: ReadonlyArray<string>,
): ProviderSkillDescriptor[] {
  if (disabledNames.length === 0) {
    return [...skills];
  }
  const disabled = new Set(disabledNames.map((name) => skillNameKey(name)));
  return skills.filter((skill) => !disabled.has(skillNameKey(skill.name)));
}
