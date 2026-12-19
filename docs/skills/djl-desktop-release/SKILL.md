---
name: djl-desktop-release
description: Ship, validate, recover, or diagnose a DJL desktop release. Use when asked to ship it, cut a release, publish a version, bump the version, tag a release, or investigate a failed or partial DJL Windows/macOS release.
---

# DJL Desktop Release

Ship production desktop releases with `bun run ship`. It computes the next version, refuses to tag
anything unverified, writes the release notes into the tag, and pushes — the pushed tag is what
starts `.github/workflows/desktop-release.yml`.

Treat [the release runbook](../../release.md) as authoritative; this skill is the operating
procedure. Use the VPS only for explicit emergency recovery.

## Ship it

When the user says "ship it" (optionally "ship it patch", "major", or "rc"):

**1. Write the release notes first.** They become the published release body, so write for someone
deciding whether to update.

```bash
git log --no-merges --format='- %s' "$(git describe --tags --abbrev=0 --match 'v*')..HEAD"
```

Write to a scratch file, grouped as `### Added` / `### Fixed` / `### Changed`. Skip internal churn
(test refactors, CI plumbing) unless behaviour changed. Five useful lines beat twenty mechanical
ones. Never invent a change; if everything is internal, say "Maintenance and stability release."

Then write the same notes in Simplified Chinese to a second file, grouped as `### 新增` /
`### 修复` / `### 变更`, with features named as in `apps/web/src/i18n/locales/zh-Hans.json`. The
Chinese changelog on slcor.com shows them, and `ship` refuses to tag without them. Use `###`
headings only, with no `##` headings or `---` rules in either file.

**2. Show the computed version, then ship.**

```bash
bun run ship --dry-run --notes-file NOTES.md --notes-zh-file NOTES.zh.md   # prints, tags nothing
bun run ship --notes-file NOTES.md --notes-zh-file NOTES.zh.md             # next decimal (0.6 -> 0.7)
bun run ship patch --notes-file NOTES.md --notes-zh-file NOTES.zh.md       # hotfix (0.7 -> 0.7.1)
bun run ship major --notes-file NOTES.md --notes-zh-file NOTES.zh.md       # next whole number
bun run ship rc --notes-file NOTES.md --notes-zh-file NOTES.zh.md          # next release candidate
```

**3. Monitor, then hand off the approval.**

```bash
gh run list --repo Anthonysu798/DJL --workflow desktop-release.yml --limit 1
```

## How the version is chosen

`ship` never reads a version from the tree. It takes the highest version published in the canonical
`Anthonysu798/DJL` GitHub Releases feed, then bumps it. Versions count in decimals: 0.6, 0.7 … 0.9,
1.0, 1.1 … 1.9, 2.0.

| Argument | 0.6.0 becomes | 0.9.0 becomes | Notes |
| --- | --- | --- | --- |
| *(none)* or `minor` | `0.7.0` | `1.0.0` | default: the next decimal; .9 rolls over |
| `patch` | `0.6.1` | `0.9.1` | hotfix |
| `major` | `1.0.0` | `1.0.0` | next whole number |
| `rc` | `0.7.0-rc.1` | `1.0.0-rc.1` | a further `rc` gives `-rc.2` |

Tags and installers keep all three numbers (`v0.7.0`, `DJL-0.7.0-arm64.dmg`); the updater, macOS and
Windows require them. People see the short form: the release title is `DJL v0.7`, and the app and
slcor.com show `0.7`. A hotfix shows in full (`0.7.1`).

A release candidate resolves to its own line: `0.6.0-rc.2` with no argument becomes `0.6.0`, so a
finished candidate ships as the version it was testing. Because the highest *live* version is the
input, the sequence self-corrects even if a release was skipped or published elsewhere.

## What ship refuses

Fail-closed. Fix the cause; never work around a refusal.

- uncommitted changes in the working tree
- a branch other than `main`, or `main` out of sync with `origin/main`
- `main` not protected — run `bun run release:protect-main`
- no successful full **Desktop CI** run for the exact `HEAD` commit
- a version already tagged or released, or not newer than every canonical GitHub release

## Release contract

- Canonical repository: `Anthonysu798/DJL`
- Primary updater origin: Hong Kong OSS `djl-china-releases/stable`, with one GitHub fallback
- Source: a commit contained in protected `main` with full Desktop CI success
- macOS ARM64 on `macos-14`, macOS x64 on `macos-15-intel`, Windows x64 on `windows-2022`
- macOS: Developer ID signed, notarized, stapled, Gatekeeper verified
- Windows: Authenticode signed through Microsoft Artifact Signing; status `Valid`, signer
  `CN=Anthony Su`, and RFC 3161 timestamp required
