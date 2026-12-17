// FILE: build-linux-bundle.ts
// Purpose: Packs the DJL server as a self-contained Linux tarball for remote machines:
//          a pinned Bun runtime, the built server, its Linux runtime dependencies and the
//          phone gateway. `bin/djl serve` then runs on a host with nothing else installed.
// Layer: Server build script
// Usage: bun apps/server/scripts/build-linux-bundle.ts [--arch x64|arm64|all] [--skip-build]
//          [--release-version <v>]  also writes server-bundles.json: each tarball's SHA-256 and
//          its download URLs on the v<v> GitHub release and the Hong Kong OSS mirror. The desktop
//          app ships that manifest, and hosts download and verify the bundle against it.

import { execFileSync } from "node:child_process";
import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import rootPackageJson from "../../../package.json" with { type: "json" };
import serverPackageJson from "../package.json" with { type: "json" };
import { DESKTOP_STAGE_DEPENDENCY_OVERRIDES } from "../../../scripts/lib/desktop-stage-dependency-overrides.ts";
import {
  DESKTOP_STAGE_OVERRIDE_LOCK_PATH,
  deriveDesktopStageLock,
  parseBunLock,
} from "../../../scripts/lib/desktop-stage-lockfile.ts";
import { pruneDesktopStageUnusedPaths } from "../../../scripts/lib/desktop-stage-native-dependencies.ts";
import { omitBundledWorkspaceDependencies } from "../../../scripts/lib/desktop-runtime-dependencies.ts";
import { resolveCatalogDependencies } from "../../../scripts/lib/resolve-catalog.ts";

export type BundleArch = "x64" | "arm64";

/** Loaded lazily by the server and never needed on a headless Linux host running under Bun. */
export const BUNDLE_EXCLUDED_DEPENDENCIES: ReadonlyArray<string> = [
  // Bun.spawn({ terminal }) replaces it under Bun (terminal/runtimeLayer.ts).
  "node-pty",
  // The local AI-text detector model; dynamically imported and optional.
  "@huggingface/transformers",
];

/** Official Bun release asset per arch. x64 uses the baseline build so pre-AVX2 VPS CPUs work. */
export function bunAssetName(arch: BundleArch): string {
  return arch === "arm64" ? "bun-linux-aarch64" : "bun-linux-x64-baseline";
}

export function bundleFileName(arch: BundleArch, version: string): string {
  return `djl-server-linux-${arch}-${version}.tar.gz`;
}

/** Finds an asset's hash in a release SHASUMS256.txt ("<hex>  <file>" lines). */
export function shasumFor(shasums: string, fileName: string): string | null {
  for (const line of shasums.split("\n")) {
    const match = /^([0-9a-f]{64})\s+\*?(\S+)$/.exec(line.trim());
    if (match && match[2] === fileName) return match[1]!;
  }
  return null;
}

export const LAUNCHER_SCRIPT = `#!/bin/sh
# DJL server launcher: runs the bundled Bun on the bundled server.
set -e
# The path this was started by, links kept, so a service unit survives version switches.
case "$0" in
  /*) DJL_LAUNCHER="$0" ;;
  *) DJL_LAUNCHER="$(pwd)/$0" ;;
esac
export DJL_LAUNCHER
self="$0"
while [ -h "$self" ]; do
  link=$(readlink "$self")
  case "$link" in
    /*) self="$link" ;;
    *) self="$(dirname "$self")/$link" ;;
  esac
done
DJL_BUNDLE_ROOT=$(cd "$(dirname "$self")/.." && pwd -P)
export DJL_BUNDLE_ROOT
# Agent tools DJL installed over SSH (Node.js, npm CLIs) come first, under systemd too.
tools="$HOME/.djl-remote/tools"
if [ -d "$tools/node/bin" ]; then PATH="$tools/node/bin:$PATH"; fi
if [ -d "$tools/npm-global/bin" ]; then
  PATH="$tools/npm-global/bin:$PATH"
  NPM_CONFIG_PREFIX="$tools/npm-global"
  export NPM_CONFIG_PREFIX
fi
export PATH
exec "$DJL_BUNDLE_ROOT/runtime/bun" "$DJL_BUNDLE_ROOT/server/dist/index.mjs" "$@"
`;

