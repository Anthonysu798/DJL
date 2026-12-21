import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { assert, describe, it } from "@effect/vitest";

import {
  createPublicDesktopReleaseReceipt,
  preparePublicDesktopReleaseAssets,
  preparePublicDesktopReleaseMetadata,
  PUBLIC_DESKTOP_RELEASE_REPOSITORY,
  publishedPublicDesktopReleaseAssetNames,
  type PublicDesktopReleaseReceipt,
  type PublicDesktopReleaseAsset,
  validatePublicDesktopReleaseRemoteAssets,
  validatePublicDesktopReleaseVersion,
} from "./lib/public-desktop-release.ts";
import { preparePublicDesktopReleaseDirectory } from "./prepare-public-desktop-release.ts";
import { verifyPublicDesktopReleaseAssets } from "./verify-public-desktop-release-assets.ts";

const payload = (name: string): PublicDesktopReleaseAsset => ({
  name,
  contents: Buffer.from(`contents:${name}`),
});

const VERSION = "1.2.3";
const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function manifest(version: string, payloads: readonly PublicDesktopReleaseAsset[]): Uint8Array {
  const files = payloads.flatMap((payload) => [
    `  - url: ${payload.name}`,
    `    sha512: ${createHash("sha512").update(payload.contents).digest("base64")}`,
    `    size: ${payload.contents.byteLength}`,
  ]);
  return Buffer.from(
    [`version: ${version}`, "files:", ...files, "releaseDate: '2026-07-22T12:00:00.000Z'", ""].join(
      "\n",
    ),
  );
}

function completeFixture(version = VERSION): PublicDesktopReleaseAsset[] {
  const armZip = payload(`DJL-${version}-arm64.zip`);
  const armDmg = payload(`DJL-${version}-arm64.dmg`);
  const x64Zip = payload(`DJL-${version}-x64.zip`);
  const x64Dmg = payload(`DJL-${version}-x64.dmg`);
  const windows = payload(`DJL-${version}-x64.exe`);
  return [
    armDmg,
    payload(`${armDmg.name}.blockmap`),
    armZip,
    x64Dmg,
    payload(`${x64Dmg.name}.blockmap`),
    x64Zip,
    windows,
    payload(`${windows.name}.blockmap`),
    { name: "latest-mac-arm64.yml", contents: manifest(version, [armZip, armDmg]) },
    { name: "latest-mac-x64.yml", contents: manifest(version, [x64Zip, x64Dmg]) },
    { name: "latest.yml", contents: manifest(version, [windows]) },
    payload(`djl-server-linux-arm64-${version}.tar.gz`),
    payload(`djl-server-linux-x64-${version}.tar.gz`),
  ];
}

function receiptFixture(version = VERSION): {
  receipts: PublicDesktopReleaseReceipt[];
  manifests: PublicDesktopReleaseAsset[];
} {
  const assets = completeFixture(version);
  const byName = new Map(assets.map((asset) => [asset.name, asset]));
  const select = (...names: string[]): PublicDesktopReleaseAsset[] =>
    names.map((name) => {
      const asset = byName.get(name);
      if (!asset) throw new Error(`Missing fixture asset ${name}.`);
      return asset;
    });
  return {
    receipts: [
      createPublicDesktopReleaseReceipt(
        version,
        "mac",
        "arm64",
        select(
          `DJL-${version}-arm64.dmg`,
          `DJL-${version}-arm64.dmg.blockmap`,
          `DJL-${version}-arm64.zip`,
        ),
      ),
      createPublicDesktopReleaseReceipt(
        version,
        "mac",
        "x64",
        select(
          `DJL-${version}-x64.dmg`,
          `DJL-${version}-x64.dmg.blockmap`,
          `DJL-${version}-x64.zip`,
        ),
      ),
      createPublicDesktopReleaseReceipt(
        version,
        "win",
        "x64",
        select(`DJL-${version}-x64.exe`, `DJL-${version}-x64.exe.blockmap`),
      ),
      createPublicDesktopReleaseReceipt(
        version,
        "linux",
        "arm64",
        select(`djl-server-linux-arm64-${version}.tar.gz`),
      ),
      createPublicDesktopReleaseReceipt(
        version,
        "linux",
        "x64",
        select(`djl-server-linux-x64-${version}.tar.gz`),
      ),
    ],
    manifests: select("latest-mac-arm64.yml", "latest-mac-x64.yml", "latest.yml"),
  };
}

