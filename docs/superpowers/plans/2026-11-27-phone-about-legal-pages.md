# Phone About, Legal and Support Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** The phone's Settings → About tells the truth about how DJL works today: a rewritten "How
DJL works" page, in-app Privacy Policy, Terms of Use and Support pages, and precise encryption
wording, with every claim backed by code.

**Architecture:** Phone only, no bridge changes. The About page's private layout helpers become a
shared `SettingsDocumentPage` scaffold that four pages use: About, Privacy, Terms and Support. All
prose lives in the arb files. The legal facts nobody can prove from code yet (operator, address,
law, effective date, review and training, subprocessors, countries, retention, billing, privacy
requests, relay hosting) are Dart constants in `LegalFill`, passed into ICU placeholders, so each one
is a visible `[TO FILL: …]` marker until someone fills it. The long texts exist in en, zh-Hans
(`app_zh.arb`) and zh-Hant (`app_zh_Hant.arb`) only, so ja, ko, es-419 and fr fall back to English.

**Tech Stack:** Flutter 3.38.5, Dart, gen-l10n (arb), flutter_markdown, url_launcher, flutter_test.

**Spec:** `docs/superpowers/specs/2026-11-27-phone-posting-pickers-usage-about-design.md`, Part 1,
"Decisions", "My calls" (Locales) and "Anti-goals". Read it first; this plan argues from it.

## Global Constraints

- The Flutter app is `apps/mobile` (Flutter 3.38.5). Run mobile tests from `apps/mobile` with
  `flutter test <path>`. The full mobile suite has a known baseline of 31 failures, all in
  `test/live/*` and `test/core/remote_transport_test.dart`. It must not get worse.
- Phone bridge: `apps/remote-gateway`, tested with `node --test ./test/*.test.js`
  (`bun run --cwd apps/remote-gateway test`). Desktop server: `apps/server`. Contracts:
  `packages/contracts`. Desktop UI: `apps/web`. Electron: `apps/desktop`. **This plan changes none
  of them.**
- Never run root `bun fmt`. Format only the Dart files you touched: `dart format <paths>` from
  `apps/mobile`.
- Commit steps read "Checkpoint: commit (only if the user has asked for commits in this session)".
  The user commits only on request.
- Keep TextFields mounted across theme or glass toggles: wrappers always present, null painters
  instead of conditional wrappers. These pages add no TextField. Do not add one conditionally.
- Light-theme glass helpers live in `apps/mobile/lib/core/presentation/djl_control_surface.dart`
  (`DjlControlSurface`, `DjlGlassPanel`, `djlMenuGlassSettings`). Reuse them, `SettingsGroup` and
  `DjlGlassSurface` for any new surface. Do not invent a new glass style.
- Strings go in `apps/mobile/lib/l10n/*.arb`. The real files are `app_en.arb` (template),
  `app_zh.arb` (zh-Hans), `app_zh_Hant.arb`, `app_ja.arb`, `app_ko.arb`, `app_es.arb` (es-419; see
  `lib/l10n/app_language.dart`) and `app_fr.arb`. Only `app_en.arb` carries `@key` placeholder
  metadata. Regenerate with `flutter gen-l10n` from `apps/mobile` (`l10n.yaml` and
  `pubspec.yaml` `generate: true`). The generated `lib/l10n/app_localizations*.dart` files are
  tracked and must be regenerated, never hand-edited. Expect "untranslated message" warnings for
  ja/ko/es/fr. Those warnings are intended.
- Locales (spec "My calls"): About, Privacy, Terms and Support text is written in en, zh-Hans and
  zh-Hant. In ja, ko, es-419 and fr the old About and encryption keys are deleted, so those pages
  fall back to English and no stale claim survives. Short labels (row titles) are translated in all
  seven. zh-Hant must carry every key that zh-Hans has. Otherwise `AppLocalizationsZhHant` silently
  inherits Simplified text.
- Guests: `apps/remote-gateway/src/guest-scope.js` is default-deny. Each new bridge method gets a
  test that proves guests are refused. **Part 1 adds no bridge method.**
- Capability flags: the bridge's `initialize` response carries capability flags (`djlGroups: true`
  at `apps/remote-gateway/src/electron-app-server-adapter.js:653`). Part 2 adds `djlUsage`, Part 3
  `djlComposerCatalog` and Part 4 `djlMultiPost`. The phone gates each feature on its flag and
  otherwise shows "Update DJL on your computer to use this". **Part 1 needs no flag.**
- Cross-plan interface (owned by Part 2; listed so nobody here redefines it): bridge method
  `djl/desktop/openScreen` with params `{screen: 'aiAccountSignIn' | 'multipostAccounts', provider?:
  string, accountId?: string, workspaceRoot?: string}` returns `{opened: boolean}`. The Dart helper is
  `DesktopController.openScreenOnComputer(String screen, {String? provider, String? accountId,
  String? workspaceRoot})`. Part 1 does not use it.
- Anti-goal (spec): no claim in the About or legal text that the code does not back. Every sentence
  you write must map to a row in the claim table of the task that owns it. Anything else either
  becomes a `LegalFill` marker or is left out.
- Product names stay untranslated: DJL, DJL Cloud, Claude, Codex, Cursor, Gemini, GitHub,
  `api.slcor.com`, `support@slcor.com`. Chinese terms follow the existing arb: zh-Hans 端到端加密,
  中继, 电脑; zh-Hant 端對端加密, 中繼, 電腦.
- Cloud mode's own policy links (`cloud_settings_page.dart:376-393`, `auth_welcome_page.dart:308-327`)
  come from DJL Cloud's `v1/client-config`. They stay as they are (spec non-goal: Cloud mode).

## Review Focus

1. **A 320 pt phone at text scale 2.2:** the long legal pages and the route diagram must scroll with
   no overflow and with the footer reachable. The page tests for About, Privacy, Terms and Support
   run at 1.0 and 2.2 and check `tester.takeException()` is null.
2. **zh-Hant missing a key:** the page would show Simplified Chinese with no error. Task 6's arb
   parity test fails when a new `about*`/`legal*`/`support*` key in `app_zh.arb` is missing from
   `app_zh_Hant.arb` or `app_en.arb`.
3. **A phone with no mail app:** `mailto:` fails to open. The address is copied and a snackbar
   says so. There is no silent dead tap (Task 5).
4. **ICU braces or apostrophes in the long Markdown bodies:** gen-l10n could fail, or render `{name}`
   literally. The legal page tests check that each `LegalFill` value shows verbatim and that no `{`
   is left on the page (Tasks 3 and 4).
5. **The E2EE caption showing on a Cloud chat:** that would be a false claim. Task 6 tests that Cloud
   `ChatPage` shows no end-to-end caption and that the paired hero does.

---

## File Structure

- Create `apps/mobile/lib/features/settings/presentation/settings_document_page.dart`. The shared
  scaffold (44 pt app bar, glass Back, list with dividers), the document primitives, and the link
  opener that moves out of `about_djl_page.dart`.
