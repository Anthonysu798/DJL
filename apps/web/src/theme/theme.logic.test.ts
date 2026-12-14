// FILE: theme.logic.test.ts
// Purpose: Locks down Codex-style theme parsing, normalization, and CSS token derivation.
// Layer: Web appearance domain tests
// Exports: Vitest coverage for theme.logic.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHROME_THEME_BY_VARIANT,
  DEFAULT_THEME_STATE,
  buildResolvedThemeTokens,
  buildThemeCssVariables,
  createThemeShareString,
  getCodeThemeSeed,
  getCodeThemeSeedPatch,
  normalizeThemeState,
  normalizeWindowTranslucency,
  resetThemeVariant,
  setWindowTranslucency,
  parseStoredThemeState,
  parseThemeShareString,
  parseThemeShareStringForVariant,
  resolveGlassMode,
  resolveThemePack,
  resolveThemeVariant,
  setThemeCodeThemeId,
  updateThemePackFromShareString,
} from "./theme.logic";
import { DEFAULT_MONOSPACE_FONT_FAMILY_STACK } from "../lib/fontFamily";

const PROVIDED_THEME_STRING =
  'codex-theme-v1:{"codeThemeId":"linear","theme":{"accent":"#606acc","contrast":30,"fonts":{"code":"\\"Jetbrains Mono\\"","ui":"Inter"},"ink":"#e3e4e6","opaqueWindows":true,"semanticColors":{"diffAdded":"#69c967","diffRemoved":"#ff7e78","skill":"#c2a1ff"},"surface":"#0f0f11"},"variant":"dark"}';

describe("parseStoredThemeState", () => {
  it("migrates the legacy mode-only value into the new theme store", () => {
    expect(parseStoredThemeState("dark")).toEqual({
      ...DEFAULT_THEME_STATE,
      mode: "dark",
    });
  });

  it("normalizes partial stored packs against the per-variant defaults", () => {
    expect(
      normalizeThemeState({
        mode: "light",
        codeThemeIds: {
          dark: "linear",
        },
        chromeThemes: {
          dark: {
            accent: "#606acc",
          },
        },
      }),
    ).toMatchObject({
      chromeThemes: {
        dark: {
          accent: "#606acc",
          contrast: 0,
        },
        light: DEFAULT_THEME_STATE.chromeThemes.light,
      },
      codeThemeIds: {
        dark: "linear",
        light: DEFAULT_THEME_STATE.codeThemeIds.light,
      },
      mode: "light",
    });
  });

  it("migrates the legacy packs shape into split codeThemeId and chromeTheme stores", () => {
    const migrated = normalizeThemeState({
      mode: "dark",
      packs: {
        dark: {
          codeThemeId: "linear",
          theme: {
            accent: "#606acc",
          },
        },
      },
    });

    expect(migrated.mode).toBe("dark");
    expect(migrated.codeThemeIds.dark).toBe("linear");
    expect(migrated.chromeThemes.dark.accent).toBe("#606acc");
  });
});

describe("theme share strings", () => {
  it("round-trips a normalized pack through the share-string format", () => {
    const shareString = createThemeShareString(
      "dark",
      resolveThemePack(DEFAULT_THEME_STATE, "dark"),
    );

    expect(parseThemeShareString(shareString)).toEqual({
      codeThemeId: "codex",
      theme: resolveThemePack(DEFAULT_THEME_STATE, "dark").theme,
      variant: "dark",
    });
  });

  it("parses the provided dark Linear theme and preserves its normalized values", () => {
    expect(parseThemeShareString(PROVIDED_THEME_STRING)).toEqual({
      codeThemeId: "linear",
      theme: {
        accent: "#606acc",
        contrast: 30,
        fonts: {
          code: '"Jetbrains Mono"',
          ui: "Inter",
        },
        ink: "#e3e4e6",
        opaqueWindows: true,
        semanticColors: {
          diffAdded: "#69c967",
          diffRemoved: "#ff7e78",
          skill: "#c2a1ff",
        },
        surface: "#0f0f11",
      },
      variant: "dark",
    });
  });

  it("rejects a share string whose variant does not match the target editor variant", () => {
    expect(() => parseThemeShareStringForVariant(PROVIDED_THEME_STRING, "light")).toThrow(
      /variant mismatch/i,
    );
  });

  it("updates only the matching variant pack when importing", () => {
    const nextState = updateThemePackFromShareString(
      DEFAULT_THEME_STATE,
      PROVIDED_THEME_STRING,
      "dark",
    );

    expect(nextState.codeThemeIds.dark).toBe("linear");
    expect(nextState.chromeThemes.light).toEqual(DEFAULT_THEME_STATE.chromeThemes.light);
  });
});

