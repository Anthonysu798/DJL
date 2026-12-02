# Desktop UI Polish (tabs, composer, window glass, sidebar border) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Five desktop UI changes in one PR: sidebar routes stop opening workspace tabs, the new-chat composer takes the reference layout, Appearance gets whole-window Opacity / Blur / Sidebar only controls (defaults 90% / 64 / off, contrast 0), and the left sidebar gets a 1px grey outline.

**Architecture:** Tabs and the sidebar outline are local edits (`DesktopWorkspaceTabs`, `index.css`). The composer reuses the existing empty-landing controls but moves them into a tray above the input card, the layout upstream Synara ships. The window glass is ported from upstream Synara (`git show upstream/main:<path>`; there is no merge base after the 2026-11-22 history rewrite, so port by hand and rename `synara` to `djl`). The port has three parts: theme state and CSS variables (web), a macOS Node-API addon for the desktop blur radius (desktop), and the settings rows.

**Tech Stack:** React 19 + TanStack Router, Tailwind v4 + `apps/web/src/index.css`, Electron main/preload, Objective-C Node-API addon, Vitest (unit + browser), i18next (7 locales).

**Spec:** The user's request of 2026-12-02 and its 8 screenshots (not committed: they show private project names). What the screenshots show is written out under "Reference" below.

## Global Constraints

- One branch, one PR, merged with `--squash --admin` (repo rule: `gh` needs `--repo Anthonysu798/DJL`).
- No `Co-Authored-By: Claude` or "Generated with Claude Code" lines in commits or the PR body.
- Never run root `bun fmt`. Format only the files you touch.
- Every new string goes into all 7 locales in `apps/web/src/i18n/locales/` (`en`, `es-419`, `fr`, `ja`, `ko`, `zh-Hans`, `zh-Hant`).
- Product copy says DJL, never Synara. Do not copy "Do anything in Synara". Keep the DJL placeholder "What do you want DJL to help you with?".
- Window glass is macOS only. Windows/Linux stay solid and must not show the Opacity/Blur/Sidebar-only rows.
- Translucency defaults, per light and dark variant: `opacity: 90`, `blur: 64`, `sidebarOnly: false`. Default theme contrast: `0` (both variants).
- Any new packaging check must also run in the `package-smoke` job of `.github/workflows/desktop-ci.yml` (CLAUDE.md hard rule 5). Architecture greps use `file -b` (rule 6).

## Reference (what the screenshots show)

- **Tabs (img 2):** clicking the rail icons (Settings, Multi agents, Social, Workspaces, Plugins, Automations) adds one tab each. After the change, only chats get tabs.
- **Composer target (img 3):** a rounded tray (about 24px radius, 1px hairline, faint grey fill). It has a **header strip** on top: `[folder icon] Project ▾` and `[branch icon] From main ▾` on the left; `[bubble icon] Temporary` and `Worktree [checkbox]` on the right. Below that sits the **input card** inset about 4px (radius = tray radius − 4px), with attachment tiles, the placeholder, and a footer: `[+ in a soft circle] [shield] Full access ▾` (orange), then on the right `[provider logo] Opus 5.5 High ▾`, `[mic in a soft circle]`, `[send: white circle, black arrow]`.
- **Composer today (img 4/5):** the input card with `+ … ○ Opus 5.5 High ▾ mic send`. A tray *below* it holds `Work in a project` and `Bypass permissions ▾`.
- **Appearance target (img 6):** per theme card, rows `Window [Solid | Translucent]`, `Sidebar only [switch]`, `Opacity [slider] 90%`, `Blur [Auto] [slider] 64`, `Contrast [slider] 0`.
- **Sidebar target (img 8):** the sidebar panel next to the icon rail has a 1px grey hairline on its top, left and bottom edges, rounded top-left and bottom-left corners (about 16px), and a 1px divider on the right between the sidebar and the content. The icon rail has no outline. Today (img 7) the panel has no visible edge except a faint right seam.

## Decisions made for you (reversible; flagged in the PR body)