- Create `apps/mobile/lib/features/settings/domain/legal_fill.dart`. The `[TO FILL: …]` constants.
- Modify `apps/mobile/lib/features/settings/presentation/about_djl_page.dart`. `LocalAboutCard`
  opens the in-app pages. `AboutDjlPage` is rewritten.
- Create `apps/mobile/lib/features/settings/presentation/legal_pages.dart`: `PrivacyPolicyPage` and
  `TermsOfUsePage`.
- Create `apps/mobile/lib/features/settings/presentation/support_page.dart`: `SupportPage`.
- Modify the arb files (all seven), then regenerate `lib/l10n/app_localizations*.dart`.
- Tests:
  - `test/features/settings/about_*_test.dart`: update them, and delete
    `about_resilience_layout_test.dart`;
  - new tests: `legal_pages_test.dart`, `support_page_test.dart`, `about_card_test.dart` and
    `test/l10n/about_locale_fallback_test.dart`;
  - small edits to `test/features/desktop_conversation_fidelity_test.dart` and
    `test/features/cloud_empty_fidelity_test.dart`.
- Native XCUITests (not run by `flutter test`): update their string literals in
  `test/native_ui/AboutLayoutAcceptanceTests.swift:89,94`.
- Docs:
  - `docs/remote/architecture.md:93-97`: name FCM next to APNs, and drop the Cloudflare-only IP
    wording;
  - `docs/mobile-store-submission.md`: the "Policy links" row and a "fill the legal markers"
    checklist item.

---

### Task 1: Shared document scaffold (refactor, no visible change)

**Files:**
- Create: `apps/mobile/lib/features/settings/presentation/settings_document_page.dart`
- Modify: `apps/mobile/lib/features/settings/presentation/about_djl_page.dart:1-30` (link opener) and
  `:69-527` (`AboutDjlPage.build` local closures and `Scaffold`)
- Test (unchanged, must stay green):
  - `test/features/settings/about_navigation_test.dart`
  - `about_heading_semantics_test.dart`
  - `about_callout_layout_test.dart`
  - `about_source_layout_test.dart`
  - `about_resilience_layout_test.dart`
  - `paired_usage_widget_test.dart`

**Interfaces:**
- Produces (in `settings_document_page.dart`):
  - `typedef SettingsLinkLauncher = Future<bool> Function(Uri uri);`
  - `Future<bool> launchSettingsLink(Uri uri)`. It calls `launchUrl(uri, mode:
    LaunchMode.externalApplication)` and returns false on a throw.
  - `Future<void> openSettingsLink(BuildContext context, Uri uri, {SettingsLinkLauncher launch =
    launchSettingsLink})`. It shows the `settingsLinkFailed` snackbar when the launch returns false.
    This is today's `_open`.
  - `class SettingsDocumentPage extends StatelessWidget`, built as
    `{required String title, required List<Widget> sections, List<Widget> footer = const []}`. It
    keeps today's AppBar, the ListView padding `EdgeInsets.fromLTRB(20, 18, 20, 40)`, the 36 pt gaps
    and the dividers from section 2 onward, then `SizedBox(height: 44)` and `footer`.
  - Primitive widgets with today's exact styles:
    - `SettingsDocStack(List<Widget> children, {double spacing = 14})`;
    - `SettingsDocHeading(String text, {bool bold = false})`, a header-flagged `Semantics` at 15.5 pt;
    - `SettingsDocProse(String markdown, {double size = 14})`;
    - `SettingsDocSection(String title, List<Widget> children)`;
    - `SettingsDocBullets(List<String> items)`;
    - `SettingsDocCallout(String asset, String text)`;
    - `SettingsDocIconRow(IconData icon, String text)`;
    - `SettingsDocSpecRow(String label, String value)`.

- [ ] **Step 1: Record the baseline.** Run
  `flutter test test/features/settings/about_navigation_test.dart test/features/settings/about_heading_semantics_test.dart test/features/settings/about_callout_layout_test.dart test/features/settings/about_source_layout_test.dart test/features/settings/about_resilience_layout_test.dart test/features/settings/paired_usage_widget_test.dart`.
  Expected: all pass.
- [ ] **Step 2: Move the code.** Move the closures `stack`, `prose`, `heading`, `section`,
  `bullets`, `callout`, `iconRow` and `spec` from `AboutDjlPage.build` into the primitives above.
  Move the `Scaffold` into `SettingsDocumentPage`. Move `_open` into `openSettingsLink`.
  `AboutDjlPage` keeps its current content and is built from these pieces. The route diagram stays
  a private widget in `about_djl_page.dart`.
- [ ] **Step 3: Rerun the baseline command.** Expected: the same tests pass, with no golden or
  layout change.
- [ ] **Step 4: Format and analyse.** Run `dart format` on the two files, then
  `flutter analyze lib/features/settings`. Expected: no new issues.
- [ ] **Step 5: Checkpoint: commit** (only if the user has asked for commits in this session).

---

### Task 2: Rewrite "How DJL works"

**Files:**
- Create: `apps/mobile/lib/features/settings/domain/legal_fill.dart`
- Modify: `apps/mobile/lib/features/settings/presentation/about_djl_page.dart` (`AboutDjlPage`)
- Modify the arb files:
  - `app_en.arb`, `app_zh.arb`, `app_zh_Hant.arb`: add the `about*` keys;
  - all seven: delete the retired keys.
- Regenerate: `lib/l10n/app_localizations*.dart`
- Modify: `docs/remote/architecture.md:93-97`
- Modify the tests:
  - `test/features/settings/about_callout_layout_test.dart`
  - `about_source_layout_test.dart`
  - `about_navigation_test.dart` (only if a literal changes)
  - `test/native_ui/AboutLayoutAcceptanceTests.swift:89,94`
- Delete: `test/features/settings/about_resilience_layout_test.dart` (the section is removed)
- Create: `test/features/settings/about_djl_page_test.dart`

**Interfaces:**
- Consumes: the Task 1 primitives and `SettingsDocumentPage`.
- Produces `legal_fill.dart`. Later tasks use these exact names:
  ```dart
  abstract final class LegalFill {
    static const operatorName = '[TO FILL: operator legal name]';
    static const operatorAddress = '[TO FILL: operator address]';
    static const governingLaw = '[TO FILL: governing law and courts]';
    static const effectiveDate = '[TO FILL: effective date]';
    static const humanReviewAndTraining =
        '[TO FILL: whether people review chats and whether chats train models]';
    static const subprocessors = '[TO FILL: subprocessors]';
    static const processingCountries = '[TO FILL: processing countries]';
    static const retention = '[TO FILL: retention and backup periods]';
    static const billingTerms = '[TO FILL: refunds, renewals and credit expiry]';
    static const privacyRequests = '[TO FILL: privacy-request process and response time]';
    // Repo has both a Cloudflare Worker (apps/remote-relay/wrangler.jsonc) and a workerd-on-VPS
    // package (apps/remote-relay/vps/README.md); which serves api.slcor.com is not provable here.
    static const relayHosting = '[TO FILL: relay hosting provider and country]';
  }
  ```
