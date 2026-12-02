// FILE: ship-release.ts
// Purpose: Turns "ship it" into a verified production release tag.
//
// The tag is the trigger for `.github/workflows/desktop-release.yml`, so everything this script
// refuses to do is a release that would either fail preflight minutes later or, worse, publish from
// an unverified commit. Every check below fails closed.
//
// Usage: bun run ship [minor|patch|major|rc] --notes-file <path> --notes-zh-file <path> [--dry-run]
// With no level it takes the next decimal (0.6 -> 0.7, 0.9 -> 1.0); patch is for hotfixes.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validatePublicDesktopReleaseVersion } from "./lib/public-desktop-release.ts";
import {
  assertReleaseVersionIsNewer,
  DEFAULT_RELEASE_BUMP_LEVEL,
  displayReleaseVersion,
  highestReleaseVersion,
  nextReleaseVersion,
  type ObservedReleaseVersion,
  type ReleaseBumpLevel,
} from "./lib/release-update-policy.ts";

const RELEASE_REPOSITORY = "Anthonysu798/DJL";
const BUMP_LEVELS = new Set<ReleaseBumpLevel>(["patch", "minor", "major", "rc"]);

interface ShipOptions {
  readonly level: ReleaseBumpLevel;
  readonly notesFile: string | null;
  readonly notesZhFile: string | null;
  readonly dryRun: boolean;
}

export class ShipError extends Error {}

function run(command: string, args: readonly string[]): string {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}

function tryRun(command: string, args: readonly string[]): string | null {
  try {
    return run(command, args);
  } catch {
    return null;
  }
}

function parseOptions(argv: readonly string[]): ShipOptions {
  let level: ReleaseBumpLevel = DEFAULT_RELEASE_BUMP_LEVEL;
  let notesFile: string | null = null;
  let notesZhFile: string | null = null;
  let dryRun = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]!;
    if (argument === "--dry-run") {
      dryRun = true;
    } else if (argument === "--notes-file") {
      notesFile = argv[index + 1] ?? null;
      index += 1;
      if (!notesFile) throw new ShipError("--notes-file needs a path.");
    } else if (argument === "--notes-zh-file") {
      notesZhFile = argv[index + 1] ?? null;
      index += 1;
      if (!notesZhFile) throw new ShipError("--notes-zh-file needs a path.");
    } else if (BUMP_LEVELS.has(argument as ReleaseBumpLevel)) {
      level = argument as ReleaseBumpLevel;
    } else {
      throw new ShipError(
        `Unknown argument '${argument}'. Usage: ship [minor|patch|major|rc] --notes-file <path> --notes-zh-file <path> [--dry-run]`,
      );
    }
  }

  return { level, notesFile, notesZhFile, dryRun };
}

// ─── PREFLIGHT ───────────────────────────────────────────────

function assertReleasableWorkingTree(): string {
  if (run("git", ["status", "--porcelain"]).length > 0) {
    throw new ShipError(
      "The working tree has uncommitted changes. Commit or stash them before shipping.",
    );
  }

  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (branch !== "main") {
    throw new ShipError(`Releases ship from main, not '${branch}'.`);
  }

  run("git", ["fetch", "origin", "main", "--tags", "--quiet"]);
  const head = run("git", ["rev-parse", "HEAD"]);
  const remoteHead = run("git", ["rev-parse", "origin/main"]);
  if (head !== remoteHead) {
    throw new ShipError(
      `Local main (${head.slice(0, 8)}) does not match origin/main (${remoteHead.slice(0, 8)}). Push or pull first.`,
    );
  }
  return head;
}

function assertProtectedMain(): void {
  const protectedBranch = tryRun("gh", [
    "api",
    `repos/${RELEASE_REPOSITORY}/branches/main`,
    "--jq",
    ".protected",
  ]);
  if (protectedBranch !== "true") {
    throw new ShipError(
      `main is not protected, and the release preflight requires it. Run scripts/setup-release-branch-protection.sh.`,
    );
  }
}

// The release workflow demands a completed, successful Desktop CI run for this exact commit. Check
// it here so a bad tag is never created, instead of discovering it after the tag is public.
function assertDesktopCiSucceeded(commit: string): void {
  const runs = tryRun("gh", [
    "api",
    `repos/${RELEASE_REPOSITORY}/actions/workflows/desktop-ci.yml/runs?head_sha=${commit}&status=completed&per_page=100`,
    "--jq",
    '[.workflow_runs[] | select((.event == "push" or .event == "workflow_dispatch") and .conclusion == "success")] | length',
  ]);
  if (runs === null) {
    throw new ShipError("Could not read Desktop CI runs from GitHub.");
  }
  if (Number(runs) < 1) {
    throw new ShipError(
      `Commit ${commit.slice(0, 8)} has no successful full Desktop CI run. Wait for CI to finish before shipping.`,
    );
  }
}

