import "../index.css";
import "./settings/remote/remoteSettings.css";

import { afterEach, describe, expect, it } from "vitest";

import { SETTINGS_CARD_CLASS_NAME } from "~/settingsPanelStyles";
import {
  buildThemeCssVariables,
  DEFAULT_THEME_STATE,
  resolveThemePack,
  type ThemeVariant,
} from "~/theme/theme.logic";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.toReversed()) cleanup();
  cleanups.length = 0;
});

/** Applies the real theme variables for whole-window glass at the given opacity. */
function applyWindowGlass(variant: ThemeVariant, opacity: number) {
  const root = document.documentElement;
  const { variables } = buildThemeCssVariables(
    resolveThemePack(DEFAULT_THEME_STATE, variant),
    variant,
    { windowTranslucency: "native", translucency: { opacity, blur: 64, sidebarOnly: false } },
  );
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
  root.classList.toggle("dark", variant === "dark");
  root.dataset.windowMaterial = "translucent";
  root.dataset.windowTranslucency = "window";
  cleanups.push(() => {
    for (const name of Object.keys(variables)) root.style.removeProperty(name);
    root.classList.remove("dark");
    delete root.dataset.windowMaterial;
    delete root.dataset.windowTranslucency;
  });
}

function mount(html: string, parent: HTMLElement = document.body): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = html;
  parent.append(host);
  cleanups.push(() => host.remove());
  return host;
}

/** The raised tint as the browser resolves it. */
function raisedTint(): string {
  const probe = mount(`<div style="background-color: var(--app-glass-raised-surface)"></div>`);
  return getComputedStyle(probe.firstElementChild!).backgroundColor;
}

function alphaOf(color: string): number {
  const match = color.match(/\/\s*([\d.]+)\s*\)$/) ?? color.match(/,\s*([\d.]+)\s*\)$/);
  return match ? Number(match[1]) : 1;
}

async function settle(element: Element) {
  await Promise.all(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished),
  );
}

function renderSurfaces() {
  const app = mount(`<div id="root-under-test"></div>`);
  const page = mount(
    `<div class="djl-desktop-shell" style="height:auto;padding:0">
       <div data-surface="settings-card" class="${SETTINGS_CARD_CLASS_NAME}">Card</div>
       <div data-surface="opt-in-card" class="app-glass-raised bg-card/40">Plugin</div>
       <div data-surface="account-card" class="liquid-glass">Account</div>
       <button data-surface="remote-option" class="remote-mode-option">Relay</button>
       <div data-surface="remote-symbol" class="remote-access-symbol"></div>
       <div class="chat-composer-shell" data-composer-tray="">
         <div data-surface="composer" class="chat-composer-surface">Composer</div>
       </div>
     </div>`,
    app,
  );
  // Overlays are portaled next to the app root.
  const overlays = mount(
    `<div data-surface="popover" class="glass-surface">Usage</div>
     <div data-surface="dialog" class="glass-surface-strong">Dialog</div>
     <div data-surface="picker" class="composer-picker-menu-surface">Model</div>
     <div data-surface="avatar-menu" class="liquid-glass">Menu</div>`,
  );
  const get = (name: string) =>
    (page.querySelector(`[data-surface="${name}"]`) ??
      overlays.querySelector(`[data-surface="${name}"]`)) as HTMLElement;
  return { get, page };
}

describe("raised surfaces on whole-window glass", () => {
  it.each(["dark", "light"] as const)(
    "follow the Opacity setting in %s instead of keeping a fixed fill",
    async (variant) => {
      const fills: Record<string, string[]> = {};
      for (const opacity of [90, 30]) {
        applyWindowGlass(variant, opacity);
        const tint = raisedTint();
        const { get, page } = renderSurfaces();
        await settle(page);

        for (const name of [
          "settings-card",
          "opt-in-card",
          "remote-option",
          "remote-symbol",
          "composer",
        ]) {
          const style = getComputedStyle(get(name));
          expect(style.backgroundColor, name).toBe(tint);
          expect(style.backdropFilter, name).toBe("none");
          (fills[name] ??= []).push(style.backgroundColor);
        }
        for (const name of ["account-card", "popover", "dialog", "picker", "avatar-menu"]) {
          const element = get(name);
          expect(getComputedStyle(element).backgroundImage, name).toContain(tint);
          expect(getComputedStyle(element).backdropFilter, name).toBe("none");
          expect(getComputedStyle(element, "::before").backdropFilter, name).toBe("none");
        }
        for (const cleanup of cleanups.splice(0).toReversed()) cleanup();
      }
      // Thinner glass, thinner surfaces.
      for (const [name, [dense, sheer]] of Object.entries(fills)) {
        expect(alphaOf(sheer!), name).toBeLessThan(alphaOf(dense!));
      }
    },
  );

  it.each(["dark", "light"] as const)(
    "keeps the new-chat tray in %s a lighter continuation of the raised tint",
    async (variant) => {
      for (const opacity of [90, 30]) {
        applyWindowGlass(variant, opacity);
        const tint = alphaOf(raisedTint());
        const { page } = renderSurfaces();
        await settle(page);
        const tray = page.querySelector<HTMLElement>("[data-composer-tray]")!;
        expect(alphaOf(getComputedStyle(tray).backgroundColor)).toBeCloseTo(tint / 2, 2);
        for (const cleanup of cleanups.splice(0).toReversed()) cleanup();
      }
    },
  );
});
