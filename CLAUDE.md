Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

Tradeoff: These guidelines bias toward caution over speed. For trivial tasks, use judgment.

1. Think Before Coding
Don't assume. Don't hide confusion. Surface tradeoffs.

Before implementing:

State your assumptions explicitly. If uncertain, ask.
If multiple interpretations exist, present them - don't pick silently.
If a simpler approach exists, say so. Push back when warranted.
If something is unclear, stop. Name what's confusing. Ask.
2. Simplicity First
Minimum code that solves the problem. Nothing speculative.

No features beyond what was asked.
No abstractions for single-use code.
No "flexibility" or "configurability" that wasn't requested.
No error handling for impossible scenarios.
If you write 200 lines and it could be 50, rewrite it.
Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

3. Surgical Changes
Touch only what you must. Clean up only your own mess.

When editing existing code:

Don't "improve" adjacent code, comments, or formatting.
Don't refactor things that aren't broken.
Match existing style, even if you'd do it differently.
If you notice unrelated dead code, mention it - don't delete it.
When your changes create orphans:

Remove imports/variables/functions that YOUR changes made unused.
Don't remove pre-existing dead code unless asked.
The test: Every changed line should trace directly to the user's request.

4. Goal-Driven Execution
Define success criteria. Loop until verified.

Transform tasks into verifiable goals:

"Add validation" → "Write tests for invalid inputs, then make them pass"
"Fix the bug" → "Write a test that reproduces it, then make it pass"
"Refactor X" → "Ensure tests pass before and after"
For multi-step tasks, state a brief plan:

1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

These guidelines are working if: fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
---

## DJL Cloud backend (`cloud/`)

The hosted control plane lives in `cloud/`: accounts, organizations, credits, billing, the model
gateway, sync, and the admin console. It shares this repo's Bun workspace, lockfile, Effect pin,
and lint/format configs, but it ships separately from the desktop app.

- Read `cloud/CLAUDE.md` and `cloud/docs/specs/2026-09-12-phase-0-cloud-control-plane.md` before
  changing anything under `cloud/`.
- Packages are named `@djl/*` (`cloud/apps/{api,worker,web,admin}`,
  `cloud/packages/{db,domain,notify,providers}`). Client code talks to it only through the public
  contract in `packages/contracts/src/cloud/` (`@djl/contracts/cloud`).
- Run it with the root `cloud:*` scripts: `bun run cloud:dev`, `cloud:ci`, `cloud:test`,
  `cloud:db:migrate`. `cloud:test` needs Postgres and Redis (`cloud/docker-compose.yml`).
- Cloud CI (`.github/workflows/cloud-ci.yml`) runs only when `cloud/` or shared root files change.
  Backend production deploys from `cloud-v*` tags. Never use a plain `v*` tag for the backend:
  those tags release the desktop app.
- Never commit real keys, `.env` files, or customer data. Everything here is public.

## Shipping a production release

When the user says "ship it" (optionally "ship it patch|major|rc"):

1. Write user-facing release notes to a scratch file from the commits since the last `v*` tag.
   Group as `### Added` / `### Fixed` / `### Changed`, skip internal churn, never invent changes.
   Then write the same notes in Simplified Chinese to a second file, grouped as `### 新增` /
   `### 修复` / `### 变更`, naming features the way the app's Chinese UI does
   (`apps/web/src/i18n/locales/zh-Hans.json`). The Chinese changelog on slcor.com shows these.
2. Run `bun run ship [patch|major|rc] --notes-file <path> --notes-zh-file <path>`. Versions count in
   decimals: plain `ship` takes the next one (0.6 → 0.7, 0.9 → 1.0), `patch` is a hotfix (0.7 →
   0.7.1), `major` jumps to the next whole number. Add `--dry-run` first to show the computed version.
3. The script fails closed: clean tree, on `main`, synced with `origin/main`, `main` protected, a
   successful full Desktop CI run for that exact commit, and an unused version newer than every live
   feed. Fix the cause of a refusal; never bypass it.
4. The pushed tag triggers `.github/workflows/desktop-release.yml`. Tell the user to approve the
   `production` environment — nothing is published until they do, and a failed run leaves a private
   draft rather than a partial updater feed.

The annotated tag message becomes the published release body, so the notes you write in step 1 are
what users read: the English notes, then the Chinese under `## 中文`. The landing page resolves the
newest release and shows the notes in the visitor's language automatically; it needs no edit.

### Hard rules — these are not suggestions

1. **Green or stop.** Never tag, publish, or promote anything while a required check is red,
   pending, or skipped. If `bun run ship` refuses, fix the cause; never work around the refusal.
2. **Never touch a release out of band.** Do not `PATCH` a draft release, do not upload or delete
   assets by hand, do not publish from the GitHub UI. A body-only `PATCH` silently rewrites a
   draft's `tag_name` to `untagged-<hash>` and every later upload fails with a misleading
   `release not found`. Release notes live in the tag annotation — to change them, retag.
3. **Recover by retagging, never by patching.** When a release fails: diagnose first, then delete
   the draft *and* the tag, fix the cause, and create the tag again. Never leave a half-uploaded
   draft and never hand-finish one.
4. **Tag `git tag -a --cleanup=verbatim`.** Without it git treats `#` lines as comments and deletes
   every markdown heading from the release body.
5. **A check that only runs in `desktop-release.yml` is unproven.** Release-only verification is not
   exercised until a real release, which costs ~20 minutes and an Apple notarization round-trip to
   discover. Mirror any new verification into the CI package-smoke jobs so it runs on every push.
6. **Grep `file -b`, never `file`.** `file` prints the path alongside the description, so a
   directory named `.../linux_arm64/...` satisfies a grep for `arm64` no matter what the binary is.
   That defect made the release architecture check impossible to pass on Intel while passing on
   ARM64 for the wrong reason.
7. **Report evidence, not expectation.** "CI is green" means you read the conclusion. "The release
   published" means you fetched it. Never infer a result you did not observe.