1. **Which routes get tabs:** only real chat threads, the existing `isOnChatTabRoute` predicate in `Sidebar.tsx`. Settings, Multi agents, Social, Kanban/Workspaces, Plugins, Automations and Workspace never add a tab. On those pages, existing chat tabs stay visible with none highlighted, and no placeholder tab is drawn.
2. **"This computer" picker is left out.** Upstream's picker sits on a multi-computer hosts system that DJL does not have. Porting that is its own project. The header strip starts with the project picker.
3. **The tray appears only while the header strip has content** (the new-chat screen). Started chats keep today's single card, so sending the first message removes the header and the tray together.
4. **Contrast 0 is a new default, not a migration.** Saved themes keep their stored contrast. "Reset to default" applies 0. Translucency is new state, so every user gets 90 / 64 / off automatically.
5. **Blur "Auto"** means native macOS vibrancy (`blur: null`). Moving the slider sets a custom radius from 1 to 64 through the addon. If the addon fails to load or macOS refuses the private call, the window falls back to vibrancy. Opacity keeps working, since it is plain CSS.

## Review Focus

1. **Clicking a chat tab while on Settings** should go to that chat and highlight its tab. The Task 1 browser test covers this.
2. **Closing a tab while on a route page** removes the tab without navigating. Task 1 test.
3. **Non-git project on the new-chat screen:** the header shows the project picker and Temporary, with no branch and no Worktree checkbox. Task 3 browser test.
4. **Windows or a browser (web mode):** no glass rows in Appearance, and no `setWindowMaterial` IPC call. Task 6 browser test.
5. **Sidebar collapsed (⌘B) or in the light theme:** the outline is hidden when collapsed and readable in light. Task 2 visual check plus CSS test.

---

### Task 1: Only chat threads open workspace tabs

**Files:**
- Modify: `apps/web/src/components/DesktopWorkspaceTabs.tsx` (effect at ~L86-123, `displayedTabs` ~L129-140)
- Modify: `apps/web/src/components/DesktopShellChrome.tsx` (props + pass-through ~L19-55)
- Modify: `apps/web/src/components/Sidebar.tsx` (~L6730, pass `isOnChatTabRoute`)
- Test: `apps/web/src/components/DesktopWorkspaceTabs.browser.tsx`

**Interfaces:**
- Produces: `DesktopWorkspaceTabs` prop `opensTab: boolean` (required). `DesktopShellChrome` prop `titleOpensTab: boolean` (required).

- [ ] **Step 1: Write the failing browser test** `"route pages never open tabs and leave chat tabs unhighlighted"`. Routes `/chat-a`, `/settings`, `/plugins`. Render with `opensTab={pathname.startsWith("/chat-")}`. Navigate `/chat-a` → `/settings` → `/plugins`. Assert `.djl-desktop-tab` count is 1, its text is the chat title, and no tab has `data-active="true"`. Click the chat tab and assert the location is `/chat-a` and the tab has `data-active="true"`. Add `"closing a tab on a route page does not navigate"`: on `/settings`, close the chat tab and assert the location stays `/settings`, 0 tabs, and `onNewChat` was not called.
- [ ] **Step 2: Run** `cd apps/web && bunx vitest run --config vitest.browser.config.ts src/components/DesktopWorkspaceTabs.browser.tsx`. Expected: the new tests FAIL (2 tabs: Settings and Plugins appear). Update the existing tests to pass `opensTab` so they still compile.
- [ ] **Step 3: Implement.** In the effect, after the `/` early return, keep `activePathRef` updated and `return` when `!props.opensTab`, before `setTabs`. Gate the single-tab fallback in `displayedTabs` on `props.opensTab`. Add `opensTab` to the effect deps. Thread `titleOpensTab` through `DesktopShellChrome`. Sidebar passes `titleOpensTab={isOnChatTabRoute}`.
- [ ] **Step 4: Run the test from Step 2.** Expected: PASS. Then run `cd apps/web && bun run typecheck`. Expected: no errors.
- [ ] **Step 5: Commit** `git commit -m "Tabs open only for chats, not sidebar routes"`

