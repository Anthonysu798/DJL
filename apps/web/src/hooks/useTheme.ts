// FILE: useTheme.ts
// Purpose: Persists the Codex-style theme store and projects the active pack into DOM CSS variables.
// Layer: Web appearance state hook
// Exports: useTheme for mode, resolved variant, theme-pack import/export, and active theme metadata.

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { readDesktopWindowTranslucency } from "../lib/desktopWindowTranslucency";
import { isMacPlatform } from "../lib/utils";
import {
  DEFAULT_THEME_STATE,
  type ChromeTheme,
  type ThemeFonts,
  type ThemeMode,
  type ThemePack,
  type ThemeState,
  type ThemeVariant,
  type WindowMaterial,
  type WindowTranslucency,
  areThemePacksEqual,
  buildThemeCssVariables,
  canParseThemeShareString,
  createThemeShareString,
  parseStoredThemeState,
  resetThemeVariant as resetThemeVariantState,
  resolveGlassMode,
  resolveThemePack,
  resolveThemeVariant,
  serializeThemeState,
  setThemeCodeThemeId,
  setThemeFonts,
  setWindowTranslucency as setWindowTranslucencyState,
  updateChromeTheme,
  updateThemePackFromShareString,
} from "../theme/theme.logic";

type ThemeSnapshot = {
  state: ThemeState;
  systemDark: boolean;
};

const STORAGE_KEY = "djl:theme";
const MEDIA_QUERY = "(prefers-color-scheme: dark)";
// Set to "blur" or "tint" to force a glass mode, e.g. to preview the Windows look on macOS.
const GLASS_DEBUG_STORAGE_KEY = "djl.debug.glass";
const REDUCED_TRANSPARENCY_MEDIA_QUERY = "(prefers-reduced-transparency: reduce)";
const HIGH_CONTRAST_MEDIA_QUERY = "(prefers-contrast: more)";

let listeners: Array<() => void> = [];
let lastSnapshot: ThemeSnapshot | null = null;
let lastSnapshotKey = "";
let lastDesktopTheme: ThemeMode | null = null;
let lastDesktopWindowMaterial: string | null = null;

// ─── Store wiring ─────────────────────────────────────────────────────────

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function hasThemeStorage(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function getSystemDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MEDIA_QUERY).matches;
}