describe("code theme seeds", () => {
  it("loads the exact normalized seed for a bundled code theme", () => {
    expect(getCodeThemeSeed("linear", "dark")).toEqual({
      accent: "#606acc",
      contrast: 60,
      fonts: {
        code: null,
        ui: "Inter",
      },
      ink: "#e3e4e6",
      opaqueWindows: true,
      semanticColors: {
        diffAdded: "#69c967",
        diffRemoved: "#ff7e78",
        skill: "#c2a1ff",
      },
      surface: "#0f0f11",
    });
  });

  it("exposes only the raw seed fields that Codex merges on theme switching", () => {
    expect(getCodeThemeSeedPatch("linear", "dark")).toEqual({
      accent: "#606acc",
      fonts: {
        ui: "Inter",
      },
      ink: "#e3e4e6",
      opaqueWindows: true,
      semanticColors: {
        diffAdded: "#69c967",
        diffRemoved: "#ff7e78",
        skill: "#c2a1ff",
      },
      surface: "#0f0f11",
    });
  });

  it("merges the selected theme seed into the current pack instead of hard-resetting", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            fonts: {
              code: '"JetBrains Mono"',
              ui: "Old UI",
            },
            accent: "#ff00aa",
            contrast: 12,
            opaqueWindows: false,
          },
        },
      },
      "dark",
      "linear",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "linear",
      theme: {
        accent: "#606acc",
        contrast: 12,
        fonts: {
          code: '"JetBrains Mono"',
          ui: "Inter",
        },
        ink: "#e3e4e6",
        opaqueWindows: true,
        semanticColors: {
          diffAdded: "#69c967",
          diffRemoved: "#ff7e78",
          skill: "#c2a1ff",
        },
        surface: "#0f0f11",
      },
    });
  });

  it("preserves current optional values when the new seed does not define them", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            fonts: {
              code: '"JetBrains Mono"',
              ui: "Current UI",
            },
            contrast: 22,
            opaqueWindows: true,
          },
        },
      },
      "dark",
      "lobster",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "lobster",
      theme: {
        ...DEFAULT_THEME_STATE.chromeThemes.dark,
        accent: getCodeThemeSeed("lobster", "dark").accent,
        contrast: 22,
        fonts: {
          code: '"JetBrains Mono"',
          ui: "Satoshi",
        },
        ink: getCodeThemeSeed("lobster", "dark").ink,
        opaqueWindows: true,
        semanticColors: getCodeThemeSeed("lobster", "dark").semanticColors,
        surface: getCodeThemeSeed("lobster", "dark").surface,
      },
    });
  });

  it("applies explicit contrast overrides when a seed defines them", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            contrast: 12,
          },
        },
      },
      "dark",
      "vercel",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "vercel",
      theme: getCodeThemeSeed("vercel", "dark"),
    });
  });
});