### Task 2: 1px grey outline on the left sidebar

**Files:**
- Modify: `apps/web/src/index.css` (`.djl-desktop-shell` block ~L3321-3370)
- Test: `apps/web/src/index.css.test.ts`

**Interfaces:**
- Produces: CSS custom property `--djl-sidebar-hairline` on `.djl-desktop-shell`.

- [ ] **Step 1: Write the failing CSS test** `"desktop sidebar panel draws a 1px hairline"`. Read `index.css` and assert that the rule for `.djl-desktop-shell > [data-slot="sidebar"] > [data-slot="sidebar-container"] > [data-slot="sidebar-inner"]` contains `border: 1px solid var(--djl-sidebar-hairline)` and `border-right-width: 0`. Assert `--djl-sidebar-hairline:` is defined with `color-mix(in srgb, var(--foreground)`. Assert the `.djl-desktop-shell .chat-content-card::before` rule references `var(--djl-sidebar-hairline)`.
- [ ] **Step 2: Run** `cd apps/web && bunx vitest run src/index.css.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Define `--djl-sidebar-hairline: color-mix(in srgb, var(--foreground) 10%, transparent)` on `.djl-desktop-shell`. Give `sidebar-inner` the border, keeping its existing `border-radius: 16px 0 0 16px`. Draw the right edge with the content card's existing 1px left seam (`.chat-content-card::before`), recolored to the same hairline, so the line is never doubled. When the sidebar is collapsed (`[data-state="collapsed"]`), set the outline to `border-color: transparent`. Settings uses the same sidebar slot, so it gets the outline from the same rule; confirm this in Step 4.
- [ ] **Step 4: Run the test (PASS), then check visually.** Run the desktop dev app (memory recipe "Second dev Electron from a worktree": `build:desktop`, copy Electron dist + `path.txt`, `SYNARA_PORT_OFFSET`, separate user-data dir) and screenshot the home sidebar, the Settings sidebar, the collapsed sidebar, and the light theme. Compare against the reference: line on the top, left and bottom edges, 16px left corners, right divider, no line around the icon rail.
- [ ] **Step 5: Commit** `git commit -m "Outline the desktop sidebar with a 1px hairline"`

### Task 3: Composer in the reference layout (header strip in a tray above the input)

**Files:**
- Modify: `apps/web/src/components/ChatView.tsx`: `renderComposerLeadingControls` (~L11295), `emptyLandingControls` (~L11371-11455), the composer `<form>` (~L11600-12110; the tray currently renders after `</form>` at ~L12109)
- Modify: `apps/web/src/components/BranchToolbar.tsx` (props ~L119-135, env picker render ~L462+)
- Modify: `apps/web/src/components/chat/composerPickerStyles.ts` (shell/surface class names ~L132-153)
- Modify: `apps/web/src/index.css` (composer shell rules)
- Modify: `apps/web/src/components/chat/ComposerExtrasMenu.tsx`, `ComposerVoiceButton.tsx` (soft circle triggers), plus the send button in `ChatView.tsx`
- Test: `apps/web/src/components/ChatView.browser.tsx`

**Interfaces:**
- Produces: `BranchToolbarProps.showEnvironmentPicker?: boolean` (default `true`). DOM hooks `data-composer-tray=""` on the input shell when the header strip renders, and `data-composer-header=""` on the strip.
- Port reference: upstream `ChatView.tsx` `emptyLandingControls` and the tray placement (`git show upstream/main:apps/web/src/components/ChatView.tsx`, ~L6085-6200 and ~L6640-6660). Upstream tray CSS is in `upstream/main:apps/web/src/index.css` ~L3335-3378 (`--composer-tray-tone`, `--composer-tray-border`, `--composer-tray-radius`, `.chat-composer-shell[data-composer-tray]`).

- [ ] **Step 1: Write the failing browser tests** in `ChatView.browser.tsx`, using the existing new-draft fixtures:
  - `"new chat in a git project shows the header strip above the input"`: assert `[data-composer-header]` comes before `[data-chat-composer-surface]` in document order inside `[data-composer-tray]`. Inside the header, assert text in order: project name, `From main`, `Temporary`, `Worktree`. Assert the Worktree control has `role="checkbox"` and `aria-checked="false"`, and clicking it sets `aria-checked="true"`. Assert no element with the old below-tray class (`-mt-5 … pt-6`) exists after the form.
  - `"permissions control sits in the input footer next to +"`: assert the runtime-mode trigger (`Bypass permissions` / `Full access`) is a descendant of `[data-chat-composer-surface]`, not of `[data-composer-header]`.
  - `"non-git project header has no branch or worktree"`: header contains the project name and `Temporary`, but not `From` and not `Worktree`.
  - `"home new chat shows Work in a project in the header"`: header contains `Work in a project`.
  - `"started chat has no tray"`: after a send, `[data-composer-tray]` and `[data-composer-header]` are absent.
- [ ] **Step 2: Run** `cd apps/web && bunx vitest run --config vitest.browser.config.ts src/components/ChatView.browser.tsx -t "header strip|input footer|non-git|Work in a project|started chat"`. Expected: FAIL.
- [ ] **Step 3: Implement the structure.**
  - Render `emptyLandingControls` as the first child inside the input shell (the `COMPOSER_INPUT_SHELL_CLASS_NAME` div), before the surface. Delete the render after `</form>`. Mark the shell `data-composer-tray=""` only when `showEmptyLandingControls`.
  - Header strip order: `ProjectPicker` (ghost trigger, folder icon), then `BranchToolbar` with `showEnvironmentPicker={false}` and the branch label `workspace.branch.fromNamed` ("From {{branch}}"), then a spacer, `Temporary`, and a `Worktree` checkbox button. The checkbox renders only for git projects or when `envMode === "worktree"`. It toggles `onEnvModeChange(envMode === "worktree" ? "local" : "worktree")`, following upstream.
  - Remove `RuntimeUsageControls` from the strip. Call `renderComposerLeadingControls` with permissions on the new-chat screen too, so `+` and permissions sit together in the footer.
  - Keep the "reserve the branch slot" fade so picking a project does not resize the strip. Keep `data-onboarding-target="project-mode"` on the project picker.
  - Re-anchor the mascot (`ChatEmptyStateHero` / dragon) to the tray's top-right edge.
- [ ] **Step 4: Implement the look.** Port the upstream tray tokens: tray radius = composer radius + 4px + 1px, padding 4px, 1px `--composer-tray-border`, `--composer-tray-tone` fill (dark: foreground 4% over background; light: 2%). The header strip is min 32px tall, uses the existing toolbar text size and the secondary foreground color, with 6px gaps. In the footer, `+` and mic become 32px soft-filled circles (`--glass-control-fill`; hover `--glass-control-fill-hover`). The send button is a 32px circle: `--foreground` fill with `--background` arrow when enabled, and today's muted fill when empty. Pressed state `active:scale-[0.96]`. Transitions name exact properties (no `transition: all`). Hit areas are at least 32px visible and 40px via pseudo-element. Check that the radii nest (outer = inner + 4px).
- [ ] **Step 5: Run the Step 2 tests (PASS)**, then `cd apps/web && bunx vitest run src/components/composerFooterLayout.test.ts` and `bun run typecheck`. Then screenshot the new-chat screen (Code and Work modes, git project, non-git project, home), dark and light, at 900px and 1440px window widths. Put each next to the reference (img 3) and fix any drift in spacing, radius, colors or order before moving on.
- [ ] **Step 6: Commit** `git commit -m "New-chat composer: project, branch, Temporary and Worktree in a tray above the input"`

### Task 4: Theme state for whole-window glass (defaults 90 / 64 / off, contrast 0)

**Files:**
- Modify: `apps/web/src/theme/theme.logic.ts`
- Modify: `packages/contracts/src/ipc.ts` (types and constants only)
- Test: `apps/web/src/theme/theme.logic.test.ts`

**Interfaces:**
- Produces in `@djl/contracts`: `DESKTOP_WINDOW_BLUR_RADIUS_MIN = 1`, `DESKTOP_WINDOW_BLUR_RADIUS_MAX = 64`, `interface DesktopWindowMaterial { material: "opaque" | "translucent"; blurRadius: number }`, `type DesktopWindowTranslucency = "native"`. `DesktopBridge` gains `setWindowMaterial?: (input: DesktopWindowMaterial) => Promise<boolean>` and `windowTranslucency?: DesktopWindowTranslucency`.
- Produces in `theme.logic.ts`: `interface WindowTranslucency { opacity: number; blur: number | null; sidebarOnly: boolean }`; `type WindowTranslucencyScope = "none" | "sidebar" | "window"`; `ThemeState.translucency: Record<ThemeVariant, WindowTranslucency>`; `DEFAULT_WINDOW_TRANSLUCENCY_BY_VARIANT`; `WINDOW_TRANSLUCENCY_OPACITY_MIN = 15`; `normalizeWindowTranslucency(value: unknown, variant: ThemeVariant): WindowTranslucency`; `setWindowTranslucency(state: ThemeState, variant: ThemeVariant, patch: Partial<WindowTranslucency>): ThemeState`; `buildThemeCssVariables(pack, variant, options?: { windowTranslucency?: DesktopWindowTranslucency | null; translucency?: WindowTranslucency })` returning `{ material, translucencyScope, variables }`.
- Port reference: `git show upstream/main:apps/web/src/theme/theme.logic.ts` (L50-66, L270-345, L419-447, L755-783, L826-990).

- [ ] **Step 1: Write failing unit tests:**
  - `normalizeThemeState({})` gives `translucency.dark` and `translucency.light` both equal to `{ opacity: 90, blur: 64, sidebarOnly: false }`.
  - `DEFAULT_THEME_STATE.chromeThemes.dark.contrast` and `.light.contrast` are both `0`.
  - `normalizeWindowTranslucency({ opacity: 3, blur: 500, sidebarOnly: "x" }, "dark")` gives `{ opacity: 15, blur: 64, sidebarOnly: false }`. `blur: null` is kept as `null`.
  - `resetThemeVariant` restores the defaults for that variant's translucency.
  - `buildThemeCssVariables` with `windowTranslucency: "native"`, `opaqueWindows: false`, opacity 90, `sidebarOnly: false` gives `translucencyScope === "window"`, `--app-content-surface: transparent`, `--app-settings-surface: transparent`, and a `--app-window-background` containing `90%`. With `sidebarOnly: true` the scope is `"sidebar"` and the content surface is opaque. With `windowTranslucency: null` the material is `"opaque"` and the scope is `"none"`.
  - A stored state without `translucency` (today's localStorage shape) parses with the defaults, and its saved contrast is kept.
- [ ] **Step 2: Run** `cd apps/web && bunx vitest run src/theme/theme.logic.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** by porting the upstream pieces named above. Material becomes translucent from `options.windowTranslucency != null && !opaqueWindows`, replacing today's `electron && isMac` check. The default DJL theme keeps the codex seed but overrides `contrast: 0` in `DEFAULT_THEME_STATE` and `DEFAULT_CHROME_THEME_BY_VARIANT`. Do not edit `theme.seed.generated.ts`. Leave out upstream's Hyprland `"compositor"` path and `systemUiFont` (DJL has neither).
- [ ] **Step 4: Run the tests (PASS)** plus `bun run typecheck` in `apps/web` and `packages/contracts`.
- [ ] **Step 5: Commit** `git commit -m "Theme state: whole-window translucency with 90% opacity, 64 blur, contrast 0 defaults"`

