# DJL desktop CI/CD and release runbook

This document is the source of truth for testing and releasing the DJL desktop product from
`Anthonysu798/DJL`. Source, tags, installers, updater manifests, checksums, and releases live in
that one repository.

The workflows do not test or release iOS, the remote relay, landing site, marketing site, Linux
installers or npm packages. OpenCode is installed separately by users; its runtime is not embedded
in DJL.

## Release discipline

Rules learned from real failures. Each one cost a release attempt.

- **Green or stop.** A release is tagged only from a commit whose full Desktop CI run — every lane
  plus all three native package smokes — concluded `success`. `bun run ship` enforces this; do not
  bypass a refusal.
- **The tag is the only input.** Release notes come from the annotated tag message. Never `PATCH` a
  draft release to adjust them: GitHub rewrites an edited draft's `tag_name` to `untagged-<hash>`,
  which breaks every subsequent `gh release upload`/`download`/`edit` with a misleading
  `release not found`.
- **Never hand-finish a release.** No manual asset uploads, no publishing from the UI. If a run
  fails, delete the draft and the tag, fix the cause, retag.
- **Tag with `--cleanup=verbatim`.** Git otherwise strips every `#` markdown heading from the body.
- **Release-only checks are unproven checks.** Verification that exists solely in
  `desktop-release.yml` first executes during an actual release, after signing and notarization have
  already been paid for. The macOS bundle contract therefore lives in
  `scripts/verify-macos-app-bundle.sh`, which both the release build and the CI package smoke run —
  add new bundle checks there, not inline in a workflow. That sweep shipped broken for exactly this
  reason: it passed on ARM64 only because `file` prints the path, so `.../koffi/linux_arm64/...`
  satisfied a grep for `arm64`, and it could never have passed on Intel, where those paths read
  `x64` and `file` reports `x86-64`.
- **Bundled `.node` files are not all macOS.** koffi, onnxruntime-node and node-pty ship prebuilt
  slices for FreeBSD, Linux, OpenBSD, LoongArch, RISC-V and Windows. Any check over them must select
  Mach-O slices for the target architecture rather than requiring every file to match.

## Release invariants

- Production releases start only when an annotated `vX.Y.Z` or `vX.Y.Z-prerelease` tag is pushed.
- The tagged commit must already be contained in protected `main` and have a successful full
  Desktop CI run.
- Both macOS builds are Developer ID signed, notarized, stapled, and verified.
- Every installer carries Sigstore-signed build provenance, verifiable with
  `gh attestation verify <installer> --repo Anthonysu798/DJL`.
- Windows x64 is Authenticode signed through Microsoft Artifact Signing; the signature must be
  `Valid`, the signer subject must contain `CN=Anthony Su`, and an RFC 3161 timestamp must be present.
- A private draft exists before native builds start.
- Native runners upload large payloads directly to that draft.
- Only receipts and source manifests use one-day Actions artifacts.
- Updater manifests upload last. A failed job leaves a private draft, never a partial public feed.
- The protected `production` environment is the only job allowed to publish the draft.
- A release contains exactly 15 assets and no Linux payloads.

## Workflow architecture