describe("buildThemeCssVariables", () => {
  it("derives the renderer token map from the imported theme pack", () => {
    const importedTheme = parseThemeShareString(PROVIDED_THEME_STRING);
    const cssVariables = buildThemeCssVariables(
      {
        codeThemeId: importedTheme.codeThemeId,
        theme: importedTheme.theme,
      },
      importedTheme.variant,
      { windowTranslucency: null },
    );

    expect(cssVariables.material).toBe("opaque");
    expect(cssVariables.variables["--codex-base-accent"]).toBe("#606acc");
    expect(cssVariables.variables["--background"]).toBe("#0d0d0f");
    // Dark fills stay near-black whatever the Contrast (they are built as at Contrast 0).
    expect(cssVariables.variables["--card"]).toBe("#111113");
    expect(cssVariables.variables["--composer-surface"]).toBe("rgb(20, 20, 22)");
    expect(cssVariables.variables["--composer-surface"]).not.toBe(cssVariables.variables["--card"]);
    // Hover and selection are a neutral graphite step of the text color, never the accent hue.
    const foreground = cssVariables.variables["--foreground"];
    expect(cssVariables.variables["--sidebar-accent"]).toBe(
      `color-mix(in oklab, ${foreground} 7%, transparent)`,
    );
    expect(cssVariables.variables["--sidebar-accent-active"]).toBe(
      `color-mix(in oklab, ${foreground} 11%, transparent)`,
    );
    expect(cssVariables.variables["--sidebar-accent"]).not.toContain("--codex-base-accent");
    expect(cssVariables.variables["--theme-font-ui-family"]).toBe("Inter");
    expect(cssVariables.variables["--theme-font-code-family"]).toBe(
      `"Jetbrains Mono", ${DEFAULT_MONOSPACE_FONT_FAMILY_STACK}`,
    );
    expect(cssVariables.variables["--vscode-terminal-ansiBlue"]).toBe("#606acc");
    expect(cssVariables.variables["--vscode-terminal-ansiGreen"]).toBe("#56a554");
    expect(cssVariables.variables["--vscode-terminal-ansiMagenta"]).toBe("#c2a1ff");
    expect(cssVariables.variables["--vscode-terminal-ansiRed"]).toBe("#ff7e78");
    expect(cssVariables.variables["--vscode-terminal-foreground"]).toBe("#e3e4e6");
    expect(cssVariables.variables["--color-token-terminal-ansi-blue"]).toBe("#606acc");
    expect(cssVariables.variables["--color-token-terminal-ansi-green"]).toBe("#56a554");
    expect(cssVariables.variables["--color-token-terminal-ansi-magenta"]).toBe("#c2a1ff");
    expect(cssVariables.variables["--color-token-terminal-ansi-red"]).toBe("#ff7e78");
  });

  it("exposes a structured derived-token surface for retrieving non-stored colors", () => {
    const importedTheme = parseThemeShareString(PROVIDED_THEME_STRING);
    const tokens = buildResolvedThemeTokens(
      {
        codeThemeId: importedTheme.codeThemeId,
        theme: importedTheme.theme,
      },
      importedTheme.variant,
    );

    expect(tokens.computed.surfaceUnder).toBe("#0d0d0f");
    expect(tokens.computed.panel).toBe("#111113");
    expect(tokens.derived.textForegroundSecondary).toBe("rgba(227, 228, 230, 0.645)");
    expect(tokens.derived.buttonSecondaryBackground).toBe("rgba(227, 228, 230, 0.039)");
    expect(tokens.derived.iconAccent).toBe("rgb(143, 150, 219)");
    // Dark primary button label is the surface color (dark) on the white (ink) button.
    expect(tokens.derived.textButtonPrimary).toBe("#0f0f11");
    expect(tokens.derived.buttonPrimaryBackground).toBe("#e3e4e6");
    // Codex maps the sidebar token to the PRIMARY surface (same as main-surface-primary),
    // not the darker under-surface; mirror that so the sidebar color matches Codex.
    expect(tokens.aliases["--color-token-side-bar-background"]).toBe("#0f0f11");
    expect(tokens.aliases["--color-token-list-hover-background"]).toBe(
      tokens.derived.buttonSecondaryBackgroundHover,
    );
    expect(tokens.aliases["--color-token-dropdown-background"]).toBe(
      tokens.derived.controlBackgroundOpaque,
    );
    expect(tokens.aliases["--color-token-main-surface-primary"]).toBe("#0f0f11");
    expect(tokens.aliases["--color-token-input-background"]).toBe("rgba(20, 20, 22, 0.96)");
    expect(tokens.aliases["--color-token-terminal-background"]).toBe("#0f0f11");
    expect(tokens.aliases["--color-token-terminal-foreground"]).toBe("#e3e4e6");
    expect(tokens.aliases["--color-token-terminal-ansi-black"]).toBe(
      tokens.derived.textForegroundTertiary,
    );
    expect(tokens.aliases["--color-token-terminal-ansi-bright-black"]).toBe(
      tokens.derived.textForegroundSecondary,
    );
    expect(tokens.aliases["--color-token-terminal-ansi-yellow"]).toBe("#f5b44a");
  });

  it("keeps the dark composer/dropdown control near-black even at Codex's default contrast", () => {
    const tokens = buildResolvedThemeTokens(
      {
        codeThemeId: "codex",
        // Codex's own default contrast; DJL's default starts at 0.
        theme: { ...DEFAULT_CHROME_THEME_BY_VARIANT.dark, contrast: 60 },
      },
      "dark",
    );

    expect(tokens.derived.controlBackgroundOpaque).toBe("rgb(30, 30, 30)");
    expect(tokens.aliases["--color-token-dropdown-background"]).toBe("rgb(30, 30, 30)");
  });

  it("paints the light composer with the clean content surface, not a grey control tint", () => {
    const cssVariables = buildThemeCssVariables(
      {
        codeThemeId: "absolutely",
        theme: getCodeThemeSeed("absolutely", "light"),
      },
      "light",
      { windowTranslucency: null },
    );

    expect(cssVariables.variables["--composer-surface"]).toBe(
      cssVariables.variables["--color-background-surface"],
    );
    expect(cssVariables.variables["--color-background-control"]).toBe("rgba(250, 250, 248, 0.96)");
  });

  it("uses the light-theme foreground color for the primary button background", () => {
    const tokens = buildResolvedThemeTokens(
      {
        codeThemeId: "codex",
        theme: DEFAULT_THEME_STATE.chromeThemes.light,
      },
      "light",
    );

    expect(tokens.derived.buttonPrimaryBackground).toBe(DEFAULT_THEME_STATE.chromeThemes.light.ink);
    expect(tokens.derived.textButtonPrimary).toBe(DEFAULT_THEME_STATE.chromeThemes.light.surface);
    expect(tokens.derived.textButtonPrimary).not.toBe(tokens.derived.buttonPrimaryBackground);
  });

  it("uses the dark-theme foreground color for the primary button background", () => {
    const tokens = buildResolvedThemeTokens(
      {
        codeThemeId: "codex",
        theme: DEFAULT_THEME_STATE.chromeThemes.dark,
      },
      "dark",
    );

    // Dark mode mirrors light mode's high-contrast primary: bg = ink (white),
    // label = surface (dark), so the primary action reads as a filled button.
    expect(tokens.derived.buttonPrimaryBackground).toBe(DEFAULT_THEME_STATE.chromeThemes.dark.ink);
    expect(tokens.derived.textButtonPrimary).toBe(DEFAULT_THEME_STATE.chromeThemes.dark.surface);
    expect(tokens.derived.textButtonPrimary).not.toBe(tokens.derived.buttonPrimaryBackground);
  });

  it("shares the user message bubble background with the chat code-block surface", () => {
    const pack = {
      codeThemeId: "custom-light",
      theme: {
        ...DEFAULT_THEME_STATE.chromeThemes.light,
        ink: "#2d2d2b",
        surface: "#f8f8f6",
      },
    };
    const tokens = buildResolvedThemeTokens(pack, "light");
    const cssVariables = buildThemeCssVariables(pack, "light");

    expect(cssVariables.variables["--app-user-message-background"]).toBe(
      tokens.derived.buttonSecondaryBackground,
    );
    expect(cssVariables.variables["--app-chat-code-surface"]).toBe(
      cssVariables.variables["--app-user-message-background"],
    );
  });
});