- Installers carry Sigstore build provenance
- Inventory: exactly **15** assets — 8 desktop payloads, 2 Linux server bundles
  (`djl-server-linux-{arm64,x64}-X.Y.Z.tar.gz`, what "Install over SSH" downloads onto a host),
  4 updater manifests, `SHA256SUMS`
- Promotion: protected `production` environment

Publication uses the same-repository `GITHUB_TOKEN`. Never request a permanent cross-repository
release token.

## Pipeline order

1. preflight — annotated tag, protected-main membership, CI success, credentials, version, notes
2. private draft creation
3. Linux server bundles (x64 + arm64) uploaded to the draft; their hashes and URLs become
   `server-bundles.json`, which every native build embeds
4. three concurrent native builds, each attesting and uploading its own payloads
5. finalize — receipts validated against GitHub digests, `SHA256SUMS` then manifests uploaded last
6. exact 15-asset inventory verification
7. `production` approval
8. immutable Hong Kong OSS mirror and verification
9. publication as Latest, or as a prerelease excluded from Latest
10. stable OSS manifest promotion for stable releases only

Approval is the user's to give. Only approve on their behalf when they have explicitly authorized
it for that release.

## Hard rules

1. **Green or stop.** Never tag or promote while a required check is red, pending, or skipped.
2. **Never mutate a release out of band.** No `PATCH` on a draft, no hand-uploaded assets, no
   publishing from the UI. A body-only `PATCH` silently rewrites a draft's `tag_name` to
   `untagged-<hash>`, and every later upload fails with a misleading `release not found`.
3. **Notes live in the tag.** To change them, delete the tag and retag — never edit the draft.
4. **Tag with `--cleanup=verbatim`.** Git otherwise strips every `#` markdown heading from the body.
   `ship` does this; a manual `git tag` must too.
5. **Bundle checks belong in `scripts/verify-macos-app-bundle.sh`**, which both the release build and
   the CI package smokes run. A check added only to the release workflow is unproven until a real
   release has already paid for signing and notarization.
6. **Grep `file -b`, never `file`.** `file` prints the path, so `.../koffi/linux_arm64/...` satisfies
   a grep for `arm64` whatever the binary is.
7. **Report evidence, not expectation.** "CI is green" means you read the conclusion.

## Verification after publication

```bash
gh release view vX.Y.Z --repo Anthonysu798/DJL --json assets --jq '.assets|length'   # 15
gh attestation verify DJL-X.Y.Z-x64.exe --repo Anthonysu798/DJL
curl -fsSI -H 'Range: bytes=0-1023' \
  https://djl-china-releases.oss-accelerate.aliyuncs.com/releases/X.Y.Z/DJL-X.Y.Z-x64.exe
curl -sI https://slcor.com/download/windows                                          # 307 to the new version
```

Confirm both macOS builds report the Developer ID authority and Team ID `U76N9JSK4M`. Confirm the
Windows installer reports a `Valid` Authenticode signature from `CN=Anthony Su` with an RFC 3161
timestamp, three schema-version-1 receipts validated, four manifests uploaded last, and stable
releases set as Latest. For a stable release, confirm `stable/djl-mac.yml` and `stable/djl.yml`
declare the new version and resolve their payload URLs under `releases/X.Y.Z/`.

The landing site needs no change: its Download buttons resolve the newest release at request time
and follow automatically.

## Failure handling

A failure before GitHub publication leaves a private draft. Never publish a partial feed. A failure
while advancing stable OSS metadata leaves affected clients on the last complete stable manifest
and keeps the workflow red.

- Diagnose from the first failed job; keep the draft as evidence.
- Never hand-upload a missing manifest or asset.
- To retry: delete the draft **and** the tag, fix the cause, push the fix, wait for CI, retag.
- Never overwrite an existing tag or asset.

For a bad published release, return it to draft only with explicit user approval, then ship a
strictly newer fixed version. Never replace bytes under an existing version.

## Scope

Desktop product only: Electron shell and preload, renderer, bundled backend, contracts/shared
runtime, local remote gateway/protocol, `effect-acp`, and release helpers. OpenCode is not bundled;
users install it themselves. The Linux server bundles are the backend "Install over SSH" puts on a
user's host, not a Linux desktop app. Never add iOS, remote-relay deployment, marketing, Linux installers,
npm publication, or OpenCode CI to a desktop release.

The landing site deploys through its own `landing-deploy.yml` on pushes touching `apps/landing/**`
and is not part of a desktop release.

## Boundaries

Preparing a release does not authorize renaming or creating repositories, changing visibility,
configuring secrets, or archiving `DJL-Releases`. Do those only on explicit request.

Report the source commit, workflow run, version and tag, macOS signing/notarization status, Windows
Authenticode signer and timestamp status, 15-asset verification, provenance, updater state, and any
remaining limitation.
