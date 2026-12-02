import "../index.css";

import { afterEach, describe, expect, it } from "vitest";

import { installGlassOverlayCutout } from "./glassOverlayCutout";

const disposers: Array<() => void> = [];
const frames = async (count = 2) => {
  for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
};

function glassRoot(scope: "window" | "sidebar" = "window") {
  document.documentElement.dataset.windowMaterial = "translucent";
  document.documentElement.dataset.windowTranslucency = scope;
  const root = document.createElement("div");
  root.style.cssText = `position:fixed;left:0;top:0;width:${Math.min(700, window.innerWidth)}px;height:500px;background:red;z-index:100`;
  document.body.append(root);
  disposers.push(() => root.remove());
  disposers.push(installGlassOverlayCutout(root));
  return root;
}

function portal(left: number, top: number, className = "glass-surface") {
  const popup = document.createElement("div");
  popup.className = className;
  popup.style.cssText = `position:fixed;left:${left}px;top:${top}px;width:120px;height:100px;pointer-events:none;z-index:200`;
  document.body.append(popup);
  disposers.push(() => popup.remove());
  return popup;
}

afterEach(() => {
  for (const dispose of disposers.toReversed()) dispose();
  disposers.length = 0;
  delete document.documentElement.dataset.windowMaterial;
  delete document.documentElement.dataset.windowTranslucency;
});

describe("glass overlay cutout", () => {
  it("hides the page under overlapping overlays, including their shared area, and restores it on close", async () => {
    const root = glassRoot();
    const first = portal(50, 50);
    first.style.borderRadius = "16px";
    const second = portal(100, 80, "composer-picker-menu-surface");
    await frames();
    // The rounded corner keeps the page.
    expect(document.elementFromPoint(51, 51)).toBe(root);
    expect(document.elementFromPoint(60, 60)).not.toBe(root);
    expect(document.elementFromPoint(120, 100)).not.toBe(root);
    expect(document.elementFromPoint(210, 170)).not.toBe(root);
    expect(document.elementFromPoint(300, 300)).toBe(root);
    first.remove();
    second.remove();
    await frames();
    expect(document.elementFromPoint(120, 100)).toBe(root);
  });

  it("cuts dialogs and liquid menus out too", async () => {
    const root = glassRoot();
    portal(50, 50, "glass-surface-strong");
    portal(300, 50, "liquid-glass");
    await frames();
    expect(document.elementFromPoint(100, 100)).not.toBe(root);
    expect(document.elementFromPoint(350, 100)).not.toBe(root);
  });

  it("does not treat a dialog's dimming scrim as a layer the overlay sits on", async () => {
    const root = glassRoot();
    const scrim = document.createElement("div");
    scrim.className = "glass-scrim";
    scrim.style.cssText = "position:fixed;inset:0;background:rgb(0 0 0 / 0.5);z-index:150";
    document.body.append(scrim);
    disposers.push(() => scrim.remove());
    const dialog = portal(50, 50, "glass-surface-strong");
    await frames();
    expect(dialog.hasAttribute("data-glass-backed")).toBe(false);
    expect(root.style.clipPath).not.toBe("");
  });

  it("backs an overlay that opens on another overlay instead of cutting the page", async () => {
    const root = glassRoot();
    const dialog = document.createElement("div");
    dialog.style.cssText =
      "position:fixed;left:40px;top:40px;width:200px;height:160px;background:white;z-index:150";
    document.body.append(dialog);
    disposers.push(() => dialog.remove());
    const popup = portal(50, 50);
    await frames();
    expect(popup.hasAttribute("data-glass-backed")).toBe(true);
    expect(root.style.clipPath).toBe("");
  });

  it("leaves the page alone off whole-window glass and restores an existing clip", async () => {
    const root = glassRoot("sidebar");
    root.style.clipPath = "inset(2px)";
    portal(50, 50);
    await frames();
    expect(root.style.clipPath).toBe("inset(2px)");
    document.documentElement.dataset.windowTranslucency = "window";
    await frames();
    expect(root.style.clipPath).not.toBe("inset(2px)");
    document.documentElement.dataset.windowMaterial = "opaque";
    document.documentElement.dataset.windowTranslucency = "none";
    await frames();
    expect(root.style.clipPath).toBe("inset(2px)");
  });
});