const serverDir = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(serverDir, "../..");
const cacheDir = path.join(serverDir, ".bundle-cache");
const outDir = path.join(serverDir, "dist-bundles");

function log(message: string): void {
  console.log(`[linux-bundle] ${message}`);
}

function run(command: string, args: ReadonlyArray<string>, cwd: string, env?: NodeJS.ProcessEnv) {
  execFileSync(command, args, { cwd, stdio: "inherit", env: env ?? process.env });
}

function capture(command: string, args: ReadonlyArray<string>, cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8" }).trim();
}

function sha256File(file: string): string {
  return Crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function bunVersion(): string {
  const pinned = /^bun@(.+)$/.exec(rootPackageJson.packageManager ?? "")?.[1];
  return pinned ?? capture("bun", ["--version"], repoRoot);
}

/** `<server version>-<git sha>`, plus a dist hash when the tree has uncommitted changes. */
function bundleVersion(): string {
  const sha = capture("git", ["rev-parse", "--short=9", "HEAD"], repoRoot);
  const dirty = capture(
    "git",
    ["status", "--porcelain", "--", "apps/server", "packages", "apps/remote-gateway"],
    repoRoot,
  );
  const base = `${serverPackageJson.version}-${sha}`;
  if (!dirty) return base;
  // The server build and the phone gateway's sources: a change to either is a new version.
  const hash = Crypto.createHash("sha256").update(
    sha256File(path.join(serverDir, "dist/index.mjs")),
  );
  const gatewayDir = path.join(repoRoot, "apps/remote-gateway");
  for (const dir of ["bin", "src"]) {
    const files = fs
      .readdirSync(path.join(gatewayDir, dir), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .toSorted();
    for (const file of files) hash.update(path.relative(gatewayDir, file)).update(sha256File(file));
  }
  return `${base}-dev.${hash.digest("hex").slice(0, 8)}`;
}

function download(url: string, destination: string): void {
  const temp = `${destination}.part`;
  run(
    "curl",
    ["-fsSL", "--retry", "3", "--max-time", "600", "-o", temp, url],
    path.dirname(destination),
  );
  fs.renameSync(temp, destination);
}

/** Downloads (once) and verifies the pinned Bun Linux binary; returns its path. */
async function ensureBunRuntime(arch: BundleArch): Promise<string> {
  const version = bunVersion();
  const asset = bunAssetName(arch);
  const dir = path.join(cacheDir, "bun", version);
  fs.mkdirSync(dir, { recursive: true });
  const releaseBase = `https://github.com/oven-sh/bun/releases/download/bun-v${version}`;
  const shasumsPath = path.join(dir, "SHASUMS256.txt");
  if (!fs.existsSync(shasumsPath)) download(`${releaseBase}/SHASUMS256.txt`, shasumsPath);
  const expected = shasumFor(fs.readFileSync(shasumsPath, "utf8"), `${asset}.zip`);
  if (!expected) throw new Error(`SHASUMS256.txt for Bun ${version} has no ${asset}.zip.`);
  const zipPath = path.join(dir, `${asset}.zip`);
  if (!fs.existsSync(zipPath) || sha256File(zipPath) !== expected) {
    log(`Downloading Bun ${version} (${asset})...`);
    download(`${releaseBase}/${asset}.zip`, zipPath);
  }
  const actual = sha256File(zipPath);
  if (actual !== expected) {
    fs.rmSync(zipPath, { force: true });
    throw new Error(`Bun ${asset}.zip checksum mismatch: expected ${expected}, got ${actual}.`);
  }
  const extractDir = path.join(dir, asset);
  const binary = path.join(extractDir, asset, "bun");
  if (!fs.existsSync(binary)) {
    fs.rmSync(extractDir, { recursive: true, force: true });
    run("unzip", ["-q", "-o", zipPath, "-d", extractDir], dir);
  }
  return binary;
}

function newestMtime(dir: string): number {
  let newest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    newest = Math.max(newest, fs.statSync(path.join(entry.parentPath, entry.name)).mtimeMs);
  }
  return newest;
}

function ensureServerBuild(skipBuild: boolean): void {
  const entry = path.join(serverDir, "dist/index.mjs");
  const exists = fs.existsSync(entry);
  if (skipBuild) {
    if (!exists) throw new Error("apps/server/dist is missing; run without --skip-build.");
    return;
  }
  const stale = !exists || newestMtime(path.join(serverDir, "src")) > fs.statSync(entry).mtimeMs;
  if (stale) {
    log("Building apps/server...");
    run("bun", ["run", "build"], serverDir);
  }
  if (!fs.existsSync(path.join(serverDir, "dist/client/index.html"))) {
    log("Warning: dist/client is missing (build apps/web first); the bundle has no web UI.");
  }
}

function copyServerDist(target: string): void {
  // ESM entry and chunks only: bin/djl runs index.mjs, so the CommonJS build is dead weight.
  fs.cpSync(path.join(serverDir, "dist"), target, {
    recursive: true,
    filter: (source) => !source.endsWith(".cjs") && !source.endsWith(".map"),
  });
}

function writeServerManifest(serverStage: string, version: string): void {
  const dependencies = resolveCatalogDependencies(
    Object.fromEntries(
      Object.entries(omitBundledWorkspaceDependencies(serverPackageJson.dependencies)).filter(
        ([name]) => !BUNDLE_EXCLUDED_DEPENDENCIES.includes(name),
      ),
    ),
    rootPackageJson.workspaces.catalog,
    "apps/server",
  );
  const manifest = {
    name: "djl-server-bundle",
    version,
    private: true,
    type: "module",
    dependencies,
    devDependencies: {},
    overrides: { ...DESKTOP_STAGE_DEPENDENCY_OVERRIDES },
  };
  fs.writeFileSync(
    path.join(serverStage, "package.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  const lock = deriveDesktopStageLock({
    workspaceLock: parseBunLock(fs.readFileSync(path.join(repoRoot, "bun.lock"), "utf8")),
    overrideLock: parseBunLock(
      fs.readFileSync(path.join(repoRoot, DESKTOP_STAGE_OVERRIDE_LOCK_PATH), "utf8"),
    ),
    stage: manifest,
    dependencyOwners: Object.fromEntries(
      Object.keys(dependencies).map((name) => [name, serverPackageJson.name]),
    ),
    pinnedOverrides: DESKTOP_STAGE_DEPENDENCY_OVERRIDES,
  });
  fs.writeFileSync(path.join(serverStage, "bun.lock"), `${JSON.stringify(lock, null, 2)}\n`);
}

function stageRemoteGateway(target: string, tempRoot: string): void {
  const source = path.join(repoRoot, "apps/remote-gateway");
  for (const name of ["bin", "src", "package.json", "UPSTREAM_LICENSE"]) {
    fs.cpSync(path.join(source, name), path.join(target, name), { recursive: true });
  }
  const modules = path.join(target, "node_modules");
  for (const name of ["ws", "qrcode-terminal"]) {
    const real = fs.realpathSync(path.join(source, "node_modules", name));
    fs.cpSync(real, path.join(modules, name), { recursive: true, dereference: true });
  }
  // @djl/remote-protocol is a workspace package that needs `effect`: bundle it into one file.
  const protocolDir = path.join(modules, "@djl/remote-protocol");
  fs.mkdirSync(protocolDir, { recursive: true });
  const outfile = path.join(tempRoot, "remote-protocol.cjs");
  run(
    "bun",
    [
      "build",
      path.join(repoRoot, "packages/remote-protocol/src/index.ts"),
      "--target=node",
      "--format=cjs",
      `--outfile=${outfile}`,
    ],
    repoRoot,
  );
  fs.copyFileSync(outfile, path.join(protocolDir, "index.cjs"));
  fs.writeFileSync(
    path.join(protocolDir, "package.json"),
    `${JSON.stringify({ name: "@djl/remote-protocol", version: "0.1.0", main: "./index.cjs" }, null, 2)}\n`,
  );
}

/** Bundle-only trims: the bundled Bun is a glibc build, so musl binaries never load either. */
export function listBundleUnusedPaths(nodeModules: string, arch: BundleArch): string[] {
  const unused: string[] = [];
  const packageDirs = (dir: string) =>
    fs.existsSync(dir) ? fs.readdirSync(dir).map((name) => path.join(dir, name)) : [];
  for (const entry of packageDirs(nodeModules)) {
    const name = path.basename(entry);
    const candidates = name.startsWith("@") ? packageDirs(entry) : [entry];
    for (const candidate of candidates) {
      if (/musl/.test(path.basename(candidate))) unused.push(candidate);
    }
  }
  // koffi ships prebuilt binaries for every OS and CPU in one package.
  for (const slice of packageDirs(path.join(nodeModules, "koffi/build/koffi"))) {
    if (path.basename(slice) !== `linux_${arch}`) unused.push(slice);
  }
  for (const entry of fs.readdirSync(nodeModules, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && /\.(map|d\.ts|d\.mts|d\.cts)$/.test(entry.name)) {
      unused.push(path.join(entry.parentPath, entry.name));
    }
  }
  return unused;
}

function measureBytes(target: string): number {
  const stats = fs.lstatSync(target);
  if (!stats.isDirectory()) return stats.size;
  return fs
    .readdirSync(target)
    .reduce((total, name) => total + measureBytes(path.join(target, name)), 0);
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

async function buildBundle(arch: BundleArch, version: string): Promise<string> {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), `djl-linux-bundle-${arch}-`));
  try {
    // Staged outside the repository so bun never mistakes it for a workspace member.
    const stage = path.join(tempRoot, "stage");
    const serverStage = path.join(stage, "server");
    fs.mkdirSync(path.join(stage, "bin"), { recursive: true });
    fs.mkdirSync(path.join(stage, "runtime"), { recursive: true });
    fs.mkdirSync(serverStage, { recursive: true });

    fs.writeFileSync(path.join(stage, "bin/djl"), LAUNCHER_SCRIPT, { mode: 0o755 });
    fs.copyFileSync(await ensureBunRuntime(arch), path.join(stage, "runtime/bun"));
    fs.chmodSync(path.join(stage, "runtime/bun"), 0o755);
    fs.writeFileSync(path.join(stage, "VERSION"), `${version}\n`);

    copyServerDist(path.join(serverStage, "dist"));
    writeServerManifest(serverStage, version);
    log(`Installing server dependencies for linux/${arch}...`);
    run(
      "bun",
      ["install", "--frozen-lockfile", "--production", "--os", "linux", "--cpu", arch],
      serverStage,
    );
    const { removedBytes } = pruneDesktopStageUnusedPaths({
      stageAppDir: serverStage,
      platform: "linux",
      arch,
    });
    let bundleRemoved = 0;
    for (const unused of listBundleUnusedPaths(path.join(serverStage, "node_modules"), arch)) {
      if (!fs.existsSync(unused)) continue;
      bundleRemoved += measureBytes(unused);
      fs.rmSync(unused, { recursive: true, force: true });
    }
    log(`Pruned ${formatBytes(removedBytes + bundleRemoved)} the server never loads.`);
    fs.rmSync(path.join(serverStage, "node_modules/.bin"), { recursive: true, force: true });

    stageRemoteGateway(path.join(stage, "remote-gateway"), tempRoot);

    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, bundleFileName(arch, version));
    const tarArgs = ["-czf", outFile, "-C", stage];
    // bsdtar on macOS would add AppleDouble files and xattr headers GNU tar warns about.
    if (process.platform === "darwin") tarArgs.unshift("--no-mac-metadata", "--no-xattrs");
    run("tar", [...tarArgs, "VERSION", "bin", "runtime", "server", "remote-gateway"], stage, {
      ...process.env,
      COPYFILE_DISABLE: "1",
    });
    log(`${path.relative(repoRoot, outFile)}: ${formatBytes(fs.statSync(outFile).size)}`);
    return outFile;
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

