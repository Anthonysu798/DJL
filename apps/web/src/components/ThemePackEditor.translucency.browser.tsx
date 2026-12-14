import "../index.css";

import { page } from "vitest/browser";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { render } from "vitest-browser-react";

import { ThemePackEditor } from "./ThemePackEditor";
import { rendererI18n } from "~/i18n";
import frCatalog from "~/i18n/locales/fr.json";
import { DEFAULT_THEME_STATE, parseStoredThemeState } from "~/theme/theme.logic";

const STORAGE_KEY = "djl:theme";
const root = document.documentElement;
const setWindowMaterial = vi.fn(async () => true);
let previousTheme: string | null;

// A see-through macOS window announces "native"; Windows, Linux and browsers announce nothing.
function installDesktopBridge(windowTranslucency: "native" | null) {
  window.desktopBridge = {
    setTheme: async () => {},
    setWindowMaterial,
    ...(windowTranslucency ? { windowTranslucency } : {}),
  } as unknown as NonNullable<typeof window.desktopBridge>;
}

// Window glass is opt-in (the default window is Solid), so the dark theme opts in here.
function seedDarkTheme() {
  const dark = { ...DEFAULT_THEME_STATE.chromeThemes.dark, opaqueWindows: false };
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...DEFAULT_THEME_STATE,
      mode: "dark",
      chromeThemes: { ...DEFAULT_THEME_STATE.chromeThemes, dark },
    }),
  );
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
}

function storedDarkTranslucency() {
  return parseStoredThemeState(localStorage.getItem(STORAGE_KEY)).translucency.dark;
}

function bodyBackgroundAlpha() {
  return Number(getComputedStyle(document.body).backgroundColor.match(/[\d.]+(?=\)$)/)?.[0]);
}

// Playwright cannot fill range inputs; drive them the way a drag does, through React's
// value tracker and a native input event.
function setSliderValue(label: string, value: number) {
  const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!input) throw new Error(`Missing slider ${label}`);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
    input,
    String(value),
  );
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeEach(() => {
  previousTheme = localStorage.getItem(STORAGE_KEY);
  setWindowMaterial.mockClear();
});

afterEach(() => {
  delete (window as { desktopBridge?: unknown }).desktopBridge;
  if (previousTheme === null) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, previousTheme);
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
});