```mermaid
flowchart TD
  PR["Pull request"] --> Quality["Quality"]
  PR --> Tests["Desktop unit/contracts"]
  PR --> Renderer["Chromium renderer"]
  PR --> Audit["Release/security/public-source audit"]
  PR --> Runtime["Desktop runtime smoke"]
  Quality --> Aggregate["desktop-ci aggregate"]
  Tests --> Aggregate
  Renderer --> Aggregate
  Audit --> Aggregate
  Runtime --> Aggregate
  Main["Push to main or manual full validation"] --> Quality
  Main --> Tests
  Main --> Renderer
  Main --> Audit
  Main --> Runtime
  Aggregate --> Packages["Native package smokes<br/>macOS bundle checks, signed Windows"]
  Packages --> Validated["Exact commit has full Desktop CI success"]
  Tag["Push annotated semantic-version tag"] --> Preflight["Tag, protected-main, version, feed, credential preflight"]
  Validated --> Preflight
  Preflight --> Draft["Create private draft release"]
  Draft --> MacArm["Build, sign, notarize<br/>macOS ARM64"]
  Draft --> MacIntel["Build, sign, notarize<br/>macOS Intel"]
  Draft --> Windows["Build, sign, timestamp<br/>Windows x64"]
  MacArm --> Direct["Upload eight payloads directly"]
  MacIntel --> Direct
  Windows --> Direct
  MacArm --> Receipts["Transfer small receipts/manifests for one day"]
  MacIntel --> Receipts
  Windows --> Receipts
  Direct --> Finalize["Validate GitHub size/digest data<br/>merge manifests and create checksums"]
  Receipts --> Finalize
  Finalize --> Metadata["Upload SHA256SUMS, then four updater manifests last"]
  Metadata --> Gate["production environment approval"]
  Gate --> Immutable["Mirror and verify immutable Hong Kong OSS objects"]
  Immutable --> Publish["Publish stable Latest or prerelease"]
  Publish --> Stable["Advance stable OSS manifests for stable releases"]
```

## Desktop CI

`.github/workflows/desktop-ci.yml` runs five independent Ubuntu lanes on every pull request:

1. **Quality:** frozen installation, scoped formatting, linting, and typechecking.
2. **Desktop unit and contracts:** tests for the Electron shell, renderer unit layer, bundled
   backend, contracts/shared libraries, local gateway/protocol, and `effect-acp`.
3. **Chromium renderer:** browser installation and renderer browser tests.
4. **Release/security/public source:** release helpers, credential/path audit, retained license
   checks, and brand verification.
5. **Desktop runtime smoke:** `node-pty`, desktop build, preload verification, Electron startup
   under Xvfb.

The small `desktop-ci` job depends on all five lanes and fails closed if any lane fails, is
cancelled, or is skipped. It is the only status required by branch protection.

Pushes to `main` and manual CI dispatches additionally build native package smokes on:

| Runner | Target |
| --- | --- |
| `macos-14` | Unsigned macOS ARM64 DMG and update ZIP; shared bundle contract verified |
| `macos-15-intel` | Unsigned macOS x64 DMG and update ZIP; shared bundle contract verified |
| `windows-2022` | Authenticode-signed and RFC 3161-timestamped Windows x64 NSIS installer |

Ubuntu is a test runner only. No Linux installer is built. Package smokes are validated in place
and are not uploaded to Actions artifact storage.

## Repository settings

Configure these settings after the new private repository exists and before its validation run:

### Actions

- Allow GitHub Actions, then restrict allowed actions to GitHub-owned actions and
  `oven-sh/setup-bun`.
- Keep the default workflow token permission read-only.
- Do not enable “Allow GitHub Actions to create and approve pull requests.”
- Keep fork pull-request secrets disabled.

Every action reference in both workflows is pinned to a full commit SHA. Checkout credentials are
not persisted, `pull_request_target` is not used, and only jobs that mutate a draft or release
receive `contents: write`.

### Protected `main`

Create a ruleset for `main` that:

- blocks deletion and force pushes;
- requires a pull request for non-bypass actors;
- requires the `desktop-ci` status;
- requires branches to be up to date before merge;
- uses zero required approving reviews so a solo maintainer is not deadlocked;
- allows Anthony Su to bypass when an emergency direct fix is required.

### Production environment

Create an environment named `production`:

- allow deployments only from tags matching `v*.*.*`;
- add Anthony Su as the required reviewer;
- leave “Prevent self-review” disabled so the solo maintainer can approve;
- do not store build secrets in this environment, because Mac builds occur before promotion.

The environment gates only the `promote` job. Approval never starts a build and never publishes
unverified bytes.

### Windows signing environment

Microsoft Artifact Signing uses secretless GitHub OIDC authentication through the single-tenant
Entra application `djl-github-windows-signing`. Keep two federated credentials:

- protected `main` for the signed Windows package smoke;
- the `windows-signing` GitHub environment for production release tags.