describe("resolveGlassMode", () => {
  const macTranslucent = {
    highContrast: false,
    isMac: true,
    opaqueWindows: false,
    reducedTransparency: false,
  };

  it("blurs on macOS with a translucent theme", () => {
    expect(resolveGlassMode(macTranslucent)).toBe("blur");
  });

  it("tints off macOS and for theme packs with opaque windows", () => {
    expect(resolveGlassMode({ ...macTranslucent, isMac: false })).toBe("tint");
    expect(resolveGlassMode({ ...macTranslucent, opaqueWindows: true })).toBe("tint");
  });

  it("tints when the system asks for less transparency or more contrast", () => {
    expect(resolveGlassMode({ ...macTranslucent, reducedTransparency: true })).toBe("tint");
    expect(resolveGlassMode({ ...macTranslucent, highContrast: true })).toBe("tint");
  });

  it("lets the debug override force either mode and ignores unknown values", () => {
    expect(resolveGlassMode({ ...macTranslucent, override: "tint" })).toBe("tint");
    expect(resolveGlassMode({ ...macTranslucent, isMac: false, override: "blur" })).toBe("blur");
    expect(
      resolveGlassMode({ ...macTranslucent, reducedTransparency: true, override: "blur" }),
    ).toBe("blur");
    expect(resolveGlassMode({ ...macTranslucent, override: "frosted" })).toBe("blur");
    expect(resolveGlassMode({ ...macTranslucent, isMac: false, override: null })).toBe("tint");
  });
});