describe("public desktop release preparation", () => {
  it("validates stable and prerelease semantic versions", () => {
    assert.deepStrictEqual(validatePublicDesktopReleaseVersion("1.2.3"), {
      version: "1.2.3",
      tag: "v1.2.3",
      isPrerelease: false,
    });
    assert.equal(validatePublicDesktopReleaseVersion("1.2.3-rc.1").isPrerelease, true);
    for (const invalid of ["v1.2.3", "1.2", "01.2.3", "1.2.3-01", "1.2.3+build"]) {
      assert.throws(() => validatePublicDesktopReleaseVersion(invalid), /Invalid release version/);
    }
  });

  it("prepares the complete payload, manifest aliases, and checksums", () => {
    const prepared = preparePublicDesktopReleaseAssets(VERSION, completeFixture());
    assert.deepStrictEqual(
      prepared.map((asset) => asset.name),
      publishedPublicDesktopReleaseAssetNames(VERSION),
    );
    const latestMac = Buffer.from(
      prepared.find((asset) => asset.name === "latest-mac.yml")?.contents ?? [],
    ).toString("utf8");
    assert.match(latestMac, /DJL-1\.2\.3-arm64\.zip/);
    assert.match(latestMac, /DJL-1\.2\.3-x64\.zip/);
    assert.deepStrictEqual(
      prepared.find((asset) => asset.name === "latest-mac.yml")?.contents,
      prepared.find((asset) => asset.name === "djl-mac.yml")?.contents,
    );
    assert.deepStrictEqual(
      prepared.find((asset) => asset.name === "latest.yml")?.contents,
      prepared.find((asset) => asset.name === "djl.yml")?.contents,
    );
    const sums = Buffer.from(
      prepared.find((asset) => asset.name === "SHA256SUMS")?.contents ?? [],
    ).toString("utf8");
    assert.equal(sums.trim().split("\n").length, prepared.length - 1);
    assert.match(sums, /  latest-mac\.yml/);
  });

  it("finalizes metadata from small receipts without transferring installer bytes", () => {
    const { receipts, manifests } = receiptFixture();
    const metadata = preparePublicDesktopReleaseMetadata(VERSION, receipts, manifests);
    const uploadedNames = [
      ...receipts.flatMap((receipt) => receipt.assets.map((asset) => asset.name)),
      ...metadata.map((asset) => asset.name),
    ].toSorted();

    assert.equal(PUBLIC_DESKTOP_RELEASE_REPOSITORY, "Anthonysu798/DJL");
    assert.deepStrictEqual(uploadedNames, publishedPublicDesktopReleaseAssetNames(VERSION));
    assert.deepStrictEqual(
      metadata.find((asset) => asset.name === "latest-mac.yml")?.contents,
      metadata.find((asset) => asset.name === "djl-mac.yml")?.contents,
    );
    assert.deepStrictEqual(
      metadata.find((asset) => asset.name === "latest.yml")?.contents,
      metadata.find((asset) => asset.name === "djl.yml")?.contents,
    );
    const sums = Buffer.from(
      metadata.find((asset) => asset.name === "SHA256SUMS")?.contents ?? [],
    ).toString("utf8");
    assert.equal(sums.trim().split("\n").length, 14);
    assert.match(sums, /^[a-f0-9]{64}  DJL-1\.2\.3-arm64\.dmg$/m);
  });

  it("rejects malformed, duplicate, and incomplete receipts", () => {
    const { receipts, manifests } = receiptFixture();
    const malformed = structuredClone(receipts);
    const firstAsset = malformed[0]?.assets[0];
    if (!firstAsset) throw new Error("Fixture receipt is incomplete.");
    (firstAsset as { sha256: string }).sha256 = firstAsset.sha256.toUpperCase();
    assert.throws(
      () => preparePublicDesktopReleaseMetadata(VERSION, malformed, manifests),
      /lowercase SHA-256/,
    );
    assert.throws(
      () =>
        preparePublicDesktopReleaseMetadata(
          VERSION,
          [receipts[0]!, receipts[0]!, receipts[2]!],
          manifests,
        ),
      /Duplicate release receipt/,
    );
    assert.throws(
      () => preparePublicDesktopReleaseMetadata(VERSION, receipts.slice(1), manifests),
      /missing receipt: mac\/arm64/,
    );
  });

  it("rejects receipt and updater-manifest digest or size mismatches", () => {
    const { receipts, manifests } = receiptFixture();
    const mismatched = structuredClone(receipts);
    const zip = mismatched[0]?.assets.find((asset) => asset.name.endsWith("-arm64.zip"));
    if (!zip) throw new Error("Fixture receipt is missing its ARM64 ZIP.");
    (zip as { size: number }).size += 1;
    assert.throws(
      () => preparePublicDesktopReleaseMetadata(VERSION, mismatched, manifests),
      /metadata does not match DJL-1\.2\.3-arm64\.zip/,
    );
  });

  it("validates GitHub-reported names, sizes, and digests for exactly 15 assets", () => {
    const { receipts, manifests } = receiptFixture();
    const metadata = preparePublicDesktopReleaseMetadata(VERSION, receipts, manifests);
    const remoteAssets = [
      ...receipts.flatMap((receipt) =>
        receipt.assets.map((asset) => ({
          name: asset.name,
          size: asset.size,
          digest: `sha256:${asset.sha256}`,
        })),
      ),
      ...metadata.map((asset) => ({
        name: asset.name,
        size: asset.contents.byteLength,
        digest: `sha256:${createHash("sha256").update(asset.contents).digest("hex")}`,
      })),
    ];

    assert.doesNotThrow(() =>
      validatePublicDesktopReleaseRemoteAssets(VERSION, receipts, metadata, remoteAssets),
    );
    const wrongSize = structuredClone(remoteAssets);
    wrongSize[0]!.size += 1;
    assert.throws(
      () => validatePublicDesktopReleaseRemoteAssets(VERSION, receipts, metadata, wrongSize),
      /size mismatch/,
    );
    assert.throws(
      () =>
        validatePublicDesktopReleaseRemoteAssets(
          VERSION,
          receipts,
          metadata,
          remoteAssets.slice(1),
        ),
      /missing: DJL-1\.2\.3-arm64\.dmg/,
    );
  });

  it("verifies the inventory from receipt and metadata directories like the release job", () => {
    const { receipts, manifests } = receiptFixture();
    const metadata = preparePublicDesktopReleaseMetadata(VERSION, receipts, manifests);
    const root = mkdtempSync(join(tmpdir(), "djl-release-inventory-"));
    try {
      const receiptDirectory = join(root, "release-receipts");
      const metadataDirectory = join(root, "release-metadata");
      mkdirSync(receiptDirectory);
      mkdirSync(metadataDirectory);
      for (const receipt of receipts) {
        writeFileSync(
          join(receiptDirectory, `receipt-${receipt.platform}-${receipt.arch}.json`),
          JSON.stringify(receipt),
        );
      }
      for (const asset of metadata) {
        writeFileSync(join(metadataDirectory, asset.name), asset.contents);
      }
      const githubAssetsPath = join(root, "github-assets.json");
      writeFileSync(
        githubAssetsPath,
        JSON.stringify([
          ...receipts.flatMap((receipt) =>
            receipt.assets.map((asset) => ({
              name: asset.name,
              size: asset.size,
              digest: `sha256:${asset.sha256}`,
            })),
          ),
          ...metadata.map((asset) => ({
            name: asset.name,
            size: asset.contents.byteLength,
            digest: `sha256:${createHash("sha256").update(asset.contents).digest("hex")}`,
          })),
        ]),
      );

      assert.doesNotThrow(() =>
        verifyPublicDesktopReleaseAssets(
          VERSION,
          receiptDirectory,
          metadataDirectory,
          githubAssetsPath,
        ),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects missing and duplicate assets", () => {
    const complete = completeFixture();
    assert.throws(
      () => preparePublicDesktopReleaseAssets(VERSION, complete.slice(1)),
      /missing: DJL-1\.2\.3-arm64\.dmg/,
    );
    assert.throws(
      () => preparePublicDesktopReleaseAssets(VERSION, [...complete, complete[0]!]),
      /Duplicate release assets/,
    );
  });

  it("rejects mismatched versions, references, and payload metadata", () => {
    const wrongVersion = completeFixture();
    wrongVersion[8] = {
      name: "latest-mac-arm64.yml",
      contents: manifest(
        "1.2.4",
        wrongVersion.slice(0, 3).filter((asset) => !asset.name.endsWith("blockmap")),
      ),
    };
    assert.throws(
      () => preparePublicDesktopReleaseAssets(VERSION, wrongVersion),
      /has version 1\.2\.4; expected 1\.2\.3/,
    );

    const wrongReference = completeFixture();
    wrongReference[10] = {
      name: "latest.yml",
      contents: Buffer.from(
        Buffer.from(wrongReference[10]!.contents)
          .toString("utf8")
          .replace("DJL-1.2.3-x64.exe", "DJL-1.2.3-arm64.exe"),
      ),
    };
    assert.throws(
      () => preparePublicDesktopReleaseAssets(VERSION, wrongReference),
      /missing: DJL-1\.2\.3-x64\.exe; unexpected: DJL-1\.2\.3-arm64\.exe/,
    );

    const wrongMetadata = completeFixture();
    wrongMetadata[6] = { ...wrongMetadata[6]!, contents: Buffer.from("changed") };
    assert.throws(
      () => preparePublicDesktopReleaseAssets(VERSION, wrongMetadata),
      /metadata does not match DJL-1\.2\.3-x64\.exe/,
    );
  });

  it("prepares a release directory in place only after complete validation", () => {
    const directory = mkdtempSync(join(tmpdir(), "djl-public-release-"));
    try {
      for (const asset of completeFixture()) {
        writeFileSync(resolve(directory, asset.name), asset.contents);
      }
      const prepared = preparePublicDesktopReleaseDirectory(VERSION, directory);
      assert.deepStrictEqual(prepared, publishedPublicDesktopReleaseAssetNames(VERSION));
      assert.deepStrictEqual(readdirSync(directory).toSorted(), prepared);
      assert.equal(readFileSync(resolve(directory, "latest-mac.yml")).byteLength > 0, true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("keeps the release skill truthful about the shipping workflow", () => {
    // The skill is what an agent reads before shipping. It drifted once to a 15-asset inventory and
    // a `gh workflow run desktop-release.yml` dispatch that cannot work, because the release
    // triggers only on a tag push. Pin the claims that would misdirect a release.
    const skill = readFileSync(
      resolve(REPOSITORY_ROOT, "docs/skills/djl-desktop-release/SKILL.md"),
      "utf8",
    );
    const setup = readFileSync(
      resolve(REPOSITORY_ROOT, "docs/skills/djl-desktop-release/references/platform-setup.md"),
      "utf8",
    );
    const assetCount = publishedPublicDesktopReleaseAssetNames(VERSION).length;

    assert.match(skill, new RegExp(`exactly \\*\\*${assetCount}\\*\\* assets`));
    assert.match(skill, new RegExp(`${assetCount}-asset inventory verification`));
    assert.match(skill, /bun run ship/);
    assert.match(setup, /`desktop-ci`/);
    assert.match(setup, /`v\*` \(tag\)/);
    // A dispatch command for the release workflow is always wrong: it has no workflow_dispatch.
    assert.equal(skill.includes("gh workflow run desktop-release.yml"), false);
  });

  it("keeps signed Windows policy consistent across release and download guidance", () => {
    const policyFiles = [
      "README.md",
      "SECURITY.md",
      ".docs/ci.md",
      "docs/open-source-launch.md",
      "docs/release.md",
      "docs/skills/djl-desktop-release/SKILL.md",
      "docs/skills/djl-desktop-release/references/platform-setup.md",
      // The website's copy in both languages, including its download guidance.
      "apps/landing/app/content.ts",
    ].map((path) => ({
      path,
      contents: readFileSync(resolve(REPOSITORY_ROOT, path), "utf8"),
    }));

    for (const { path, contents } of policyFiles) {
      assert.equal(
        /windows[^\n.]{0,100}(?:intentionally |currently )?unsigned|unsigned[^\n.]{0,100}windows|NotSigned/i.test(
          contents,
        ),
        false,
        `${path} must not describe current Windows artifacts as unsigned`,
      );
    }

    const combined = policyFiles.map(({ contents }) => contents).join("\n");
    assert.match(combined, /Microsoft Artifact Signing/);
    assert.match(combined, /CN=Anthony Su/);
    assert.match(combined, /RFC 3161/);
    assert.match(combined, /AZURE_CLIENT_ID/);
    assert.match(combined, /windows-signing/);
    assert.match(combined, /no Azure client secret/i);
    assert.equal(combined.includes("secrets.AZURE_CLIENT_SECRET"), false);
  });

  it("preserves markdown headings in the release notes it writes into the tag", () => {
    const shipScript = readFileSync(resolve(REPOSITORY_ROOT, "scripts/ship-release.ts"), "utf8");

    // git treats '#' lines in a tag message as comments and drops them. Release notes are markdown,
    // so without --cleanup=verbatim every '### Added' heading disappears from the published body.
    assert.match(shipScript, /"tag",\s*"-a",\s*"--cleanup=verbatim"/);
  });

  it("keeps desktop CI and fail-closed production publication scoped and pinned", () => {
    const ciWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/desktop-ci.yml"),
      "utf8",
    );
    const releaseWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/desktop-release.yml"),
      "utf8",
    );
    const shipScript = readFileSync(resolve(REPOSITORY_ROOT, "scripts/ship-release.ts"), "utf8");
    const setupAction = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/actions/setup-desktop/action.yml"),
      "utf8",
    );
    const setupOssAction = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/actions/setup-ossutil/action.yml"),
      "utf8",
    );
    const landingWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/landing-deploy.yml"),
      "utf8",
    );
    const workflows = readdirSync(resolve(REPOSITORY_ROOT, ".github/workflows")).toSorted();
    assert.deepStrictEqual(workflows, [
      "agent-cli-compat.yml",
      "cloud-ci.yml",
      "cloud-deploy-prod.yml",
      "cloud-deploy-staging.yml",
      "desktop-ci.yml",
      "desktop-release.yml",
      "desktop-signed-update-e2e.yml",
      "dictation-runtime.yml",
      "landing-deploy.yml",
      ...(workflows.includes("mobile-ci.yml") ? ["mobile-ci.yml"] : []),
    ]);

    // The weekly newest-CLI check only reads: no secrets, no write access, no fork-PR target.
    const agentCliWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/agent-cli-compat.yml"),
      "utf8",
    );
    assert.match(agentCliWorkflow, /permissions:\n  contents: read\n/);
    assert.equal(agentCliWorkflow.includes("secrets."), false);
    assert.equal(agentCliWorkflow.includes("pull_request_target"), false);
    assert.match(agentCliWorkflow, /scripts\/check-agent-cli-compat\.ts/);

    // The DJL Cloud backend deploys from its own `cloud-v*` tags. A desktop `v*` release tag must
    // never trigger a backend production deploy.
    const cloudProductionWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/cloud-deploy-prod.yml"),
      "utf8",
    );
    assert.match(cloudProductionWorkflow, /tags: \["cloud-v\*"\]/);
    assert.notMatch(cloudProductionWorkflow, /tags:[^\n]*"v\*/);
    // Production deploys the commit its verify job checked, not a tag re-resolved after approval.
    assert.match(cloudProductionWorkflow, /ref: \$\{\{ needs\.verify\.outputs\.sha \}\}/);

    // Staging deploys only a Cloud CI run that was a push to this repository, for a commit on main.
    const cloudStagingWorkflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/cloud-deploy-staging.yml"),
      "utf8",
    );
    assert.match(cloudStagingWorkflow, /github\.event\.workflow_run\.event == 'push'/);
    assert.match(
      cloudStagingWorkflow,
      /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/,
    );
    assert.match(cloudStagingWorkflow, /git merge-base --is-ancestor HEAD origin\/main/);
    assert.match(cloudStagingWorkflow, /environment: staging/);

    // Every workflow runs third-party actions from a commit, never from a movable tag.
    for (const workflow of workflows) {
      const contents = readFileSync(
        resolve(REPOSITORY_ROOT, ".github/workflows", workflow),
        "utf8",
      );
      for (const [, action] of contents.matchAll(/^\s*(?:- )?uses: (\S+)/gm)) {
        assert.match(action!, /^\.\/|@[0-9a-f]{40}$/, `${workflow} must pin ${action}`);
      }
    }

    // The landing mirror deploys the marketing site only. It must never grow into a second desktop
    // pipeline, never run for fork pull requests, and never hold write access to this repository.
    assert.match(landingWorkflow, /paths:\n      - "apps\/landing\/\*\*"/);
    assert.match(landingWorkflow, /permissions:\n  contents: read/);
    assert.match(landingWorkflow, /persist-credentials: false/);
    assert.equal(landingWorkflow.includes("pull_request"), false);
    assert.equal(landingWorkflow.includes("build:desktop"), false);
    assert.equal(landingWorkflow.includes("dist:desktop:artifact"), false);

    assert.match(ciWorkflow, /pull_request:/);
    assert.match(ciWorkflow, /push:\n    branches:\n      - main/);
    assert.match(ciWorkflow, /workflow_dispatch:/);
    assert.match(ciWorkflow, /github\.ref == 'refs\/heads\/main'/);
    assert.match(ciWorkflow, /quality:\n    name: Quality/);
    assert.match(ciWorkflow, /desktop-tests:\n    name: Desktop unit and contract tests/);
    assert.match(ciWorkflow, /renderer-tests:\n    name: Chromium renderer tests/);
    assert.match(
      ciWorkflow,
      /release-audit:\n    name: Release, security, and public-source audits/,
    );
    assert.match(ciWorkflow, /runtime-smoke:\n    name: Desktop runtime smoke/);
    assert.match(
      ciWorkflow,
      /desktop-ci:\n    name: desktop-ci\n    if: always\(\)\n    needs:[\s\S]*- runtime-smoke/,
    );
    assert.match(ciWorkflow, /package-smoke:[\s\S]*needs: desktop-ci/);
    // PRs may skip the native MultiPost lanes, but main must always run them.
    assert.match(ciWorkflow, /else\n            multipost=true\n/);
    assert.match(
      ciWorkflow,
      /MULTIPOST_WANTED" == "false" && "\$MULTIPOST_NATIVE_RESULT" == "skipped"/,
    );
    for (const shard of ["1/3", "2/3", "3/3"]) {
      assert.match(ciWorkflow, new RegExp(`ci:desktop:test:server --shard=${shard}`));
    }
    assert.match(ciWorkflow, /ci:desktop:test:rest/);
    for (const secret of ["AZURE_CLIENT_ID", "AZURE_TENANT_ID", "AZURE_SUBSCRIPTION_ID"]) {
      assert.match(ciWorkflow, new RegExp(`secrets\\.${secret}`));
      assert.match(releaseWorkflow, new RegExp(`secrets\\.${secret}`));
    }
    for (const secret of ["OSS_ACCESS_KEY_ID", "OSS_ACCESS_KEY_SECRET"]) {
      assert.match(releaseWorkflow, new RegExp(`secrets\\.${secret}`));
    }
    assert.equal(ciWorkflow.includes("AZURE_CLIENT_SECRET"), false);
    assert.equal(releaseWorkflow.includes("AZURE_CLIENT_SECRET"), false);
    assert.equal(ciWorkflow.includes("pull_request_target"), false);
    assert.match(ciWorkflow, /cancel-in-progress: true/);
    // Lifecycle patches must not mutate Bun's shared cache through hard links or race one another
    // while patching shared TypeScript from multiple workspaces.
    assert.match(
      setupAction,
      /bun install --frozen-lockfile --backend=copyfile --concurrent-scripts=1/,
    );
    assert.match(
      setupAction,
      /key: bun-v2-\$\{\{ runner\.os \}\}-\$\{\{ runner\.arch \}\}-\$\{\{ hashFiles\('bun\.lock', 'package\.json'\) \}\}/,
    );
    for (const runner of ["macos-15", "macos-15-intel", "windows-2022"]) {
      assert.match(ciWorkflow, new RegExp(`runner: ${runner}`));
      assert.match(releaseWorkflow, new RegExp(`runner: ${runner}`));
    }
    for (const command of [
      "ci:desktop:format",
      "ci:desktop:lint",
      "ci:desktop:typecheck",
      "ci:desktop:test",
      "ci:desktop:release-tests",
      "ci:desktop:browser",
      "ci:desktop:node-pty",
      "build:desktop",
      "ci:desktop:preload",
      "test:desktop-smoke",
    ]) {
      assert.match(ciWorkflow, new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }

    assert.match(releaseWorkflow, /RELEASE_REPOSITORY: Anthonysu798\/DJL/);
    assert.match(releaseWorkflow, /newer than every canonical GitHub release/);
    for (const normalReleasePath of [releaseWorkflow, shipScript]) {
      assert.equal(normalReleasePath.includes("downloads.slcor.com"), false);
      assert.equal(normalReleasePath.includes("DJL-Releases"), false);
    }
    assert.match(releaseWorkflow, /push:\n    tags:\n      - "v\*\.\*\.\*"/);
    assert.equal(releaseWorkflow.includes("workflow_dispatch:"), false);
    assert.match(releaseWorkflow, /Release tag \$RELEASE_TAG must be annotated/);
    assert.match(releaseWorkflow, /refs\/tags\/\$RELEASE_TAG\^\{\}/);
    assert.match(releaseWorkflow, /Tagged commit \$RELEASE_COMMIT is not contained in main/);
    assert.match(releaseWorkflow, /generate_release_notes: true/);
    assert.match(releaseWorkflow, /cancel-in-progress: false/);
    assert.equal(releaseWorkflow.includes("pull_request_target"), false);
    assert.equal(releaseWorkflow.includes(["DJL", "RELEASES", "TOKEN"].join("_")), false);
    assert.match(releaseWorkflow, /permissions:\n  contents: read/);
    assert.match(releaseWorkflow, /persist-credentials: false/);
    assert.match(releaseWorkflow, /environment: production/);
    // Only the Windows build leg enters the signing environment; the Mac legs must not.
    assert.match(
      releaseWorkflow,
      /environment: \$\{\{ matrix\.platform == 'win' && 'windows-signing' \|\| '' \}\}/,
    );
    assert.match(releaseWorkflow, /retention-days: 1/);
    assert.match(releaseWorkflow, /gh release upload "\$RELEASE_TAG" "\$\{payloads\[@\]\}"/);
    assert.match(releaseWorkflow, /Get-AuthenticodeSignature/);
    assert.match(releaseWorkflow, /Status -ne "Valid"/);
    assert.match(releaseWorkflow, /TimeStamperCertificate/);
    assert.match(ciWorkflow, /Status -ne "Valid"/);
    assert.match(ciWorkflow, /TimeStamperCertificate/);
    assert.match(ciWorkflow, /Azure login for Artifact Signing/);
    assert.match(releaseWorkflow, /Azure login for Artifact Signing/);
    assert.match(ciWorkflow, /djl-windows-release-prod/);
    assert.match(releaseWorkflow, /djl-windows-release-prod/);

    // The publisher an installed Windows app requires of its next update is configured once and
    // asserted by the shared package build, so CI package smoke proves it on every push to main.
    const buildScript = readFileSync(
      resolve(REPOSITORY_ROOT, "scripts/build-desktop-artifact.ts"),
      "utf8",
    );
    const publisherNames = [ciWorkflow, releaseWorkflow].map((workflow) =>
      [...workflow.matchAll(/^ +AZURE_TRUSTED_SIGNING_PUBLISHER_NAME: (.+)$/gm)].map(
        (match) => match[1],
      ),
    );
    assert.deepStrictEqual(publisherNames[0], publisherNames[1]);
    assert.equal(publisherNames[1]?.length, 1);
    assert.match(buildScript, /assertPackagedWindowsUpdatePublisher\(/);
    assert.match(buildScript, /verifyWindowsUpdateCodeSignature\(\[publisherName\], installer\)/);
    assert.match(
      ciWorkflow,
      /if \[\[ "\$\{\{ matrix\.platform \}\}" == "win" \]\]; then\n[^\n]*\n +args\+=\(--signed\)/,
    );
    assert.match(releaseWorkflow, /http:\/\/timestamp\.acs\.microsoft\.com/);
    assert.match(
      releaseWorkflow,
      /DJL_DESKTOP_UPDATE_BASE_URL: https:\/\/djl-china-releases\.oss-accelerate\.aliyuncs\.com\/stable/,
    );
    assert.match(
      ciWorkflow,
      /DJL_DESKTOP_UPDATE_BASE_URL: https:\/\/djl-china-releases\.oss-accelerate\.aliyuncs\.com\/stable/,
    );
    assert.match(ciWorkflow, /uses: \.\/\.github\/actions\/setup-ossutil/);
    assert.match(ciWorkflow, /ossutil cp README\.md/);
    assert.match(setupOssAction, /ossutil-2\.4\.0-linux-amd64\.zip/);
    assert.match(
      setupOssAction,
      /85edf66b2fb7238f5c7e25cab820cf29312319fe4935b7c86a6b8485eb434f3c/,
    );
    assert.match(releaseWorkflow, /xcrun stapler validate "\$dmg"/);
    assert.match(releaseWorkflow, /TeamIdentifier=U76N9JSK4M/);
    // The bundle contract now lives in one script that both the release build and the CI package
    // smoke run, so a check can never exist in the release path alone and go unproven until a real
    // release pays for signing and notarization to discover it.
    const bundleVerifier = readFileSync(
      resolve(REPOSITORY_ROOT, "scripts/verify-macos-app-bundle.sh"),
      "utf8",
    );
    assert.match(releaseWorkflow, /scripts\/verify-macos-app-bundle\.sh "\$app"/);
    assert.match(ciWorkflow, /scripts\/verify-macos-app-bundle\.sh "\$mount_point\/DJL\.app"/);
    assert.match(bundleVerifier, /onnxruntime-node\/package\.json/);
    assert.match(bundleVerifier, /app-update\.yml/);
    assert.match(bundleVerifier, /Contents\/Frameworks\/djl-window-material\.node/);
    // file -b, never file: the path must not be able to satisfy an architecture match.
    assert.match(bundleVerifier, /file -b/);
    assert.equal(/\bfile "\$/.test(bundleVerifier), false);
    assert.match(releaseWorkflow, /This exact commit has no successful full Desktop CI run/);
    assert.match(releaseWorkflow, /The canonical main branch must be protected/);
    assert.match(releaseWorkflow, /Verify exact 15-asset draft inventory/);
    assert.equal(releaseWorkflow.includes("gh release delete"), false);
    assert.equal(releaseWorkflow.includes("if: failure()"), false);

    assert.ok(
      releaseWorkflow.indexOf("Create draft before native builds") <
        releaseWorkflow.indexOf("Build native release"),
    );
    assert.ok(
      releaseWorkflow.indexOf("Upload large payloads directly to private draft") <
        releaseWorkflow.indexOf("Transfer one-day receipts and manifests"),
    );
    assert.ok(
      releaseWorkflow.indexOf("Upload checksum before updater manifests") <
        releaseWorkflow.indexOf("Upload updater manifests last"),
    );
    assert.ok(
      releaseWorkflow.indexOf("Verify exact 15-asset draft inventory") <
        releaseWorkflow.indexOf("environment: production"),
    );
    assert.ok(
      releaseWorkflow.indexOf("Mirror immutable release to Hong Kong OSS") <
        releaseWorkflow.indexOf("Publish verified release"),
    );
    assert.ok(
      releaseWorkflow.indexOf("Publish verified release") <
        releaseWorkflow.indexOf("Advance stable Hong Kong OSS updater feed"),
    );
    assert.match(
      releaseWorkflow,
      /Advance stable Hong Kong OSS updater feed[\s\S]*IS_PRERELEASE[\s\S]*\[\[ "\$IS_PRERELEASE" == "false" \]\]/,
    );

    for (const workflow of [ciWorkflow, releaseWorkflow, setupAction]) {
      const actionReferences = [...workflow.matchAll(/uses:\s+[^@\s]+@([^\s]+)/g)].map(
        (match) => match[1],
      );
      assert.ok(actionReferences.length > 0);
      for (const reference of actionReferences) assert.match(reference!, /^[a-f0-9]{40}$/);
      for (const forbidden of [
        "platform: linux",
        "AppImage",
        "apps/ios",
        "remote-relay",
        "apps/landing",
        "apps/marketing",
        "bun publish",
      ]) {
        assert.equal(workflow.includes(forbidden), false);
      }
    }
    for (const forbidden of ["platform: linux", "AppImage", "apps/ios", "bun publish"]) {
      assert.equal(setupOssAction.includes(forbidden), false);
    }
  });

  it("keeps the signed updater E2E build protected and non-publishing", () => {
    const workflow = readFileSync(
      resolve(REPOSITORY_ROOT, ".github/workflows/desktop-signed-update-e2e.yml"),
      "utf8",
    );

    assert.match(workflow, /workflow_dispatch:/);
    assert.equal(workflow.includes("pull_request:"), false);
    assert.equal(workflow.includes("push:"), false);
    assert.match(workflow, /permissions:\n  contents: read/);
    assert.match(workflow, /environment: production/);
    assert.match(
      workflow,
      /if: github\.repository == 'Anthonysu798\/DJL' && github\.ref == 'refs\/heads\/main'/,
    );
    assert.match(workflow, /baseline_version:[\s\S]*required: true/);
    assert.match(workflow, /target_version:[\s\S]*required: true/);
    assert.match(workflow, /RELEASE_REPOSITORY: Anthonysu798\/DJL/);
    assert.match(workflow, /DJL_DESKTOP_UPDATE_REPOSITORY: Anthonysu798\/DJL/);
    assert.match(
      workflow,
      /DJL_DESKTOP_UPDATE_BASE_URL: https:\/\/djl-china-releases\.oss-accelerate\.aliyuncs\.com\/stable/,
    );
    assert.match(
      workflow,
      /curl -fsSLo target-release\/oss-djl-mac\.yml[\s\S]*djl-china-releases\.oss-accelerate\.aliyuncs\.com\/stable\/djl-mac\.yml/,
    );
    assert.match(workflow, /repos\/\$RELEASE_REPOSITORY\/releases\/latest/);
    assert.match(workflow, /compareReleaseVersions/);
    assert.match(workflow, /--target dmg --arch arm64/);
    assert.match(workflow, /--build-version "\$BASELINE_VERSION"/);
    assert.match(workflow, /--signed/);
    assert.match(workflow, /Developer ID Application:.*U76N9JSK4M/);
    assert.match(workflow, /TeamIdentifier=U76N9JSK4M/);
    assert.match(workflow, /xcrun stapler validate "\$dmg"/);
    assert.match(
      workflow,
      /spctl --assess --type open --context context:primary-signature -v "\$dmg"/,
    );
    assert.match(workflow, /scripts\/verify-macos-app-bundle\.sh "\$app"/);
    assert.match(workflow, /actions\/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a/);
    assert.match(workflow, /retention-days: 1/);

    const actionReferences = [...workflow.matchAll(/uses:\s+[^@\s]+@([^\s]+)/g)].map(
      (match) => match[1],
    );
    assert.ok(actionReferences.length > 0);
    for (const reference of actionReferences) assert.match(reference!, /^[a-f0-9]{40}$/);

    for (const secret of [
      "CSC_LINK",
      "CSC_KEY_PASSWORD",
      "APPLE_API_KEY",
      "APPLE_API_KEY_ID",
      "APPLE_API_ISSUER",
    ]) {
      assert.match(workflow, new RegExp(`secrets\\.${secret}`));
    }
    for (const forbidden of [
      "contents: write",
      "gh release create",
      "gh release upload",
      "git tag",
      "downloads.slcor.com",
      "publish-desktop-release",
    ]) {
      assert.equal(workflow.includes(forbidden), false);
    }
  });
});