Only the Windows build job enters the `windows-signing` environment; the Mac builds use repository secrets and create no deployment, so the environment shows one deployment per release. The environment allows only tags matching `v*.*.*`. Grant the application only
**Artifact Signing Certificate Profile Signer** at the exact
`djl-release-signing-prod/djl-windows-release-prod` certificate-profile scope. Do not create or
store an Azure client secret.

### Security and community

- Enable the dependency graph, Dependabot alerts, secret scanning, and push protection.
- Enable private vulnerability reporting.
- Keep `CODEOWNERS` active for workflow, entitlement, signing, and release files.
- Create labels once: `bug`, `enhancement`, `needs-triage`, `area:desktop`, `area:release`,
  `documentation`, `security`, and `good first issue`.

No label-sync, PR-vouch, or PR-size workflow is required.

## Required secrets and variables

Repository secrets:

| Name | Purpose |
| --- | --- |
| `CSC_LINK` | Developer ID Application certificate accepted by electron-builder |
| `CSC_KEY_PASSWORD` | Certificate password |
| `APPLE_API_KEY` | App Store Connect API private-key contents, not a local path |
| `APPLE_API_KEY_ID` | App Store Connect key ID |
| `APPLE_API_ISSUER` | App Store Connect issuer ID |
| `AZURE_CLIENT_ID` | Entra application ID used by GitHub OIDC |
| `AZURE_TENANT_ID` | Entra tenant containing the signing application |
| `AZURE_SUBSCRIPTION_ID` | Subscription containing the Artifact Signing account |
| `OSS_ACCESS_KEY_ID` | RAM AccessKey ID for the bucket-scoped Hong Kong release publisher |
| `OSS_ACCESS_KEY_SECRET` | RAM AccessKey secret for the bucket-scoped Hong Kong release publisher |

Optional repository variable:

| Name | Purpose |
| --- | --- |
| `DJL_REMOTE_RELAY_URL` | Credential-free production `wss://.../relay` endpoint embedded in desktop metadata |

Optional secret for the landing mirror:

| Name | Purpose |
| --- | --- |
| `LANDING_MIRROR_TOKEN` | Fine-grained token with Contents: read and write on `Anthonysu798/DJL_landing_website`, used only by `landing-deploy.yml` |

Without `LANDING_MIRROR_TOKEN` the landing workflow still builds and tests the site; it just reports
that it could not deploy instead of failing.

Normal publication uses the workflow-scoped `GITHUB_TOKEN`. Windows signing uses short-lived OIDC
tokens plus the three Azure identifiers above; there is no Azure client secret or steady-state
cross-repository release token.

Before GitHub publication, the release workflow verifies and mirrors the exact 15 draft assets to
`djl-china-releases/releases/<version>/` in China (Hong Kong). Stable releases then publish on
GitHub and advance only the four small manifests under `stable/`; those manifests point to the
immutable versioned payloads. Prereleases never modify `stable/`.

Packaged clients use `https://djl-china-releases.oss-accelerate.aliyuncs.com/stable` as their
primary generic updater feed. Eligible network and download failures retry once through the
canonical `Anthonysu798/DJL` GitHub release. Checksum, manifest-integrity, signature, and installer
failures do not switch sources. Clients on 0.5.10 still discover the first migration release through
their baked GitHub feed; later updates use OSS first.

If the immutable OSS upload fails, GitHub remains a private draft. If stable-manifest promotion
fails after GitHub publication, the workflow is red and OSS clients remain on the last successfully
promoted platform manifest; every promoted manifest points only to a complete immutable release.

## Shipping a release

`bun run ship` is the supported way to cut a release. It refuses to tag unless the working tree is
clean, the branch is `main`, local matches `origin/main`, `main` is protected, the exact commit has a
successful full Desktop CI run, and the version is unused and newer than every canonical GitHub
release.

```bash
bun run ship --dry-run                                             # show the version, tag nothing
bun run ship --notes-file notes.md --notes-zh-file notes.zh.md         # next patch
bun run ship minor --notes-file notes.md --notes-zh-file notes.zh.md   # next minor
bun run ship major --notes-file notes.md --notes-zh-file notes.zh.md   # next major
bun run ship rc --notes-file notes.md --notes-zh-file notes.zh.md      # next release candidate
```