describe("default theme mode", () => {
  it("starts in Light, so a DJL with no saved choice is white even on a dark Mac", () => {
    expect(DEFAULT_THEME_STATE.mode).toBe("light");
    const fresh = parseStoredThemeState(null);
    expect(fresh.mode).toBe("light");
    expect(resolveThemeVariant(fresh.mode, true)).toBe("light");
  });

  it("keeps a mode that was already saved", () => {
    for (const mode of ["system", "dark", "light"] as const) {
      expect(normalizeThemeState({ mode }).mode).toBe(mode);
    }
    expect(resolveThemeVariant("system", true)).toBe("dark");
  });
});

describe("window translucency", () => {
  // Window glass is opt-in (the default window is Solid) and dark-only.
  const glassPack = (variant: "light" | "dark") => ({
    ...resolveThemePack(DEFAULT_THEME_STATE, variant),
    theme: { ...resolveThemePack(DEFAULT_THEME_STATE, variant).theme, opaqueWindows: false },
  });
  const darkPack = () => glassPack("dark");

  it("defaults both variants to 90% opacity, 64 blur, whole-window glass", () => {
    const state = normalizeThemeState({});
    expect(state.translucency.dark).toEqual({ opacity: 90, blur: 64, sidebarOnly: false });
    expect(state.translucency.light).toEqual({ opacity: 90, blur: 64, sidebarOnly: false });
  });

  it("defaults contrast to 0 for both variants", () => {
    expect(DEFAULT_THEME_STATE.chromeThemes.dark.contrast).toBe(0);
    expect(DEFAULT_THEME_STATE.chromeThemes.light.contrast).toBe(0);
    expect(DEFAULT_CHROME_THEME_BY_VARIANT.dark.contrast).toBe(0);
    expect(DEFAULT_CHROME_THEME_BY_VARIANT.light.contrast).toBe(0);
  });

  it("clamps stored values into range and keeps a null blur", () => {
    expect(
      normalizeWindowTranslucency({ opacity: 3, blur: 500, sidebarOnly: "x" }, "dark"),
    ).toEqual({ opacity: 15, blur: 64, sidebarOnly: false });
    expect(normalizeWindowTranslucency({ opacity: 140, blur: 0 }, "light")).toEqual({
      opacity: 100,
      blur: 1,
      sidebarOnly: false,
    });
    expect(
      normalizeWindowTranslucency({ opacity: 40, blur: null, sidebarOnly: true }, "dark"),
    ).toEqual({ opacity: 40, blur: null, sidebarOnly: true });
  });

  it("patches one variant and leaves the other alone", () => {
    const next = setWindowTranslucency(DEFAULT_THEME_STATE, "dark", { opacity: 55 });
    expect(next.translucency.dark).toEqual({ opacity: 55, blur: 64, sidebarOnly: false });
    expect(next.translucency.light).toEqual(DEFAULT_THEME_STATE.translucency.light);
  });

  it("resets a variant's translucency with the rest of its theme", () => {
    const changed = setWindowTranslucency(DEFAULT_THEME_STATE, "light", {
      opacity: 30,
      blur: null,
      sidebarOnly: true,
    });
    expect(resetThemeVariant(changed, "light").translucency.light).toEqual({
      opacity: 90,
      blur: 64,
      sidebarOnly: false,
    });
  });

  it("parses today's stored shape with default translucency and keeps its contrast", () => {
    const stored = JSON.stringify({
      chromeThemes: {
        dark: { ...DEFAULT_THEME_STATE.chromeThemes.dark, contrast: 60 },
        light: { ...DEFAULT_THEME_STATE.chromeThemes.light, contrast: 45 },
      },
      codeThemeIds: { dark: "codex", light: "codex" },
      mode: "dark",
    });
    const parsed = parseStoredThemeState(stored);
    expect(parsed.translucency).toEqual(DEFAULT_THEME_STATE.translucency);
    expect(parsed.chromeThemes.dark.contrast).toBe(60);
    expect(parsed.chromeThemes.light.contrast).toBe(45);
  });

  it("paints one 90% coat for the whole window when the desktop window is see-through", () => {
    const build = buildThemeCssVariables(darkPack(), "dark", {
      windowTranslucency: "native",
      translucency: { opacity: 90, blur: 64, sidebarOnly: false },
    });
    expect(build.material).toBe("translucent");
    expect(build.translucencyScope).toBe("window");
    expect(build.variables["--app-window-background"]).toContain("90%");
    expect(build.variables["--app-content-surface"]).toBe("transparent");
    expect(build.variables["--app-settings-surface"]).toBe("transparent");
    expect(build.variables["--app-sidebar-surface"]).toBe("transparent");
  });

  it("does not blur the sidebar again on whole-window glass, so it matches the window", () => {
    // The body's coat is the glass. A backdrop blur on the clear sidebar composites that
    // coat a second time (90% becomes 99%), so the panel reads whiter than the window.
    const build = buildThemeCssVariables(darkPack(), "dark", {
      windowTranslucency: "native",
      translucency: { opacity: 90, blur: 64, sidebarOnly: false },
    });
    expect(build.translucencyScope).toBe("window");
    expect(build.variables["--app-sidebar-backdrop-filter"]).toBe("none");
    // The light theme is always a solid white window, even with glass chosen.
    const light = buildThemeCssVariables(glassPack("light"), "light", {
      windowTranslucency: "native",
      translucency: { opacity: 90, blur: 64, sidebarOnly: false },
    });
    expect(light.material).toBe("opaque");
    expect(light.translucencyScope).toBe("none");

    const sidebarOnly = buildThemeCssVariables(darkPack(), "dark", {
      windowTranslucency: "native",
      translucency: { opacity: 70, blur: 64, sidebarOnly: true },
    });
    expect(sidebarOnly.variables["--app-sidebar-backdrop-filter"]).toContain("blur(");
  });

  it("tints raised surfaces by the window's opacity on whole-window glass", () => {
    // Composer, settings cards, menus and dialogs all read this tint, so moving the Opacity
    // slider changes them with the window instead of leaving fixed slabs on the glass.
    const raised = (variant: "light" | "dark", opacity: number, sidebarOnly = false) =>
      buildThemeCssVariables(glassPack(variant), variant, {
        windowTranslucency: "native",
        translucency: { opacity, blur: 64, sidebarOnly },
      }).variables["--app-glass-raised-surface"];

    expect(raised("dark", 90)).toBe("color-mix(in srgb, var(--popover) 55%, transparent)");
    expect(raised("dark", 15)).toBe("color-mix(in srgb, var(--popover) 18%, transparent)");
    // Light never has glass, so its surfaces keep their own white fills.
    expect(raised("light", 90)).toBe("");

    // Elsewhere each surface keeps its own fill.
    expect(raised("dark", 90, true)).toBe("");
    expect(buildThemeCssVariables(darkPack(), "dark").variables["--app-glass-raised-surface"]).toBe(
      "",
    );
  });

  it("limits the glass to the sidebar when sidebar only is on", () => {
    const build = buildThemeCssVariables(darkPack(), "dark", {
      windowTranslucency: "native",
      translucency: { opacity: 70, blur: 64, sidebarOnly: true },
    });
    expect(build.translucencyScope).toBe("sidebar");
    expect(build.variables["--app-sidebar-surface"]).toContain("70%");
    expect(build.variables["--app-content-surface"]).not.toBe("transparent");
    expect(build.variables["--app-content-surface"]).not.toContain("transparent");
    expect(build.variables["--app-window-background"]).toBe("transparent");
  });

  it("stays opaque without a see-through window or with an opaque-window theme", () => {
    const browser = buildThemeCssVariables(darkPack(), "dark", { windowTranslucency: null });
    expect(browser.material).toBe("opaque");
    expect(browser.translucencyScope).toBe("none");
    expect(browser.variables["--app-content-surface"]).not.toContain("transparent");

    const opaqueTheme = buildThemeCssVariables(
      { ...darkPack(), theme: { ...darkPack().theme, opaqueWindows: true } },
      "dark",
      { windowTranslucency: "native" },
    );
    expect(opaqueTheme.material).toBe("opaque");
    expect(opaqueTheme.translucencyScope).toBe("none");
  });
});