### Task 5: macOS desktop blur (native addon, IPC, packaging, CI)

**Files:**
- Create: `apps/desktop/native/window-material/WindowMaterial.m` (port of the 105-line upstream file)
- Create: `apps/desktop/scripts/build-window-material-addon.mjs` (port; output `djl-window-material.node`)
- Create: `apps/desktop/src/windowMaterial.ts`, `apps/desktop/src/windowMaterial.test.ts` (port; drop the Hyprland functions)
- Modify: `apps/desktop/src/ipcChannels.ts` (`setWindowMaterial: "desktop:set-window-material"`), `apps/desktop/src/preload.ts` (`setWindowMaterial`, `windowTranslucency: "native"` on darwin), `apps/desktop/src/desktopMain.ts` (`getWindowMaterialOptions` ~L4714, the IPC handler, and addon path resolution: `process.resourcesPath/../Frameworks/djl-window-material.node` when packaged, `native/window-material/build/<arch>/…` in dev)
- Modify: `apps/desktop/scripts/dev-electron.mjs`, `start-electron.mjs` (build the addon before launch, as upstream does), `apps/desktop/.gitignore` (`native/window-material/build/`)
- Modify: `scripts/build-desktop-artifact.ts` (~L817-881: build per arch and add an `extraFiles` entry to `Frameworks/djl-window-material.node`, beside the AppSnap helper)
- Modify: `.github/workflows/desktop-ci.yml` `package-smoke` (~L354-385)