it("shows Window, Sidebar only, Opacity, Blur and Contrast at 90% / 64 / 0", async () => {
  installDesktopBridge("native");
  seedDarkTheme();
  const screen = await render(<ThemePackEditor variant="dark" mode="dark" isActive />);

  await expect.poll(() => root.getAttribute("data-window-material")).toBe("translucent");
  await expect.poll(() => root.getAttribute("data-window-translucency")).toBe("window");

  const text = screen.container.textContent ?? "";
  const order = ["Window", "Sidebar only", "Opacity", "Blur", "Contrast"].map((label) =>
    text.indexOf(label),
  );
  expect(order.every((index) => index >= 0)).toBe(true);
  expect([...order].toSorted((a, b) => a - b)).toEqual(order);

  await expect
    .element(page.getByRole("radio", { name: "Translucent" }))
    .toHaveAttribute("aria-checked", "true");
  await expect
    .element(page.getByRole("switch", { name: "dark theme translucent sidebar only" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("slider", { name: "dark theme window opacity" }))
    .toHaveValue("90");
  await expect.element(page.getByText("90%", { exact: true })).toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme background blur" }))
    .toHaveValue("64");
  await expect.element(page.getByRole("slider", { name: "dark theme contrast" })).toHaveValue("0");
  await expect
    .poll(() => setWindowMaterial.mock.lastCall)
    .toEqual([{ material: "translucent", blurRadius: 64 }]);
});

it("paints the opacity as one coat on the window body", async () => {
  installDesktopBridge("native");
  seedDarkTheme();
  await render(<ThemePackEditor variant="dark" mode="dark" isActive />);
  await expect.poll(() => root.getAttribute("data-window-translucency")).toBe("window");

  // index.html paints html and body transparent with an unlayered rule; the coat must win.
  const indexHtmlStyle = document.createElement("style");
  indexHtmlStyle.textContent = "html, body { background: transparent; }";
  document.head.append(indexHtmlStyle);
  onTestFinished(() => indexHtmlStyle.remove());

  setSliderValue("dark theme window opacity", 50);
  await expect
    .poll(() => root.style.getPropertyValue("--app-window-background"))
    .toMatch(/ 50%, transparent\)$/);
  await expect.poll(bodyBackgroundAlpha).toBeCloseTo(0.5, 2);
  expect(storedDarkTranslucency().opacity).toBe(50);
});

it("Auto keeps vibrancy, the slider sets the blur radius, and repeats are not resent", async () => {
  installDesktopBridge("native");
  seedDarkTheme();
  await render(<ThemePackEditor variant="dark" mode="dark" isActive />);
  await expect.poll(() => root.getAttribute("data-window-translucency")).toBe("window");

  await page.getByRole("button", { name: "dark theme automatic background blur" }).click();
  await expect
    .poll(() => setWindowMaterial.mock.lastCall)
    .toEqual([{ material: "opaque", blurRadius: 0 }]);
  expect(storedDarkTranslucency().blur).toBeNull();
  await expect.element(page.getByText("Auto", { exact: true })).toBeInTheDocument();

  setSliderValue("dark theme background blur", 20);
  await expect
    .poll(() => setWindowMaterial.mock.lastCall)
    .toEqual([{ material: "translucent", blurRadius: 20 }]);

  const calls = setWindowMaterial.mock.calls.length;
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(setWindowMaterial.mock.calls.length).toBe(calls);
});

it("Solid hides the glass rows and restores plain vibrancy", async () => {
  installDesktopBridge("native");
  seedDarkTheme();
  await render(<ThemePackEditor variant="dark" mode="dark" isActive />);
  await expect.poll(() => root.getAttribute("data-window-translucency")).toBe("window");

  await page.getByRole("radio", { name: "Solid" }).click();
  await expect.poll(() => root.getAttribute("data-window-material")).toBe("opaque");
  expect(root.getAttribute("data-window-translucency")).toBe("none");
  await expect
    .poll(() => setWindowMaterial.mock.lastCall)
    .toEqual([{ material: "opaque", blurRadius: 0 }]);
  await expect
    .element(page.getByRole("slider", { name: "dark theme window opacity" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme background blur" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("switch", { name: "dark theme translucent sidebar only" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme contrast" }))
    .toBeInTheDocument();
});

it("has no glass rows and sends nothing without a see-through desktop window", async () => {
  installDesktopBridge(null);
  seedDarkTheme();
  await render(<ThemePackEditor variant="dark" mode="dark" isActive />);
  await expect.poll(() => root.getAttribute("data-window-material")).toBe("opaque");

  await expect
    .element(page.getByRole("radiogroup", { name: "dark theme window" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme window opacity" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme background blur" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("switch", { name: "dark theme translucent sidebar only" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("slider", { name: "dark theme contrast" }))
    .toBeInTheDocument();
  expect(setWindowMaterial).not.toHaveBeenCalled();
});

it("fits a long localized Auto readout beside the blur slider", async () => {
  installDesktopBridge("native");
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...DEFAULT_THEME_STATE,
      mode: "dark",
      translucency: {
        ...DEFAULT_THEME_STATE.translucency,
        dark: { opacity: 90, blur: null, sidebarOnly: false },
      },
    }),
  );
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
  // The test i18n instance ships English only; add the French settings copy for this case.
  rendererI18n.addResourceBundle("fr", "settings", frCatalog.settings, true, true);
  await rendererI18n.changeLanguage("fr");
  onTestFinished(async () => {
    await rendererI18n.changeLanguage("en");
  });
  await render(<ThemePackEditor variant="dark" mode="dark" isActive />);

  const readout = page.getByText("Automatique", { exact: true });
  await expect.element(readout).toBeInTheDocument();
  const element = readout.element() as HTMLElement;
  expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth);
});