The version is derived from the highest version published in the canonical `Anthonysu798/DJL`
GitHub Releases feed — never from a file in the tree, so it cannot drift. Legacy repositories and
VPS manifests are not consulted during normal publication.

The annotated tag message becomes the published release body, followed by the standing install and
verification guidance and GitHub's generated changelog. It holds the English notes, then the same
notes in Chinese under `## 中文`, which the Chinese changelog on slcor.com reads; `ship` refuses to
tag without both. Write the notes for someone deciding whether to update; `.claude/commands/ship.md`
carries the full agent SOP.

Branch protection itself is codified in `scripts/setup-release-branch-protection.sh`
(`bun run release:protect-main`), so the setting the preflight depends on is reviewable rather than a
one-off click.

## Landing site deploys

The landing site is edited in `apps/landing` and served by Vercel from
`Anthonysu798/DJL_landing_website`. `.github/workflows/landing-deploy.yml` runs on pushes to `main`
that touch `apps/landing/**`: it runs the landing route tests and a production `next build`, then
mirrors `apps/landing` into the deployment repository, which triggers Vercel.

Download buttons are resolved at request time from the newest GitHub release, matching installer
assets by shape (`DJL-<version>-<arch>.<ext>`) rather than a pinned filename, so a new release
changes the site with no code edit. The response is revalidated every ten minutes, and any GitHub
API failure falls back to the VPS mirror so a download button is never dead.

The landing app is excluded from Desktop CI on purpose. ESLint is also not a gate in the landing
workflow: the landing config pulls `eslint-plugin-react` 7.x, which crashes on the ESLint 10 that
this workspace hoists. `next build` type-checks the app, which is the gate that matters for a deploy.

## Release preflight

Push a strict annotated release tag only after its tested commit is on `main`, for example:

```bash
git tag -a v0.5.6 -m "DJL v0.5.6"
git push origin v0.5.6
```

The tag push starts **Desktop Release**. Preflight fails unless:

- `GITHUB_REPOSITORY` is exactly `Anthonysu798/DJL`;
- the tag is annotated and its name exactly matches supported semantic-version syntax;
- the peeled tag commit is contained in the protected `main` branch;
- full Desktop CI succeeded for that exact SHA through a `push` or manual validation run;
- no release or duplicate non-canonical version tag exists;
- every Apple credential and all three Azure OIDC identifiers are present;
- the version is newer than every semantic release in the canonical GitHub repository.

An unavailable or malformed canonical GitHub release response is a preflight failure. Do not bypass
version checks by editing the workflow.

## Native build verification

Both Mac runners must verify:

- Developer ID authority and Team ID `U76N9JSK4M`;
- notarization and stapling with `xcrun stapler`;
- Gatekeeper assessment of the DMG and mounted app;
- deep, strict code-signature validity;
- app and native dependency architecture;
- pinned `onnxruntime-node` `1.23.2`, including the Intel native runtime;
- updater owner `Anthonysu798` and repository `DJL`.

The Windows job removes Apple signing variables, authenticates to Azure through GitHub OIDC, and
passes the Microsoft Artifact Signing account and certificate profile to Electron Builder before
updater manifests and hashes are generated. The final installer must report a `Valid`
Authenticode signature whose subject contains `CN=Anthony Su`, plus a non-null RFC 3161 timestamp.
The same checks run in the Windows package smoke on every push to `main`.

## Receipt and asset contract

Each native job emits one small receipt:

```json
{
  "schemaVersion": 1,
  "version": "0.5.5",
  "platform": "mac",
  "arch": "arm64",
  "assets": [
    {
      "name": "DJL-0.5.5-arm64.dmg",
      "size": 123456789,
      "sha256": "lowercase-64-character-hex",
      "sha512": "electron-updater-base64-digest"
    }
  ]
}
```

`size` must be a positive safe integer. SHA-256 is lowercase hex. SHA-512 is required for payloads
referenced by updater manifests. Receipt lanes and assets are exact; missing, duplicated, or extra
entries fail finalization.

A published `X.Y.Z` release contains exactly:

1. `DJL-X.Y.Z-arm64.dmg`
2. `DJL-X.Y.Z-arm64.dmg.blockmap`
3. `DJL-X.Y.Z-arm64.zip`
4. `DJL-X.Y.Z-x64.dmg`
5. `DJL-X.Y.Z-x64.dmg.blockmap`
6. `DJL-X.Y.Z-x64.zip`
7. `DJL-X.Y.Z-x64.exe`
8. `DJL-X.Y.Z-x64.exe.blockmap`
9. `latest-mac.yml`
10. `latest.yml`
11. `desktop-mac.yml`
12. `desktop.yml`
13. `djl-mac.yml`
14. `djl.yml`
15. `SHA256SUMS`

Finalization compares GitHub-reported names, positive sizes, and SHA-256 digests with all three
receipts and locally generated metadata. Both Mac manifests are merged into one
architecture-complete feed. `SHA256SUMS` covers the other 14 assets exactly.

Current builds read the `desktop` channel. Builds up to v0.7.0 read `djl`, which every release
keeps publishing on GitHub. On OSS, `stable/djl-mac.yml` is taken over by the legacy bundle bridge
once it is published; see "Legacy bundle bridge" below.

## Failure recovery

> [!WARNING]
> Never `PATCH` a draft release without also sending `tag_name`. GitHub silently rewrites the draft's
> tag to `untagged-<hash>`, which breaks every later `gh release upload`/`download`/`edit` in the run
> with a misleading `release not found`. Release notes are edited by retagging, not by editing the
> draft: the tag annotation is the source of the body. This cost one v0.5.6 attempt.

The workflow deliberately has no automatic draft deletion.

- **Preflight failure:** fix the repository setting, credential, version, or tag. If the tag
  itself is wrong, delete only that unpublished tag, create a corrected annotated tag, and push it.
- **Build/upload failure:** retain the private draft for inspection. Delete that draft only after
  diagnosing the failure, then re-run the existing tag workflow from GitHub Actions.
- **Receipt/finalization failure:** do not upload manifests manually. Fix the release helper or
  native output, delete the invalid draft, and create a strictly newer tag for changed code.
- **Promotion approval expires or is rejected:** the verified draft remains private. Re-run only
  after confirming the one-day metadata artifacts still exist; otherwise rebuild.
- **Post-publication failure:** never replace bytes under an existing tag. Re-draft the broken
  release to stop new discovery if necessary, then ship a strictly newer fixed version. Keep the
  original artifacts for investigation.

## One-time bridge migration

Existing clients on the legacy GitHub repository and VPS need one final bridge whose embedded
updater points to `Anthonysu798/DJL`.

1. Observe the newest canonical, legacy, Windows VPS, and Mac VPS versions.
2. Use stable `v0.5.5` only if it is unused and newer than all four sources. Otherwise use
   `selectBridgeVersion` in `scripts/lib/release-update-policy.ts` to select the next patch.
3. Build and publish the bridge once through the canonical workflow.
4. Download the canonical release's exact 15 assets and verify `SHA256SUMS`.
5. Create the same version in `Anthonysu798/DJL-Releases` using a temporary fine-grained token with
   only release/content write access to that repository. Upload the downloaded bytes; do not
   rebuild. Revoke the token immediately afterward.
6. Promote those same verified bytes to the VPS with
   `scripts/promote-github-release-to-vps-bridge.sh`, supplying `DJL_RELEASE_HOST`,
   `DJL_RELEASE_SSH_KEY`, `DJL_RELEASE_ROOT`, `DJL_RELEASE_VERSION`, and
   `DJL_RELEASE_ASSET_DIR` explicitly.
7. Test an installed client from each legacy feed. Confirm its next updater origin is canonical.
8. Archive `DJL-Releases` after verification. Keep its releases and all VPS manifests/payloads
   available indefinitely for dormant clients.

All releases after the bridge publish only to `Anthonysu798/DJL`.

## Bridge rollback

Record the current VPS `stable` symlink target before bridge promotion. If bridge verification
fails, atomically repoint `stable` to that last known-good channel and re-run every legacy endpoint
check. Do not delete immutable version archives, old manifests, or legacy GitHub assets.