function readStoredThemeState(): ThemeState {
  if (!hasThemeStorage()) {
    return DEFAULT_THEME_STATE;
  }

  try {
    return parseStoredThemeState(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_STATE;
  }
}

function readGlassDebugOverride(): string | null {
  if (!hasThemeStorage()) {
    return null;
  }

  try {
    return localStorage.getItem(GLASS_DEBUG_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredThemeState(state: ThemeState) {
  if (!hasThemeStorage()) {
    return;
  }

  localStorage.setItem(STORAGE_KEY, serializeThemeState(state));
}

function getSnapshot(): ThemeSnapshot {
  const state = readStoredThemeState();
  const systemDark = state.mode === "system" ? getSystemDark() : false;
  const snapshotKey = `${serializeThemeState(state)}|${systemDark ? "dark" : "light"}`;

  if (lastSnapshot && lastSnapshotKey === snapshotKey) {
    return lastSnapshot;
  }

  lastSnapshotKey = snapshotKey;
  lastSnapshot = { state, systemDark };
  return lastSnapshot;
}

function updateStoredThemeState(update: (state: ThemeState) => ThemeState) {
  const nextState = update(readStoredThemeState());
  writeStoredThemeState(nextState);
  applyThemeState(nextState, true);
  emitChange();
}

function subscribe(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  listeners.push(listener);

  const mediaQuery = window.matchMedia(MEDIA_QUERY);
  const handleMediaChange = () => {
    const state = readStoredThemeState();
    if (state.mode === "system") {
      applyThemeState(state, true);
    }
    emitChange();
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) {
      return;
    }
    applyThemeState(readStoredThemeState(), true);
    emitChange();
  };

  // The glass mode follows the system transparency and contrast settings live.
  const glassMediaQueries = [
    window.matchMedia(REDUCED_TRANSPARENCY_MEDIA_QUERY),
    window.matchMedia(HIGH_CONTRAST_MEDIA_QUERY),
  ];
  const handleGlassMediaChange = () => {
    applyThemeState(readStoredThemeState());
  };

  mediaQuery.addEventListener("change", handleMediaChange);
  window.addEventListener("storage", handleStorage);
  for (const glassMediaQuery of glassMediaQueries) {
    glassMediaQuery.addEventListener("change", handleGlassMediaChange);
  }

  return () => {
    listeners = listeners.filter((currentListener) => currentListener !== listener);
    mediaQuery.removeEventListener("change", handleMediaChange);
    window.removeEventListener("storage", handleStorage);
    for (const glassMediaQuery of glassMediaQueries) {
      glassMediaQuery.removeEventListener("change", handleGlassMediaChange);
    }
  };
}

// ─── DOM projection ───────────────────────────────────────────────────────

function applyThemeState(state: ThemeState, suppressTransitions = false) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }

  const root = document.documentElement;
  // Some server-rendered tests stub only the tiny DOM surface they need.
  if (
    typeof root.classList?.toggle !== "function" ||
    typeof root.style?.setProperty !== "function" ||
    typeof root.style?.removeProperty !== "function"
  ) {
    return;
  }

  if (suppressTransitions) {
    root.classList.add("no-transitions");
  }

  const variant = resolveThemeVariant(state.mode, getSystemDark());
  const activeTheme = resolveThemePack(state, variant);
  const isMac = isMacPlatform(typeof navigator === "undefined" ? "" : navigator.platform);
  const translucency = state.translucency[variant];
  const cssVariableBuild = buildThemeCssVariables(activeTheme, variant, {
    windowTranslucency: readDesktopWindowTranslucency(),
    translucency,
  });

  root.classList.toggle("dark", variant === "dark");
  root.setAttribute("data-code-theme-id", activeTheme.codeThemeId);
  root.setAttribute("data-theme-mode", state.mode);
  root.setAttribute("data-theme-variant", variant);
  root.setAttribute("data-window-material", cssVariableBuild.material);
  root.setAttribute("data-window-translucency", cssVariableBuild.translucencyScope);
  root.setAttribute(
    "data-glass",
    resolveGlassMode({
      highContrast: window.matchMedia(HIGH_CONTRAST_MEDIA_QUERY).matches,
      isMac,
      opaqueWindows: activeTheme.theme.opaqueWindows,
      override: readGlassDebugOverride(),
      reducedTransparency: window.matchMedia(REDUCED_TRANSPARENCY_MEDIA_QUERY).matches,
    }),
  );

  for (const [name, value] of Object.entries(cssVariableBuild.variables)) {
    if (value.trim().length === 0) {
      root.style.removeProperty(name);
      continue;
    }
    root.style.setProperty(name, value);
  }

  syncDesktopTheme(state.mode);
  syncDesktopWindowMaterial(cssVariableBuild.material, translucency.blur);

  if (suppressTransitions) {
    // Force a reflow so the no-transitions class takes effect before removal.
    // oxlint-disable-next-line no-unused-expressions
    root.offsetHeight;
    requestAnimationFrame(() => {
      root.classList.remove("no-transitions");
    });
  }
}

function syncDesktopTheme(theme: ThemeMode) {
  if (typeof window === "undefined") {
    return;
  }

  const bridge = window.desktopBridge;
  if (!bridge || lastDesktopTheme === theme) {
    return;
  }

  lastDesktopTheme = theme;
  void bridge.setTheme(theme).catch(() => {
    if (lastDesktopTheme === theme) {
      lastDesktopTheme = null;
    }
  });
}

// Only the macOS desktop ("native" translucency) implements this. Without a chosen blur
// ("Auto") the window keeps vibrancy, which is the desktop's "opaque" backing. Sends only
// when the backing changes, so slider drags and repeated applies do not flood the IPC.
function syncDesktopWindowMaterial(cssMaterial: WindowMaterial, blur: number | null) {
  const setWindowMaterial =
    readDesktopWindowTranslucency() === "native"
      ? window.desktopBridge?.setWindowMaterial
      : undefined;
  const material: WindowMaterial =
    cssMaterial === "translucent" && blur !== null ? "translucent" : "opaque";
  const blurRadius = material === "translucent" && blur !== null ? blur : 0;
  const key = `${material}:${blurRadius}`;
  if (!setWindowMaterial || lastDesktopWindowMaterial === key) {
    return;
  }

  lastDesktopWindowMaterial = key;
  void setWindowMaterial({ material, blurRadius }).catch(() => {
    if (lastDesktopWindowMaterial === key) {
      lastDesktopWindowMaterial = null;
    }
  });
}

function areWindowTranslucenciesEqual(left: WindowTranslucency, right: WindowTranslucency) {
  return (
    left.opacity === right.opacity &&
    left.blur === right.blur &&
    left.sidebarOnly === right.sidebarOnly
  );
}

// Apply immediately on module load to minimize flash before React mounts.
if (typeof document !== "undefined") {
  applyThemeState(readStoredThemeState());
}

// ─── Public hook ──────────────────────────────────────────────────────────

export function useTheme() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => ({
    state: DEFAULT_THEME_STATE,
    systemDark: false,
  }));
  const theme = snapshot.state.mode;
  const resolvedTheme = resolveThemeVariant(theme, snapshot.systemDark);
  const activeTheme = resolveThemePack(snapshot.state, resolvedTheme);
  const darkTheme = resolveThemePack(snapshot.state, "dark");
  const lightTheme = resolveThemePack(snapshot.state, "light");
  const defaultActiveTheme = resolveThemePack(DEFAULT_THEME_STATE, resolvedTheme);
  const isDefaultActiveTheme =
    areThemePacksEqual(activeTheme, defaultActiveTheme) &&
    areWindowTranslucenciesEqual(
      snapshot.state.translucency[resolvedTheme],
      DEFAULT_THEME_STATE.translucency[resolvedTheme],
    );

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    updateStoredThemeState((state) => ({
      ...state,
      mode: nextTheme,
    }));
  }, []);

  const canImportThemeString = useCallback(
    (value: string, variant: ThemeVariant = resolvedTheme) =>
      canParseThemeShareString(value, variant),
    [resolvedTheme],
  );

  const importThemeString = useCallback(
    (value: string, variant: ThemeVariant = resolvedTheme) => {
      updateStoredThemeState((state) => updateThemePackFromShareString(state, value, variant));
    },
    [resolvedTheme],
  );

  const exportThemeString = useCallback(
    (variant: ThemeVariant = resolvedTheme) =>
      createThemeShareString(variant, resolveThemePack(snapshot.state, variant)),
    [resolvedTheme, snapshot.state],
  );

  const resetActiveTheme = useCallback(() => {
    updateStoredThemeState((state) => resetThemeVariantState(state, resolvedTheme));
  }, [resolvedTheme]);

  const resetThemeVariant = useCallback((variant: ThemeVariant) => {
    updateStoredThemeState((state) => resetThemeVariantState(state, variant));
  }, []);

  const resetAllThemes = useCallback(() => {
    updateStoredThemeState(() => DEFAULT_THEME_STATE);
  }, []);

  const updateThemePack = useCallback((variant: ThemeVariant, patch: Partial<ChromeTheme>) => {
    updateStoredThemeState((state) => updateChromeTheme(state, variant, patch));
  }, []);

  const updateThemeFonts = useCallback((variant: ThemeVariant, patch: Partial<ThemeFonts>) => {
    updateStoredThemeState((state) => setThemeFonts(state, variant, patch));
  }, []);

  const setWindowTranslucency = useCallback(
    (variant: ThemeVariant, patch: Partial<WindowTranslucency>) => {
      updateStoredThemeState((state) => setWindowTranslucencyState(state, variant, patch));
    },
    [],
  );

  const setCodeThemeId = useCallback((variant: ThemeVariant, codeThemeId: string) => {
    updateStoredThemeState((state) => setThemeCodeThemeId(state, variant, codeThemeId));
  }, []);

  const isDefaultThemePack = useCallback(
    (variant: ThemeVariant) =>
      areThemePacksEqual(
        resolveThemePack(snapshot.state, variant),
        resolveThemePack(DEFAULT_THEME_STATE, variant),
      ) &&
      areWindowTranslucenciesEqual(
        snapshot.state.translucency[variant],
        DEFAULT_THEME_STATE.translucency[variant],
      ),
    [snapshot.state],
  );

  // Keep the DOM synced if something bypassed the immediate module-load apply.
  useEffect(() => {
    applyThemeState(snapshot.state);
  }, [snapshot.state]);

  return {
    activeTheme,
    canImportThemeString,
    darkTheme,
    defaultActiveTheme,
    exportThemeString,
    importThemeString,
    isDefaultActiveTheme,
    isDefaultThemePack,
    lightTheme,
    resetActiveTheme,
    resetAllThemes,
    resetThemeVariant,
    resolvedTheme,
    setCodeThemeId,
    setTheme,
    setWindowTranslucency,
    theme,
    themeState: snapshot.state,
    translucency: snapshot.state.translucency,
    updateThemeFonts,
    updateThemePack,
  } as const;
}

export type {
  ChromeTheme,
  ThemeFonts,
  ThemeMode,
  ThemePack,
  ThemeState,
  ThemeVariant,
  WindowTranslucency,
};