function readObservedVersions(): ObservedReleaseVersion[] {
  const observed: ObservedReleaseVersion[] = [];
  const versionPattern = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

  const tags = tryRun("gh", [
    "api",
    `repos/${RELEASE_REPOSITORY}/releases?per_page=100`,
    "--jq",
    ".[].tag_name",
  ]);
  if (tags === null) {
    throw new ShipError("Could not read canonical GitHub releases.");
  }
  for (const tag of tags.split("\n").filter(Boolean)) {
    if (versionPattern.test(tag)) {
      observed.push({ source: "canonical GitHub release", version: tag });
    }
  }

  return observed;
}

function assertVersionIsUnused(version: string, tag: string): void {
  if (tryRun("git", ["rev-parse", "--verify", `refs/tags/${tag}`]) !== null) {
    throw new ShipError(`Tag ${tag} already exists locally.`);
  }
  if (tryRun("gh", ["release", "view", tag, "--repo", RELEASE_REPOSITORY]) !== null) {
    throw new ShipError(`Release ${tag} already exists.`);
  }
  if (tryRun("gh", ["api", `repos/${RELEASE_REPOSITORY}/git/ref/tags/${version}`]) !== null) {
    throw new ShipError(`A duplicate non-canonical tag named ${version} already exists.`);
  }
}

// ─── RELEASE NOTES ───────────────────────────────────────────

// The tag annotation becomes the published release body (see desktop-release.yml). It carries the
// notes in both languages: English first, then the Chinese under CHINESE_NOTES_HEADING. The site's
// Chinese changelog reads them from there (apps/landing/app/lib/githubReleases.ts), so a release
// without them would show up untranslated. An h2 is also where every English reader of the body,
// the desktop app's What's New included, already stops.
export const CHINESE_NOTES_HEADING = "## 中文";

export function composeReleaseNotes(version: string, english: string, chinese: string): string {
  const en = english.trim();
  const zh = chinese.trim();
  if (!en) throw new ShipError("The English release notes are empty.");
  if (!zh) throw new ShipError("The Chinese release notes are empty.");
  if (!/[\u4e00-\u9fff]/u.test(zh)) {
    throw new ShipError("The Chinese release notes contain no Chinese. Pass the translation.");
  }
  // A horizontal rule or an h2 ends the notes for every reader of the release body, so either one
  // would cut the notes short on the site and in the app.
  for (const [language, notes] of [
    ["English", en],
    ["Chinese", zh],
  ] as const) {
    const stray = notes
      .split("\n")
      .find((line) => /^\s*---\s*$/u.test(line) || /^##\s/u.test(line));
    if (stray !== undefined) {
      throw new ShipError(
        `The ${language} release notes contain '${stray.trim()}'. Use ### headings and no horizontal rules.`,
      );
    }
  }
  return `DJL v${displayReleaseVersion(version)}\n\n${en}\n\n${CHINESE_NOTES_HEADING}\n\n${zh}\n`;
}

function buildReleaseNotes(version: string, options: ShipOptions): string {
  if (!options.notesFile || !options.notesZhFile) {
    throw new ShipError(
      "Release notes are required in English and Chinese: --notes-file <path> --notes-zh-file <path>.",
    );
  }
  return composeReleaseNotes(
    version,
    readFileSync(resolve(options.notesFile), "utf8"),
    readFileSync(resolve(options.notesZhFile), "utf8"),
  );
}

// ─── ENTRY POINT ─────────────────────────────────────────────

async function main(argv: readonly string[]): Promise<void> {
  const options = parseOptions(argv);

  const commit = assertReleasableWorkingTree();
  assertProtectedMain();
  assertDesktopCiSucceeded(commit);

  const observed = readObservedVersions();
  const highest = highestReleaseVersion(observed);
  if (!highest) {
    throw new ShipError("No published version was observed, so the next version is ambiguous.");
  }
  const { version, tag } = validatePublicDesktopReleaseVersion(
    nextReleaseVersion(highest, options.level),
  );
  assertReleaseVersionIsNewer(version, observed);
  assertVersionIsUnused(version, tag);

  // A dry run without notes only shows the version it would tag.
  const notes =
    options.dryRun && !options.notesFile && !options.notesZhFile
      ? null
      : buildReleaseNotes(version, options);

  console.log(`Shipping ${tag} from ${commit.slice(0, 8)} (highest observed: ${highest})`);
  if (notes) console.log(`\n${notes}`);

  if (options.dryRun || !notes) {
    console.log("Dry run: no tag created.");
    return;
  }

  // --cleanup=verbatim: git otherwise treats '#' lines as comments and silently deletes every
  // markdown heading from the notes, which is exactly what the release body is written in.
  run("git", ["tag", "-a", "--cleanup=verbatim", tag, "-m", notes, commit]);
  try {
    run("git", ["push", "origin", `refs/tags/${tag}`]);
  } catch (cause) {
    run("git", ["tag", "-d", tag]);
    throw new ShipError(`Could not push ${tag}; the local tag was removed. ${String(cause)}`);
  }

  console.log(`\nPushed ${tag}. Desktop Release is now running:`);
  console.log(`https://github.com/${RELEASE_REPOSITORY}/actions/workflows/desktop-release.yml`);
  console.log("Approve the 'production' environment when it reaches the promote job.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof ShipError ? error.message : error);
    process.exitCode = 1;
  });
}