If the canonical bridge itself is invalid, return it to draft and publish a strictly newer bridge;
never reuse or overwrite the version.

## Legacy bundle bridge

Macs on v0.5.12 and earlier run a bundle signed as `com.emanueledipietro.synara`. Squirrel.Mac only
installs an update that satisfies the running app's designated requirement, which names that
identifier, so those Macs download every `app.djl.desktop` release and then reject it. They read the
same `djl` channel as v0.5.13–v0.7.0, so the fix takes two steps.

1. **Separate the channels.** Builds from v0.8 read `desktop-mac.yml` / `desktop.yml`. Every
   release still publishes `djl-mac.yml` / `djl.yml` with the same contents, so v0.5.13–v0.7.0
   update to v0.8 and move onto the new channel. Ship v0.8 and leave it out for at least two weeks.
2. **Publish the bridge.** Run `.github/workflows/desktop-legacy-bridge.yml` from `main` with a
   version such as `0.8.1-bridge.1`. It must be newer than OSS `stable/djl-mac.yml` at that moment.
   The workflow builds the current app signed as `com.emanueledipietro.synara` with the bridge
   marker, checks that it satisfies v0.5.12's exact designated requirement, uploads the zips to OSS
   `legacy-bridge/<version>/`, and points `legacy-bridge/djl-mac.yml` and `stable/djl-mac.yml` at
   them. Later releases keep serving that manifest as `stable/djl-mac.yml`.

A v0.5.12 Mac then installs the bridge through its normal update. On first launch the bridge
downloads the current release from `desktop-mac.yml`, checks its size, SHA-512, the
`app.djl.desktop` requirement for DJL's team and Gatekeeper, swaps the bundle in place, and reopens.
Data needs no migration: v0.5.12 already keeps it in `~/.djl` and `Application Support/djl`. If any
step fails, the bridge keeps the old bundle, offers the download page, and tries again on the next
launch. macOS asks once more for permissions such as the microphone, because they belong to the
bundle identifier.

What else sees the bridge:

- v0.8 and newer never read `djl-mac.yml`.
- A v0.5.13–v0.7.0 Mac that has still not updated sees the bridge as newer, downloads it, and is
  refused by Squirrel. It then shows its existing "Download manually" fallback. That is why step 1
  needs time.
- The GitHub fallback feed keeps the real `djl-mac.yml`, so it never serves the bridge.

To withdraw the bridge, delete `legacy-bridge/djl-mac.yml` and run the next release, or copy that
release's `djl-mac.yml` back to `stable/`. Bridge zips under `legacy-bridge/<version>/` stay
immutable.

## Cost boundaries

Public repositories can use standard GitHub-hosted runners without billed Actions minutes, and
GitHub Releases do not use Actions artifact storage. This does not make the system literally free:

- private pre-public validation consumes the account's included Actions minutes;
- Actions artifact storage has an included allowance and overage rules;
- Apple Developer membership and signing remain separately paid;
- runner availability and product billing can change.

Large installers therefore upload directly to the private draft. Only receipts and manifests use
one-day artifact storage. See [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage),
[included usage](https://docs.github.com/en/billing/reference/product-usage-included), and
[GitHub Release limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).

## Production verification checklist

- [ ] Source SHA equals current protected `main`.
- [ ] Full Desktop CI succeeded for that exact SHA.
- [ ] Both DMGs pass signature, notarization, stapling, Gatekeeper, architecture, native dependency,
      updater-origin, and embedded-runtime checks.
- [ ] Windows x64 reports a `Valid` Authenticode signature from `CN=Anthony Su` and an RFC 3161
      timestamp.
- [ ] The draft reports exactly 15 names, positive sizes, and matching SHA-256 digests.
- [ ] `latest-mac.yml` contains ARM64 and x64 ZIP/DMG entries.
- [ ] `latest.yml` references the matching Windows EXE.
- [ ] All four updater aliases and `SHA256SUMS` match.
- [ ] Stable releases become GitHub Latest; prereleases do not.
- [ ] For the bridge only, legacy GitHub and VPS bytes match canonical hashes.
- [ ] For the bridge only, installed clients update successfully from every legacy feed.