**Interfaces:**
- Consumes: Task 4 contract types.
- Produces: `createWindowMaterialApplier(window, loadAddon): (input: DesktopWindowMaterial) => boolean` and `parseDesktopWindowMaterial(raw: unknown): DesktopWindowMaterial | null`. IPC `desktop:set-window-material` resolves to `true` when the custom blur applied and `false` when it fell back to vibrancy.

- [ ] **Step 1: Port `windowMaterial.test.ts`.** Tests: `parseDesktopWindowMaterial` clamps `blurRadius` to 1-64 for translucent and 0-64 for opaque, and rejects bad input. The applier calls `setVibrancy("under-window")` for opaque and for addon failure, and calls `addon.setBackgroundBlurRadius(handle, 64)` and returns `true` for `{ material: "translucent", blurRadius: 64 }`. A missing addon returns `false` without throwing.
- [ ] **Step 2: Run** `cd apps/desktop && bunx vitest run src/windowMaterial.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the port and wire the IPC handler, preload bridge and main-process addon loading.
- [ ] **Step 4: Packaging and CI.** In `package-smoke` (mac matrix), add a step that runs `node apps/desktop/scripts/build-window-material-addon.mjs --arch "${{ matrix.arch }}" --output "$RUNNER_TEMP/djl-window-material-smoke"` and then checks `file -b "$RUNNER_TEMP/djl-window-material-smoke/djl-window-material.node" | grep -q "${{ matrix.arch == 'x64' && 'x86_64' || 'arm64' }}"`. Extend the packaged-app verification so it fails when `Contents/Frameworks/djl-window-material.node` is missing. Add the same check to `desktop-release.yml` only if it already verifies the AppSnap helper there.
- [ ] **Step 5: Run** the tests (PASS), `cd apps/desktop && bun run typecheck`, and `node apps/desktop/scripts/build-window-material-addon.mjs --arch arm64` locally. Expected: `[window-material] Built arm64 addon at …`, and `file -b` on it says `Mach-O 64-bit bundle arm64`.
- [ ] **Step 6: Commit** `git commit -m "macOS adjustable window blur via native window-material addon"`

### Task 6: Appearance rows and live wiring

**Files:**
- Modify: `apps/web/src/components/ThemePackEditor.tsx` (rows ~L336-356; replace the `translucentSidebar` switch)
- Modify: `apps/web/src/hooks/useTheme.ts` (~L191-210: pass `windowTranslucency` and `translucency`, set `data-window-translucency` = scope on `<html>`, call `desktopBridge.setWindowMaterial` with debounce)
- Create: `apps/web/src/lib/desktopWindowTranslucency.ts` (`readDesktopWindowTranslucency(): DesktopWindowTranslucency | null`, reading `window.desktopBridge?.windowTranslucency`; drop upstream's workspace-frame branch)
- Modify: `apps/web/src/index.css` (whole-window glass rules keyed on `:root[data-window-translucency="window"]`, ported from the 20 upstream rules; skip rules for surfaces DJL does not have)
- Modify: all 7 locale files (`settings.appearance.themeEditor.rows.window|solid|translucent|sidebarOnly|opacity|blur|blurAuto` plus matching `aria.*`; remove `rows.translucentSidebar` and `aria.translucentSidebar`)
- Test: create `apps/web/src/components/ThemePackEditor.translucency.browser.tsx` (port from upstream)

**Interfaces:**
- Consumes: Task 4 `setWindowTranslucency`, `WindowTranslucency`; Task 5 `desktopBridge.setWindowMaterial`.

- [ ] **Step 1: Write failing browser tests:**
  - With `window.desktopBridge = { windowTranslucency: "native", setWindowMaterial: vi.fn() }`, the dark card shows rows in the order Window, Sidebar only, Opacity, Blur, Contrast. Opacity reads `90%`, Blur reads `64`, Contrast reads `0`, and Window has `Translucent` pressed.
  - Dragging Opacity to 50 sets `--app-window-background` to contain `50%`.
  - Clicking Blur `Auto` stores `blur: null`, calls `setWindowMaterial({ material: "opaque", blurRadius: 0 })` (the desktop keeps plain vibrancy, as upstream `syncDesktopWindowMaterial` does), and the readout shows `Auto`. Moving the slider calls it with `{ material: "translucent", blurRadius: <n> }`. Repeating the same value sends no second call.
  - `Window: Solid` hides the Sidebar only, Opacity and Blur rows and calls `setWindowMaterial({ material: "opaque", blurRadius: 0 })`.
  - With no `desktopBridge.windowTranslucency` (Windows or web), none of Window, Sidebar only, Opacity or Blur render, Contrast still renders, and `setWindowMaterial` is never called.
- [ ] **Step 2: Run** `cd apps/web && bunx vitest run --config vitest.browser.config.ts src/components/ThemePackEditor.translucency.browser.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the rows (port upstream `ThemePackEditor.tsx` ~L300-380 and its slider readouts with `tabular-nums`), the `useTheme` wiring and the CSS. Write the translated copy for all 7 locales, matching wording already used in each locale's appearance section (for zh-Hans: 窗口 / 纯色 / 半透明 / 仅侧边栏 / 不透明度 / 模糊 / 自动).
- [ ] **Step 4: Run** the browser test (PASS), `bunx vitest run src/theme src/hooks`, and `bun run typecheck`. In the dev desktop app, check Settings → Appearance against img 6. Then check the whole window at 90/64 over a busy desktop wallpaper: sidebar, chat, settings, composer tray and menus all read as one glass coat, text stays legible, and dragging to 15% and to 100% gives visible change.
- [ ] **Step 5: Commit** `git commit -m "Appearance: Window, Sidebar only, Opacity and Blur controls"`

### Task 7: Whole-branch verification and the single PR

- [ ] **Step 1:** `bun run lint`, `bun run typecheck`, `cd apps/web && bun run test && bun run test:browser`, `cd apps/desktop && bun run test`. Expected: all green. Report any pre-existing flake with its output rather than retrying until green.
- [ ] **Step 2:** Run one fresh reviewer (Opus, high effort) over `git diff main...HEAD` with this plan as context. Fix confirmed findings.
- [ ] **Step 3:** Push the branch and open **one** PR against `main` with `gh pr create --repo Anthonysu798/DJL`. The body has a section per request (tabs, composer, appearance, sidebar), the "Decisions made for you" list, before/after screenshots, and the test commands with results. No AI attribution lines. Link it with `synara_set_thread_pull_request`.
- [ ] **Step 4:** Wait for Desktop CI, including the new `package-smoke` addon check, and read each conclusion. Merge only on green, with `--squash --admin`, and only after the user approves.