export const BUNDLE_MANIFEST_FILE = "server-bundles.json";
export const RELEASE_REPOSITORY = "Anthonysu798/DJL";
export const OSS_RELEASE_BASE = "https://djl-china-releases.oss-accelerate.aliyuncs.com/releases";

/** Download URLs for a published bundle: the GitHub release first, then the Hong Kong mirror. */
export function bundleDownloadUrls(releaseVersion: string, fileName: string): string[] {
  if (!/^[0-9]+\.[0-9]+(\.[0-9]+)?(-[0-9A-Za-z.]+)?$/.test(releaseVersion)) {
    throw new Error(`Not a release version: ${releaseVersion}`);
  }
  return [
    `https://github.com/${RELEASE_REPOSITORY}/releases/download/v${releaseVersion}/${fileName}`,
    `${OSS_RELEASE_BASE}/${releaseVersion}/${fileName}`,
  ];
}

export function createBundleManifest(
  version: string,
  releaseVersion: string,
  files: ReadonlyArray<{ arch: BundleArch; file: string; sha256: string; size: number }>,
) {
  return {
    schema: 1 as const,
    version,
    bundles: files.map((entry) => ({
      ...entry,
      urls: bundleDownloadUrls(releaseVersion, entry.file),
    })),
  };
}

function parseArgs(argv: ReadonlyArray<string>): {
  arches: BundleArch[];
  skipBuild: boolean;
  releaseVersion: string | null;
} {
  let arch = "all";
  let skipBuild = false;
  let releaseVersion: string | null = null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--arch") arch = argv[(index += 1)] ?? "";
    else if (arg.startsWith("--arch=")) arch = arg.slice("--arch=".length);
    else if (arg === "--skip-build") skipBuild = true;
    else if (arg === "--release-version") releaseVersion = argv[(index += 1)] ?? "";
    else throw new Error(`Unknown argument: ${arg}`);
  }
  const arches: BundleArch[] | null =
    arch === "all" ? ["x64", "arm64"] : arch === "x64" || arch === "arm64" ? [arch] : null;
  if (!arches) throw new Error(`--arch must be x64, arm64 or all (got "${arch}").`);
  return { arches, skipBuild, releaseVersion };
}

if (import.meta.main) {
  const { arches, skipBuild, releaseVersion } = parseArgs(process.argv.slice(2));
  ensureServerBuild(skipBuild);
  // A release bundle carries the release's own version, so its asset name is predictable.
  const version = releaseVersion ?? bundleVersion();
  log(`Version ${version}`);
  const built: Array<{ arch: BundleArch; file: string; sha256: string; size: number }> = [];
  for (const arch of arches) {
    const outFile = await buildBundle(arch, version);
    built.push({
      arch,
      file: path.basename(outFile),
      sha256: sha256File(outFile),
      size: fs.statSync(outFile).size,
    });
  }
  if (releaseVersion !== null) {
    const manifest = createBundleManifest(version, releaseVersion, built);
    const manifestPath = path.join(outDir, BUNDLE_MANIFEST_FILE);
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    log(
      `${path.relative(repoRoot, manifestPath)}: ${built.length} bundle(s) for v${releaseVersion}`,
    );
  }
}