- Produces the arb keys `about*` listed in Step 3, and `const _copyright` in `about_djl_page.dart`.

**Retired keys.** Delete these from all seven arb files: every `settingsAbout*` key except
`settingsAbout`, `settingsAboutDjl` and `settingsAboutFooter` (Task 6 owns the footer). That
includes `settingsAboutRouteLabel`, which `aboutRouteHopLabel` replaces. Keep `settingsOpenSource`,
`settingsMitLicense`, `settingsHowDjlWorks` and `settingsLinkFailed`. `settingsAboutDjl` stays
translated in all seven, because it is a title.

**Page content.** These are the English values. Translate them into zh-Hans and zh-Hant. `**` marks
bold Markdown. Each row cites the code that backs it. Write nothing that is not in this table.

| Key | English value | Backed by |
|---|---|---|
| `aboutIntro` | `DJL runs your AI agents (Claude, Codex, Cursor, Gemini and others) on **your own computer**. This phone is a remote for it.` | `packages/contracts/src/orchestration.ts:72-92` |
| `aboutIntroNote` | `Your projects, files and agent sessions stay on your computer. Some builds of this app can also use DJL Cloud, a hosted chat service with its own account.` | `PRIVACY.md:11-15`; `apps/mobile/lib/main.dart:36-38` (`DJL_CLOUD_ACCOUNTS`) |
| `aboutRouteTitle` | `How It Works` (the same text as today's heading, so `about_heading_semantics_test.dart` and the native tests still find it) | — |
| `aboutRoutePhone` | `This phone` | — |
| `aboutRouteRelay` | `DJL relay` | — |
| `aboutRouteBridge` | `DJL bridge on your computer` | `apps/remote-gateway/src/electron-app-server-adapter.js:1-5` |
| `aboutRouteServer` | `DJL server` | `apps/remote-gateway/src/electron-backend-rpc.js:2,13` |
| `aboutRouteAgents` | `Agent CLIs on your computer` | spec Part 1 "Route" |
| `aboutRouteViaEncrypted` | `end-to-end encrypted` | `apps/mobile/lib/core/security/remote_crypto.dart:187-232` |
| `aboutRouteViaLocal` | `on your computer` | `electron-backend-rpc.js:13` (loopback token) |
| `aboutRouteHopLabel` | `{from} to {to}, {via}` (Semantics label of each hop) | — |
| `aboutRouteNote` | ``Messages always go through the relay (`api.slcor.com` unless your computer names another), never over your local network. Your computer then sends prompts to the AI provider each agent uses, under that provider's terms.`` | `apps/mobile/lib/features/desktop/data/remote_transport.dart:103-104` (the only `WebSocket.connect`); `pairing_repository.dart:15-28`; `PRIVACY.md:45-47` |
| `aboutPairingTitle` | `Pairing` | — |
| `aboutPairingQr` | `The QR code on your computer carries the relay address, a random session ID, your computer's public key and a one-time **pairing secret**. It expires after five minutes.` | `docs/remote/architecture.md:49,141` |
| `aboutPairingSecret` | `The pairing secret is never sent to the relay and never saved. Phone and computer each prove they know it, so the relay cannot pair a device of its own or swap in its own key.` | `architecture.md:51`; `pairing_repository.dart:64-68,97`; `desktop_controller.dart:1462-1464`; `remote_transport.dart:150-152` |
| `aboutPairingCode` | `The ten-character code you can type instead is stretched with PBKDF2 (100,000 rounds). The relay only stores a lookup code derived from it.` | `remote_crypto.dart:64-84`; `architecture.md:51` |
| `aboutPairingTrust` | `After pairing, both devices remember each other's public identity and reconnect without scanning again until you reset the pairing. A computer trusts one phone at a time.` | `architecture.md:12-15,130` |
| `aboutEncryptionTitle` | `End-to-End Encryption` | — |
| `aboutSpecKeyExchange` / `…Value` | `Key exchange` / `X25519, new keys for each session` | `remote_crypto.dart:135`; `architecture.md:75` |
| `aboutSpecIdentity` / `…Value` | `Identity` / `Ed25519 signatures` | `remote_crypto.dart:111` |
| `aboutSpecKeys` / `…Value` | `Keys` / `HKDF-SHA256, one key per direction` | `remote_crypto.dart:147` |
| `aboutSpecCipher` | `Cipher` (the value `AES-256-GCM` stays a literal) | `remote_crypto.dart:187` |
| `aboutSpecReplay` / `…Value` | `Replay protection` / `Counters; replayed or out-of-order messages are rejected` | `remote_crypto.dart:162-232` |
| `aboutRelayTitle` | `What the Relay Can See` | — |
| `aboutRelayIntro` | `The relay passes encrypted messages along. It cannot read prompts, answers, files, images, voice, terminal output, Git data or approvals, and it does not store your conversations. It can see:` | `architecture.md:97` |
| `aboutRelaySeesDevices` | `device IDs and public identity keys` | `architecture.md:93` |
| `aboutRelaySeesName` | `your computer's display name` | `architecture.md:93` |
| `aboutRelaySeesIp` | `IP addresses` | `architecture.md:94` |
| `aboutRelaySeesTraffic` | `message sizes and timing` | `architecture.md:94` |
| `aboutRelaySeesPresence` | `when each device is online or offline, and when a pairing expires` | `architecture.md:93-94` |
| `aboutRelaySeesPushTokens` | `push tokens (Apple or Google)` | `architecture.md:95`; `apps/remote-relay/src/fcm.ts:25-35` |
| `aboutRelaySeesPushRouting` | `for notifications: thread and turn IDs, and whether a task finished, failed or needs your answer` | `apps/remote-relay/src/apns.ts:22-44`; `fcm.ts:29-34` |
| `aboutRelaySeesRateLimits` | `rate-limit events` | `architecture.md:94` |
| `aboutRelayHosting` | `Where the relay runs: {hosting}` | `LegalFill.relayHosting` |
| `aboutNotificationsTitle` | `Notifications` | — |
| `aboutNotificationsBody` | `When a task finishes or an agent needs an answer, you get a generic notification such as “DJL task finished”, with no prompt or answer in it. For a paired computer, this phone gives its push token to the computer over the encrypted channel, and the relay sends the notification through Apple or Google. For DJL Cloud, DJL Cloud sends it.` | `apns.ts:22-44`; `apps/mobile/lib/features/remote_notifications/presentation/remote_push_controller.dart:326-333`; `cloud/apps/api/src/agent/RunNotifier.ts:51-52,87-88` |
| `aboutCloudTitle` | `DJL Cloud` | — |
| `aboutCloudBody` | `DJL Cloud is a separate hosted service with its own account (Apple, Google or email sign-in). Cloud conversations, files and usage are stored on DJL servers. They are encrypted in transit but not end to end, and they are sent on to the model provider that answers. Deleted conversations and accounts are erased after 30 days. With no device set up for notifications, DJL Cloud may email you when a task finishes.` | `apps/mobile/lib/features/auth/presentation/auth_welcome_page.dart:239-255`; `apps/mobile/lib/main.dart:15` (https); `PRIVACY.md:48-49`; `cloud/apps/worker/src/jobs.ts:99-132`; `RunNotifier.ts:107-120` |
| `aboutReportsTitle` | `Reporting an Answer` | — |
| `aboutReportsBody` | `When you report an answer, its text (up to 20,000 characters), the agent's name, your reason and your note go to DJL Cloud for review. That includes answers from your own computer, and you do not need an account. Without an account, a hashed form of your IP address is used to limit how many reports can be sent.` | `apps/mobile/lib/features/reports/data/content_reporter.dart:45-67`; `cloud/apps/api/src/reports/routes.ts:32`; `ContentReportService.ts:54-70` |
| `aboutPhoneTitle` | `On This Phone` | — |
| `aboutPhoneKeys` | `Keys and paired-computer details are kept in the system's secure storage.` | `apps/mobile/lib/core/security/credential_store.dart:8-15` |
| `aboutPhoneCache` | `The chat history cache is encrypted with AES-256-GCM, with its key in that secure storage.` | `apps/mobile/lib/features/desktop/data/desktop_local_store.dart:14-31` |
| `aboutPhoneVoice` | `Voice input uses your phone's own speech recognition.` | `apps/mobile/lib/features/voice/data/native_voice_driver.dart:58-68` |
| `aboutPhoneNoAnalytics` | `The app has no analytics, ads or crash reporting.` | `apps/mobile/pubspec.yaml:7-40`; `android/app/build.gradle.kts:80-81` (only `firebase-messaging`) |
| `aboutGroupsTitle` | `Group Chats and Guests` | — |
| `aboutGroupsBody` | `Group chats run on your computer like every other chat. A guest you invite joins one group from their DJL phone app with a five-minute code, over their own encrypted session to your computer. A guest sees only that group, not your other chats, files or settings, and the agents treat their messages as a visitor's.` | `docs/multi-agents.md:249-287`; `apps/remote-gateway/src/guest-scope.js:1-20` |

**Layout, in order:**

1. The `'DJL'` bold heading, then `aboutIntro` and `SettingsDocCallout('central-imac',
   aboutIntroNote)`.
2. The "How It Works" section: the route diagram, then `aboutRouteNote`. The diagram has four hops:
   - phone → relay (encrypted);
   - relay → bridge (encrypted);
   - bridge → server (local);
   - server → agents (local).

   Each hop uses the old row layout. Its Semantics label is `aboutRouteHopLabel(from, to, via)`.
3. Pairing: bullets.
4. Encryption: the spec rows.
5. The relay: the intro, eight bullets, then the hosting line.
6. Notifications: prose.
7. DJL Cloud: `SettingsDocCallout('central-shield-check', aboutCloudBody)`.
8. Reports: prose.
9. On this phone: `SettingsDocIconRow` rows with these icons:
   - `DjlIcons.lock` for keys;
   - `DjlIcons.hiddenFill` for the cache;
   - `DjlIcons.mic` for voice;
   - `DjlIcons.hand` for no analytics.
10. Groups: `SettingsDocCallout('central-devices-2', aboutGroupsBody)`.

The footer keeps the GitHub button (`https://github.com/Anthonysu798/DJL`), `settingsMitLicense`,
and a new line `_copyright = '© 2026 Emanuele Di Pietro · © 2026 Anthony Su'` (from `LICENSE:3-4`;
it is not translated). The page removes:
- the `git/*` command list;
- the `codex app-server`, JSONL rollout and `~/.codex/sessions` route;
- the Resilience and Desktop sections. Their claims are unverified, and the spec says to remove the
  outdated content.

- [ ] **Step 1: Write the failing tests** in `test/features/settings/about_djl_page_test.dart`,
  looping `Brightness.values` × scale `[1.0, 2.2]` at 320×700. Use the helper
  `String plain(String md) => md.replaceAll('**', '').replaceAll('`', '')` and
  `final en = lookupAppLocalizations(const Locale('en'))`.
  - `'About shows the current route, not the Codex-only one'`:
    - for each of the four hops, `find.bySemanticsLabel(en.aboutRouteHopLabel(...))` finds one
      widget;
    - `find.textContaining('codex app-server')`, `find.textContaining('~/.codex')` and
      `find.textContaining('git/status')` each find nothing (use `findRichText: true`).
  - `'About lists everything the relay can see'`: scroll to each of the eight `aboutRelaySees*`
    texts and expect `findsOneWidget`. Then expect
    `find.textContaining(LegalFill.relayHosting, findRichText: true)` to find one widget.
  - `'About phone section uses icon rows'`: port the geometry assertions from today's
    `about_resilience_layout_test.dart` (tile 22×22, text left 54, gap 12, right ≤ 300, not a
    button) to the four `aboutPhone*` rows and their icons.
  - `'About footer shows licence and copyright from LICENSE'`: scroll to `'MIT License'`. Expect
    `find.text('© 2026 Emanuele Di Pietro · © 2026 Anthony Su')` to find one widget, and
    `tester.takeException()` to be null.
- [ ] **Step 2: Run the new tests and check they fail.** Run
  `flutter test test/features/settings/about_djl_page_test.dart`. Expected: FAIL, because
  `aboutRouteHopLabel` and `LegalFill` are undefined.
- [ ] **Step 3: Add the strings.** Add the keys from the table to `app_en.arb`, with `@` metadata
  for `aboutRouteHopLabel` (`from`, `to` and `via`, all String) and `aboutRelayHosting` (`hosting`,
  String). Add zh-Hans and zh-Hant translations to `app_zh.arb` and `app_zh_Hant.arb`. Delete the
  retired keys from all seven files. Then run `flutter gen-l10n`.
- [ ] **Step 4: Build the page.** Create `legal_fill.dart` and rewrite `AboutDjlPage` to the layout
  above.
- [ ] **Step 5: Update the old tests.**
  - `about_callout_layout_test.dart`: use `plain(en.aboutIntro)` for prose and `en.aboutIntroNote`
    for the callout. The second test compares `plain(en.aboutIntro)` with `en.aboutPairingSecret`
    and expects them within 0.1.
  - `about_source_layout_test.dart`: `runtimeNote` becomes `en.aboutIntroNote`. Scroll to
    `en.aboutRouteServer` instead of `'JSONL rollout'`. The hop label becomes
    `'This phone to DJL relay, end-to-end encrypted'`.
  - Delete `about_resilience_layout_test.dart`.
  - Swift, lines 89 and 94: use `"DJL bridge on your computer to DJL server, on your computer"` and
    `"This phone to DJL relay, end-to-end encrypted"`.
- [ ] **Step 6: Bring `docs/remote/architecture.md:93-97` in line with the code.**
  - Line 94: say "IP and network metadata" without "available to Cloudflare".
  - Line 95: say "APNs or FCM device token".
  - Line 97: add "or FCM" after APNs. FCM is backed by `apps/remote-relay/src/fcm.ts`.
- [ ] **Step 7: Run the About tests and check they pass.** Run
  `flutter test test/features/settings/about_djl_page_test.dart test/features/settings/about_navigation_test.dart test/features/settings/about_heading_semantics_test.dart test/features/settings/about_callout_layout_test.dart test/features/settings/about_source_layout_test.dart test/features/settings/paired_usage_widget_test.dart`.
  Expected: PASS.
- [ ] **Step 8: Format and analyse.** Run `dart format` on the touched Dart files, then
  `flutter analyze lib/features/settings test/features/settings`. Expected: no new issues.
- [ ] **Step 9: Checkpoint: commit** (only if the user has asked for commits in this session).

---

### Task 3: In-app Privacy Policy

**Files:**
- Create: `apps/mobile/lib/features/settings/presentation/legal_pages.dart` (`PrivacyPolicyPage`)
- Modify: `app_en.arb`, `app_zh.arb` and `app_zh_Hant.arb`, adding `legal*` keys. Do not add them
  to ja/ko/es/fr. Then regenerate.
- Create: `test/features/settings/legal_pages_test.dart`

**Interfaces:**
- Consumes: `SettingsDocumentPage`, `SettingsDocHeading`, `SettingsDocProse` and
  `SettingsDocSection` (Task 1), and `LegalFill` (Task 2).
- Produces: `class PrivacyPolicyPage extends StatelessWidget { const PrivacyPolicyPage({super.key}); }`.
- Produces the shared header keys, which Task 4 reuses:
  - `legalEffective`: `Effective date: {date}`;
  - `legalOperator`: `DJL is provided by {name}, {address}.`

**Page structure.** `SettingsDocumentPage(title: settingsPrivacyPolicy)`. A bold heading comes
first, then `legalEffective(LegalFill.effectiveDate)` and
`legalOperator(LegalFill.operatorName, LegalFill.operatorAddress)`. Then the 12 sections below, each
a `SettingsDocSection(<…Title>, [SettingsDocProse(<…Body>)])`. Write each body as short Markdown
paragraphs and `- ` lists from the drafts in `cloud/docs/legal-drafts/privacy.md`, `PRIVACY.md` and
`docs/remote/architecture.md`. **Write only the claims listed.** Where a body has a placeholder, it
is an ICU argument that gets the `LegalFill` value.

| Section key prefix | Claims (each must appear; nothing else) | Placeholders | Backed by |
|---|---|---|---|
| `legalPrivacyScope` | Covers the DJL desktop app, this phone app, the DJL relay and DJL Cloud. | — | spec Part 1 |
| `legalPrivacyComputer` | (1) Projects, files, task history, terminal output, settings and provider credentials stay on your computer. (2) There are no analytics, usage tracking or crash reporter. (3) Connections the desktop makes by itself: <br>• an install count: random install ID, version, OS, CPU architecture and channel, with Cloudflare seeing the country and briefly the IP; <br>• an update check to Alibaba Cloud OSS and then GitHub; <br>• the relay while Remote is on; <br>• DJL Cloud reachability and status; <br>• provider update checks to npm and Homebrew; <br>• link icons from Google and DuckDuckGo. <br>(4) Connections only when you use a feature: <br>• AI providers; <br>• DJL Cloud models; <br>• voice dictation through ChatGPT transcription with your Codex sign-in; <br>• the usage ring; <br>• MultiPost (to the platforms you signed in to); <br>• plugins; <br>• downloads from Hugging Face and vendors; <br>• the in-app browser. <br>(5) Releases up to 0.5.13 sent usage telemetry to PostHog. It has since been removed. | — | `PRIVACY.md:11-31,33-60` |
| `legalPrivacyRelay` | (1) Phone↔computer messages are end-to-end encrypted, and the relay cannot read them. (2) The relay sees the eight items from Task 2's `aboutRelaySees*` rows. (3) Pairing is protected by a secret the relay never gets. (4) Where the relay runs. | `{hosting}` ← `LegalFill.relayHosting` | `PRIVACY.md:62-80`; `architecture.md:51,89-97` |
| `legalPrivacyNotifications` | The same claims as `aboutNotificationsBody`, plus: for paired computers, notifications go through Apple (APNs) or Google (FCM). | — | `apns.ts`; `fcm.ts`; `RunNotifier.ts` |
| `legalPrivacyCloud` | DJL Cloud processes: <br>• account information (name, email, account IDs, sign-in method; passwords stored only as a hash); <br>• session and device information (device or browser identifiers, user agent, sign-in IP, timestamps); <br>• content (prompts, uploaded files, answers, saved conversations); <br>• usage and billing (credits, subscription status, transaction references), with Stripe handling payment. <br>Prompts and files go to the model provider that answers. | — | `cloud/docs/legal-drafts/privacy.md:5-21` |
| `legalPrivacyReview` | Human review and model training. | `{practice}` ← `LegalFill.humanReviewAndTraining` | draft `privacy.md:23-27`; spec "Decisions" |
| `legalPrivacySharing` | (1) Information is shared with the service providers needed for the features you use. (2) Content shared by link is visible to anyone with the link. (3) Disclosure when required by law. (4) DJL makes no promise about data residency. | `{processors}` ← `subprocessors`, `{countries}` ← `processingCountries` | draft `privacy.md:29-33` |
| `legalPrivacyReports` | The same claims as `aboutReportsBody`. | — | `content_reporter.dart:45-67`; `ContentReportService.ts:54-70` |
| `legalPrivacyRetention` | (1) A deleted Cloud account is disabled and signed out at once, then erased after 30 days, with ledger rows anonymized. (2) Deleted conversations are erased after 30 days. (3) Everything else. | `{retention}` ← `LegalFill.retention` | `cloud/apps/worker/src/jobs.ts:99-132`; draft `privacy.md:35-37` |
| `legalPrivacyChoices` | (1) Turn Remote off in the desktop's Settings → Remote. (2) Reset the trusted phone on the desktop. (3) Delete a Cloud account in Settings → Account. (4) The request process. (5) Contact `support@slcor.com`. | `{process}` ← `LegalFill.privacyRequests` | `PRIVACY.md:43`; `architecture.md:130`; `apps/mobile/lib/features/account/data/account_repository.dart:25` |
| `legalPrivacyChildren` | DJL Cloud is intended for adults aged 18 and over. | — | draft `privacy.md:41-43` |
| `legalPrivacyChanges` | Material changes are communicated where required. Contact `support@slcor.com`. | — | draft `privacy.md:45` |

- [ ] **Step 1: Write the failing tests** in `legal_pages_test.dart`, looping
  `Brightness.values` × `[1.0, 2.2]` at 320×700.
  - `'Privacy Policy shows every section in $brightness/$scale'`: scroll to each of the 12
    `…Title` texts and expect one widget each. Expect `tester.takeException()` to be null.
  - `'Privacy Policy shows each fill-in value verbatim'`: for each of
    `[effectiveDate, operatorName, operatorAddress, relayHosting, humanReviewAndTraining,
    subprocessors, processingCountries, retention, privacyRequests]`, use `scrollUntilVisible` with
    `find.textContaining(value, findRichText: true)` and expect it to find at least one widget. Then
    expect `find.textContaining('{', findRichText: true)` to find nothing.
  - `'Privacy Policy renders in zh-Hans and zh-Hant'`: pump with
    `localizationsDelegates: AppLocalizations.localizationsDelegates`,
    `supportedLocales: AppLocalizations.supportedLocales`, and `locale:` set to
    `AppLanguage.zhHans.locale` and then `AppLanguage.zhHant.locale`. Expect the page to show that
    locale's `legalPrivacyScopeTitle`, and that the two texts differ.
- [ ] **Step 2: Run the tests and check they fail.** Run
  `flutter test test/features/settings/legal_pages_test.dart`. Expected: FAIL, because
  `PrivacyPolicyPage` is undefined.
- [ ] **Step 3: Add the strings.** Add `legalEffective`, `legalOperator` and the 24
  `legalPrivacy*Title/Body` keys to en, with `@` metadata for every placeholder. Add them to zh and
  zh_Hant. Run `flutter gen-l10n`.
- [ ] **Step 4: Build the page.** Implement `PrivacyPolicyPage` in `legal_pages.dart`.
- [ ] **Step 5: Run the tests and check they pass.** Run
  `flutter test test/features/settings/legal_pages_test.dart`. Expected: PASS.
- [ ] **Step 6: Format, analyse, then Checkpoint: commit** (only if the user has asked for commits
  in this session).

---

### Task 4: In-app Terms of Use

**Files:**
- Modify: `apps/mobile/lib/features/settings/presentation/legal_pages.dart` (add `TermsOfUsePage`)
- Modify: the en, zh and zh_Hant arb files, adding `legalTerms*` keys, then regenerate
- Modify: `test/features/settings/legal_pages_test.dart`

**Interfaces:**
- Consumes: `legalEffective` and `legalOperator` (Task 3); `LegalFill` (Task 2).
- Produces: `class TermsOfUsePage extends StatelessWidget { const TermsOfUsePage({super.key}); }`.

**Page structure.** The same header as Privacy, then nine sections. Write them from
`cloud/docs/legal-drafts/terms.md` with only these claims.

| Section key prefix | Claims | Placeholders | Backed by |
|---|---|---|---|
| `legalTermsScope` | These terms cover the desktop app, this phone app, the DJL relay and DJL Cloud. The apps' source code is published under the MIT License. That licence governs the code, and these terms govern the services DJL runs. | — | `LICENSE`; GitHub link in `about_djl_page.dart` |
| `legalTermsAgents` | (1) Agents run on your computer with your own provider accounts, under those providers' terms. (2) They can read and change files and run commands in the projects you open. (3) Review proposals before you approve them. (4) You are responsible for what you ask them to do. | — | `PRIVACY.md:45-47`; `architecture.md:5` (approvals) |
| `legalTermsRelay` | (1) The relay connects your devices and is offered as available. (2) Message size and rate are limited. (3) A session can be revoked to stop abuse. | — | `architecture.md:128,130` |
| `legalTermsAccount` | (1) DJL Cloud requires age 18 or over and legal capacity. (2) Keep your account details accurate and your credentials secure. (3) Report a compromise to `support@slcor.com`. | — | draft `terms.md:5-9` |
| `legalTermsContent` | (1) You keep your rights. (2) You authorize processing to deliver the features. (3) AI answers can be wrong, so review them. (4) DJL gives no professional advice. (5) Don't submit passwords, card or government numbers. (6) Acceptable-use list as in the draft. | — | draft `terms.md:11-17` |
| `legalTermsBilling` | (1) Monthly plans renew until canceled in the billing portal. (2) Price, credits and taxes are shown before checkout. (3) Credits measure Cloud usage and are not money. (4) Deleting an account does not cancel a subscription. | `{billing}` ← `LegalFill.billingTerms` | draft `terms.md:19-25` |
| `legalTermsClosure` | (1) Delete your account in Settings → Account. It is disabled at once and erased after 30 days. (2) Access can be suspended for abuse, fraud, security threats or unpaid charges. | — | `jobs.ts:99-101`; draft `terms.md:27-29` |
| `legalTermsDisputes` | (1) The service is provided as available. (2) Rights that cannot legally be excluded remain. (3) Governing law. (4) Contact support first. | `{law}` ← `LegalFill.governingLaw` | draft `terms.md:31-35` |
| `legalTermsChanges` | Changes are communicated as required. Contact `support@slcor.com`. | — | draft `terms.md:37` |

- [ ] **Step 1: Add the failing tests** to `legal_pages_test.dart`:
  - `'Terms of Use shows every section in $brightness/$scale'`: the nine titles, and no exception.
  - `'Terms of Use shows each fill-in value verbatim'`: `[effectiveDate, operatorName,
    operatorAddress, billingTerms, governingLaw]` are found, and no `{` remains.
  - A zh-Hans/zh-Hant render case, as in Task 3.
- [ ] **Step 2: Run the tests and check they fail.** Run
  `flutter test test/features/settings/legal_pages_test.dart`. Expected: FAIL, because
  `TermsOfUsePage` is undefined.
- [ ] **Step 3: Build the page.** Add the 18 `legalTerms*` keys to en, zh and zh_Hant, with
  metadata for `billing` and `law`. Run `flutter gen-l10n`, then implement `TermsOfUsePage`.
- [ ] **Step 4: Run the tests and check they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Format, analyse, then Checkpoint: commit** (only if the user has asked for commits
  in this session).

---

### Task 5: Support page and About card wiring

**Files:**
- Create: `apps/mobile/lib/features/settings/presentation/support_page.dart`
- Modify: `apps/mobile/lib/features/settings/presentation/about_djl_page.dart:12-15` (delete
  `_support`, `_privacy` and `_terms`; keep `_source`) and `:31-67` (`LocalAboutCard`)
- Modify:
  - en, zh and zh_Hant arb files: `support*` keys;
  - all seven: the `settingsChatSupport` value.
- Create: `test/features/settings/support_page_test.dart` and `about_card_test.dart`
- Unchanged, must pass: `test/features/settings/local_settings_root_test.dart` (it finds
  `'How DJL Works'`)

**Interfaces:**
- Consumes: `SettingsDocumentPage`, `SettingsLinkLauncher`, `launchSettingsLink` and
  `openSettingsLink` (Task 1); `PrivacyPolicyPage` and `TermsOfUsePage` (Tasks 3–4);
  `SettingsGroup` and `SettingsLinkRow` (`settings_group.dart:47,241`).
- Produces:
  - `const supportEmail = 'support@slcor.com';`
  - `final supportMailUri = Uri(scheme: 'mailto', path: supportEmail);`
  - `final supportIssuesUri = Uri.parse('https://github.com/Anthonysu798/DJL/issues');`
  - `final supportSecurityUri = Uri.parse('https://github.com/Anthonysu798/DJL/security/advisories/new');`
    (from `SECURITY.md:5`)
  - `class SupportPage extends StatelessWidget { const SupportPage({super.key, this.launch =
    launchSettingsLink}); final SettingsLinkLauncher launch; }`

**Content.** `SettingsDocumentPage(title: settingsChatSupport)`. It shows `supportIntro` as prose,
then one `SettingsGroup` with three `SettingsLinkRow`s:

| Row | Title key (en) | Subtitle | Action |
|---|---|---|---|
| Email | `supportEmailTitle`: `Email support` | `supportEmail` (a literal) | `launch(supportMailUri)`. If it returns false, `Clipboard.setData(ClipboardData(text: supportEmail))` and a snackbar `supportEmailCopied`: `No mail app opened. The address support@slcor.com is copied.` |
| GitHub | `supportIssuesTitle`: `Report a problem on GitHub` | `supportIssuesSubtitle`: `Issues are public. Leave out private details.` | `openSettingsLink(context, supportIssuesUri, launch: launch)` |
| Security | `supportSecurityTitle`: `Report a security issue privately` | `supportSecuritySubtitle`: `GitHub private vulnerability reporting` | `openSettingsLink(context, supportSecurityUri, launch: launch)` |

The `supportIntro` value is `For help with DJL, email us or open an issue on GitHub. Report security
problems privately, never in a public issue.` (from `SECURITY.md:3-5`). Use these icons:
`DjlIcons.mail`, the GitHub SVG `assets/icons/command/GitHub_Invertocat_Black.svg`, and
`DjlIcons.shieldCheck`.

**The `LocalAboutCard` rows**, in today's order, all push in-app pages with `MaterialPageRoute`:

| Row | Pushes |
|---|---|
| `settingsHowDjlWorks` | `AboutDjlPage` |
| `settingsChatSupport` | `SupportPage()`, with the icon changed to `DjlIcons.mail` |
| `settingsPrivacyPolicy` | `PrivacyPolicyPage` |
| `settingsTermsOfUse` | `TermsOfUsePage` |

**The `settingsChatSupport` label** changes because there is no chat. The new values:

| Locale | Value |
|---|---|
| en | `Contact & Support` |
| ja | `お問い合わせとサポート` |
| ko | `문의 및 지원` |
| es | `Contacto y soporte` |
| fr | `Contact et assistance` |
| zh, zh_Hant | unchanged (`交流与支持` / `交流與支援`) |

- [ ] **Step 1: Write the failing tests.**
  - In `support_page_test.dart`, with a fake launcher that records URIs and returns a configurable
    bool, looping `Brightness.values` × `[1.0, 2.2]`:
    - `'Support rows open email, GitHub issues and private security reporting'`: tapping the three
      rows records `[supportMailUri, supportIssuesUri, supportSecurityUri]`, which equal
      `mailto:support@slcor.com`,
      `https://github.com/Anthonysu798/DJL/issues` and
      `https://github.com/Anthonysu798/DJL/security/advisories/new`.
    - `'a phone with no mail app copies the address'`: the launcher returns false for `mailto`.
      Intercept `SystemChannels.platform` and expect `Clipboard.setData` with
      `{'text': 'support@slcor.com'}`. Expect `find.text(en.supportEmailCopied)` to find one widget.
    - `'a failed web link shows the link error'`: the launcher returns false for `https`. Expect
      `find.text(en.settingsLinkFailed)`.
  - In `about_card_test.dart`, pump `LocalAboutCard` in a `Scaffold`:
    - `'About rows open the in-app pages'`: tapping each row in turn finds `AboutDjlPage`,
      `SupportPage`, `PrivacyPolicyPage` and `TermsOfUsePage`, popping after each one.
    - `'About card no longer links to slcor.com'`: a source check.
      `File('lib/features/settings/presentation/about_djl_page.dart').readAsStringSync()` must not
      contain `slcor.com`.
- [ ] **Step 2: Run the tests and check they fail.** Run
  `flutter test test/features/settings/support_page_test.dart test/features/settings/about_card_test.dart`.
  Expected: FAIL, because `SupportPage` is undefined.
- [ ] **Step 3: Build it.** Add the `support*` keys to en, zh and zh_Hant, and the
  `settingsChatSupport` values to all seven. Run `flutter gen-l10n`. Implement `support_page.dart`
  and rewire `LocalAboutCard`.
- [ ] **Step 4: Run the tests and check they pass.** Run those tests and
  `flutter test test/features/settings/local_settings_root_test.dart`. Expected: PASS.
- [ ] **Step 5: Format, analyse, then Checkpoint: commit** (only if the user has asked for commits
  in this session).

---

### Task 6: Precise encryption wording, locale fallback and release checklist

**Files:**
- Modify the three keys below:
  - in `app_en.arb`, `app_zh.arb` and `app_zh_Hant.arb`, new values;
  - in `app_ja.arb`, `app_ko.arb`, `app_es.arb` and `app_fr.arb`, delete them. Then regenerate.
- Unchanged in Dart: `about_djl_page.dart` (`settingsAboutFooter`), `host_controls.dart:113`
  (`hostConnectedFooter`), `desktop_conversation_view.dart:177` (`chatUiEncryptedCaption`, only in
  `DesktopConversationHero`, which only `desktop_chat_page.dart:2194` mounts: paired chats).
- Modify:
  - `test/features/desktop_conversation_fidelity_test.dart:95,282`: change the literal;
  - `test/features/cloud_empty_fidelity_test.dart`: add a test.
- Create: `test/l10n/about_locale_fallback_test.dart`
- Modify: `docs/mobile-store-submission.md`: line 27 ("Policy links"), and a new item under "What
  only you can supply".

**The wording.** These are the exact English values from the spec's "Encryption wording" decision.

| Key | en | zh-Hans | zh-Hant |
|---|---|---|---|
| `settingsAboutFooter` | `Chats with your paired computer are end-to-end encrypted. DJL Cloud chats are encrypted in transit and stored on DJL servers.` | `与已配对电脑之间的对话采用端到端加密。DJL Cloud 对话在传输中加密，并存储在 DJL 服务器上。` | `與已配對電腦之間的對話採用端對端加密。DJL Cloud 對話在傳輸中加密，並儲存在 DJL 伺服器上。` |
| `hostConnectedFooter` | `Your chats reach DJL on your computer through the DJL relay, end-to-end encrypted. The relay cannot read them.` | `你的对话经由 DJL 中继发送到电脑上的 DJL，全程端到端加密，中继无法读取。` | `你的對話經由 DJL 中繼傳送到電腦上的 DJL，全程端對端加密，中繼無法讀取。` |
| `chatUiEncryptedCaption` | `Chats with your computer are end-to-end encrypted` | `与电脑之间的对话已端到端加密` | `與電腦之間的對話已端對端加密` |

The old `hostConnectedFooter` said chats "go straight" to the computer, which is false: they go
through the relay (`remote_transport.dart:103`).

- [ ] **Step 1: Write the failing tests.** In `test/l10n/about_locale_fallback_test.dart`, with
  `en = lookupAppLocalizations(const Locale('en'))`:
  - `'the encryption wording is precise'`: assert the three en values above exactly.
  - `'ja, ko, es-419 and fr show the English About, legal and support text'`: for each of
    `AppLanguage.ja`, `ko`, `es419` and `fr`, expect these getters to equal en's:
    - `aboutIntro`, `aboutRelayIntro` and `aboutCloudBody`;
    - `legalPrivacyScopeBody` and `legalTermsBillingBody(LegalFill.billingTerms)`;
    - `supportIntro`;
    - `settingsAboutFooter`, `hostConnectedFooter` and `chatUiEncryptedCaption`.
  - `'zh-Hans and zh-Hant have their own text'`: for the same getters,
    `zh != en` and `zhHant != zh`.
  - `'no stale or partial About keys in the arb files'`: read each `lib/l10n/app_*.arb` with
    `jsonDecode(File(...).readAsStringSync())`.
    - **(a)** No file contains `settingsAboutIntro`, `settingsAboutStep1`,
      `settingsAboutAppServerIntro`, `settingsAboutGitIntro`, `settingsAboutResilience`,
      `settingsAboutDesktopRollout` or `settingsAboutRouteLabel`.
    - **(b)** `app_ja/ko/es/fr.arb` contain no key starting with `about`, `legal` or `support`, and
      none of the three encryption keys.
    - **(c)** Every key starting with `about`, `legal` or `support` in `app_zh.arb` is also in
      `app_zh_Hant.arb` and `app_en.arb`, and the other way round.
  - In `cloud_empty_fidelity_test.dart`, add
    `'Cloud chat never claims end-to-end encryption'`. Call `showEmpty(tester)` and expect both
    `find.text(en.chatUiEncryptedCaption)` and
    `find.textContaining('end-to-end', findRichText: true)` to find nothing.
- [ ] **Step 2: Run the tests and check they fail.** Run
  `flutter test test/l10n/about_locale_fallback_test.dart test/features/cloud_empty_fidelity_test.dart`.
  Expected: FAIL. The wording differs, and ja still has the encryption keys. The Cloud case may
  already pass, which proves today's structure. It stays as a guard.
- [ ] **Step 3: Update the strings.** Change the values in en, zh and zh_Hant. Delete the three keys
  from ja, ko, es and fr. Run `flutter gen-l10n`.
- [ ] **Step 4: Update the old tests.** In `desktop_conversation_fidelity_test.dart:95,282`, replace
  `'Chats are End-to-end encrypted'` with `'Chats with your computer are end-to-end encrypted'`.
- [ ] **Step 5: Update the store checklist.**
  - `docs/mobile-store-submission.md:27`: the row becomes "Privacy Policy, Terms of Use and
    Support are in-app pages under Settings → About. The welcome screen and Cloud settings still
    use DJL Cloud's policy URLs when sign-in is on."
  - Add item 8 under "What only you can supply": "**Legal placeholders.** Fill every constant in
    `apps/mobile/lib/features/settings/domain/legal_fill.dart` (`grep -rn "TO FILL"
    apps/mobile/lib`) before an App Store or Play submission. An unfilled page shows the marker."
- [ ] **Step 6: Run the tests and check they pass.** Run
  `flutter test test/l10n/about_locale_fallback_test.dart test/l10n/locales_test.dart test/l10n/chinese_smoke_test.dart test/features/cloud_empty_fidelity_test.dart test/features/desktop_conversation_fidelity_test.dart test/features/host/host_widget_test.dart`.
  Expected: PASS.
- [ ] **Step 7: Format, analyse, then Checkpoint: commit** (only if the user has asked for commits
  in this session).

---

### Task 7: Full suite and simulator verification

**Files:** none changed. Verification only.

- [ ] **Step 1: Analyse.** Run `flutter analyze` from `apps/mobile`. Expected: no new issues
  compared with the branch baseline.
- [ ] **Step 2: Run the full mobile suite.** Run `flutter test` from `apps/mobile` and count the
  failures. Expected: at most 31, all in `test/live/*` and `test/core/remote_transport_test.dart`.
  List any other failure and fix it before going on.
- [ ] **Step 3: Check the generated files.** Run `git diff --stat -- apps/mobile/lib/l10n`.
  Expected: the seven arb files and the regenerated `app_localizations*.dart` files only.
- [ ] **Step 4: Build for the simulator.** From `apps/mobile/ios`, run
  `xcodebuild -workspace Runner.xcworkspace -scheme Runner -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- -derivedDataPath ../build/ios-sim build`.
  Expected: `** BUILD SUCCEEDED **`.
- [ ] **Step 5: Launch the app.** Open the iOS simulator tool (`attach`), then `launch` with
  `app_path` set to the absolute path of
  `apps/mobile/build/ios-sim/Build/Products/Debug-iphonesimulator/Runner.app`.
- [ ] **Step 6: Check each page in light mode.**
  - **Settings → About:** the footer shows the two-sentence wording.
  - **How DJL Works:** the four-hop route, the relay list, the `[TO FILL: relay hosting …]` marker,
    and the copyright line in the footer.
  - **Contact & Support:** the three rows. Email opens Mail or shows the copied snackbar.
  - **Privacy Policy and Terms of Use:** the visible `[TO FILL: …]` markers. Take a `screenshot` of
    each page.
- [ ] **Step 7: Repeat in dark mode.** Run `set_appearance` dark and repeat Step 6. Glass and text
  must stay readable, with no clipped text.
- [ ] **Step 8: Check Chinese.** Switch the app language to 简体中文, then 繁體中文, in Settings.
  Open How DJL Works and Privacy Policy, and confirm the text is Chinese and differs between the
  two. If a paired computer is available, open a new chat and confirm the hero caption reads
  `与电脑之间的对话已端到端加密`.
- [ ] **Step 9: Report.** Report the commands you ran and the screenshots you took as evidence. Do
  not claim a check you did not observe.

---

## Self-review notes

- **Spec coverage, Part 1:**
  - "What DJL is" and "Route": `aboutIntro` and `aboutRoute*`.
  - Pairing, Encryption, What the relay can see, Where the relay runs (`LegalFill.relayHosting`),
    Notifications, DJL Cloud, Reports, On the phone, and Groups and guests: Task 2.
  - Open source and copyright: the Task 2 footer. The removed git list and Codex route: Task 2.
  - Privacy and Terms with markers: Tasks 3 and 4.
  - Support: Task 5. The marker in the release checklist: Task 6.
  - Encryption wording on the footer, `hostConnectedFooter` and the caption only on paired chats:
    Task 6.
  - Locales: Tasks 2–6 and the Task 6 tests. The simulator check, light and dark: Task 7.
- **Where the code differs from the spec:**
  - DJL Cloud sign-in also offers email, not only Apple or Google
    (`auth_welcome_page.dart:253`). The text says "Apple, Google or email".
  - Reporting also sends answers from the paired computer, without an account. The text says so.
  - The relay also uses FCM, and `docs/remote/architecture.md` named only APNs and Cloudflare.
    Task 2 fixes the doc.
