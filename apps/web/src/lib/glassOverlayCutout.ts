// FILE: glassOverlayCutout.ts
// Purpose: On whole-window glass, cuts the page out from under floating overlays so a
//          translucent menu, picker, dialog, or toast shows the window's glass rather than
//          the text it covers.
// Layer: Desktop window material helper
// Exports: installGlassOverlayCutout, computedColorAlpha
//
// A backdrop blur cannot hide what sits behind an element over a see-through window:
// Chromium composites the blurred copy over the sharp original, so text stays readable
// through a thin fill. Overlays are portaled next to the app root, so the root can instead be
// clipped with one hole per overlay; behind each hole only the window's coat and the natively
// blurred desktop remain. Paint-only: it never changes layout, hit-testing of the overlay, or
// scroll position.

// Hover cards appear on every row crossing. Re-clipping the entire app for each one
// changes its compositing while the pointer moves; index.css gives them a dense fill instead.
const HOVER_OVERLAY_SELECTOR = '[data-slot="tooltip-popup"], [data-slot="preview-card-popup"]';

/** Portaled overlays (rendered outside the app root): the root is cut out from under them. */
const OVERLAY_SELECTOR = `:is(.glass-surface, .glass-surface-strong, .composer-picker-menu-surface, .liquid-glass, .liquid-glass-fill):not(${HOVER_OVERLAY_SELECTOR})`;

/** A dialog's dimming scrim covers the page, not the overlay; it is never a backing layer. */
const SCRIM_SELECTOR = ".glass-scrim";

/** An overlay fading in or out is cut out only once it covers more than it reveals. */
const MIN_OVERLAY_OPACITY = 0.5;

/**
 * Frames to keep reading after the last covering overlay is gone. Some overlays stay mounted
 * while hidden, so "nothing mounted" never arrives; this lets the loop stop anyway, and
 * outlasts a fade so it does not stop halfway through one.
 */
const IDLE_FRAMES_BEFORE_STOP = 30;

/**
 * Set on a portaled overlay that sits on another portaled layer instead of on the page: a
 * select inside a dialog, a menu opened from a popover. That layer is not part of the root, so
 * it cannot be cut out from under the overlay, and the overlay's thin fill would leave it
 * readable. index.css gives a backed overlay a near-opaque fill instead.
 */
const BACKED_OVERLAY_ATTRIBUTE = "data-glass-backed";

/** Backing per showing overlay, read once when it appears rather than every frame. */
const backedOverlays = new WeakMap<HTMLElement, boolean>();

/** Alpha of a computed CSS color (`rgb()`, `rgba()`, or a `color()`/`oklab()` with `/ a`). */
export function computedColorAlpha(color: string): number {
  if (color === "transparent") return 0;
  const match = color.startsWith("rgba(")
    ? color.match(/,\s*([\d.]+)\s*\)$/)
    : color.match(/\/\s*([\d.]+)\s*\)$/);
  return match ? Number(match[1]) : 1;
}

/** A layer counts as backing only if it paints: an invisible click-catcher does not. */
const MIN_BACKING_ALPHA = 0.5;

/**
 * Whether the first painted thing under the overlay's centre is another portaled layer.
 * The overlay's own subtree and its ancestors (positioner, portal container) are skipped, and
 * so is anything unpainted, such as the transparent backdrop a modal menu puts behind itself.
 */
function isBackedByPortaledLayer(overlay: HTMLElement, root: HTMLElement): boolean {
  const rect = overlay.getBoundingClientRect();
  const stack = document.elementsFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
  for (const element of stack) {
    // Ancestors include the body, whose coat must never count as a backing layer.
    if (overlay.contains(element) || element.contains(overlay)) continue;
    if (root.contains(element)) return false;
    if (element.matches(SCRIM_SELECTOR)) continue;
    const style = getComputedStyle(element);
    if (
      style.backgroundImage !== "none" ||
      computedColorAlpha(style.backgroundColor) >= MIN_BACKING_ALPHA
    ) {
      return true;
    }
  }
  return false;
}

interface CutoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

/** Two decimals: sub-pixel precision without long float tails in the path string. */
function n(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundedRectPath(rect: CutoutRect): string {
  const { x, y, width: w, height: h } = rect;
  const r = Math.max(0, Math.min(rect.radius, w / 2, h / 2));
  return [
    `M${n(x + r)} ${n(y)}`,
    `H${n(x + w - r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}`,
    `V${n(y + h - r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}`,
    `H${n(x + r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}`,
    `V${n(y + r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}`,
    "Z",
  ].join(" ");
}

/** Full box with one rounded hole; separate inverse clips are intersected for multiple holes. */
function inverseRectPath(width: number, height: number, rect: CutoutRect): string {
  return `M0 0 H${Math.ceil(width)} V${Math.ceil(height)} H0 Z ${roundedRectPath(rect)}`;
}

function isCoveringOverlay(element: HTMLElement): boolean {
  if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  return Number(getComputedStyle(element).opacity) >= MIN_OVERLAY_OPACITY;
}

function cutoutRectWithin(element: HTMLElement, box: DOMRect): CutoutRect {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.x - box.x,
    y: rect.y - box.y,
    width: rect.width,
    height: rect.height,
    radius: Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
  };
}

/**
 * Keeps the app root clipped around every open overlay while the whole window is glass.
 * Returns a disposer. Idle cost is one MutationObserver on the body's direct children plus
 * one per portal container; the per-frame work only runs while an overlay is showing.
 */
export function installGlassOverlayCutout(root: HTMLElement): () => void {
  const documentElement = document.documentElement;
  const observedContainers = new WeakSet<Node>();
  let applied: {
    previous: string;
    signature: string;
    definitions?: SVGGElement | undefined;
  } | null = null;
  const svgNamespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none";
  const defs = document.createElementNS(svgNamespace, "defs");
  svg.append(defs);
  let cutoutId = 0;
  let frame: number | null = null;
  let idleFrames = 0;
  let unchangedFrames = 0;

  const applyClipPath = (rects: CutoutRect[]): boolean => {
    if (rects.length === 0) {
      if (!applied) return false;
      root.style.clipPath = applied.previous;
      applied.definitions?.remove();
      applied = null;
      return true;
    }
    const box = root.getBoundingClientRect();
    const signature = JSON.stringify([box.width, box.height, rects]);
    const state = applied ?? { previous: root.style.clipPath, signature: "" };
    if (state.signature === signature) return false;
    state.signature = signature;
    state.definitions?.remove();
    state.definitions = undefined;
    if (rects.length === 1) {
      root.style.clipPath = `path(evenodd, "${inverseRectPath(box.width, box.height, rects[0]!)}")`;
    } else {
      // Even-odd holes in one path XOR where overlays overlap. Intersect individual
      // inverse clips instead, so their shared area stays hidden too.
      if (!svg.isConnected) document.body.append(svg);
      const group = document.createElementNS(svgNamespace, "g");
      const prefix = `glass-cutout-${++cutoutId}`;
      for (const [index, rect] of rects.entries()) {
        const clip = document.createElementNS(svgNamespace, "clipPath");
        clip.id = `${prefix}-${index}`;
        clip.setAttribute("clipPathUnits", "userSpaceOnUse");
        const path = document.createElementNS(svgNamespace, "path");
        path.setAttribute("clip-rule", "evenodd");
        path.setAttribute("d", inverseRectPath(box.width, box.height, rect));
        if (index > 0) path.setAttribute("clip-path", `url(#${prefix}-${index - 1})`);
        clip.append(path);
        group.append(clip);
      }
      defs.append(group);
      state.definitions = group;
      root.style.clipPath = `url(#${prefix}-${rects.length - 1})`;
    }
    applied = state;
    return true;
  };

  /** Rects of the overlays that sit on the page; counts every covering overlay. */
  const collectCutouts = (): { rects: CutoutRect[]; covering: number } => {
    if (
      documentElement.dataset.windowMaterial !== "translucent" ||
      documentElement.dataset.windowTranslucency !== "window"
    ) {
      return { rects: [], covering: 0 };
    }
    // Only the portal containers are searched: the root holds the whole transcript.
    const overlays: HTMLElement[] = [];
    for (const child of document.body.children) {
      if (child === root || child === svg) continue;
      if (child.matches(OVERLAY_SELECTOR)) overlays.push(child as HTMLElement);
      overlays.push(...child.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR));
    }
    const box = root.getBoundingClientRect();
    const rects: CutoutRect[] = [];
    let covering = 0;
    for (const overlay of overlays) {
      if (!isCoveringOverlay(overlay)) {
        // A kept-mounted overlay can reopen somewhere else; read its backing again then.
        backedOverlays.delete(overlay);
        overlay.removeAttribute(BACKED_OVERLAY_ATTRIBUTE);
        continue;
      }
      covering += 1;
      let backed = backedOverlays.get(overlay);
      if (backed === undefined) {
        backed = isBackedByPortaledLayer(overlay, root);
        backedOverlays.set(overlay, backed);
      }
      if (overlay.hasAttribute(BACKED_OVERLAY_ATTRIBUTE) !== backed) {
        overlay.toggleAttribute(BACKED_OVERLAY_ATTRIBUTE, backed);
      }
      if (backed) continue;
      const rect = cutoutRectWithin(overlay, box);
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.x < box.width &&
        rect.y < box.height &&
        rect.x + rect.width > 0 &&
        rect.y + rect.height > 0
      ) {
        rects.push(rect);
      }
    }
    return { rects, covering };
  };

  const tick = () => {
    frame = null;
    const { rects, covering } = collectCutouts();
    const changed = applyClipPath(rects);
    if (covering > 0) {
      idleFrames = 0;
      unchangedFrames = changed ? 0 : unchangedFrames + 1;
      // Stop spinning once overlays settle; mutation, resize, and scroll events wake the
      // loop again whenever geometry or visibility changes.
      if (unchangedFrames > IDLE_FRAMES_BEFORE_STOP) return;
    } else {
      unchangedFrames = 0;
      idleFrames += 1;
      if (idleFrames > IDLE_FRAMES_BEFORE_STOP) return;
    }
    frame = requestAnimationFrame(tick);
  };

  const schedule = () => {
    idleFrames = 0;
    unchangedFrames = 0;
    if (frame === null) frame = requestAnimationFrame(tick);
  };
  const onViewportChange = () => {
    if (applied) schedule();
  };
  window.addEventListener("resize", onViewportChange, { passive: true });
  window.addEventListener("scroll", onViewportChange, { capture: true, passive: true });

  // Portaled overlays mount inside containers appended to the body, never inside the root, so
  // the root's own (very busy) subtree is not observed.
  const containerObserver = new MutationObserver(schedule);
  const observeContainers = () => {
    for (const child of document.body.children) {
      if (child === root || child === svg || observedContainers.has(child)) continue;
      observedContainers.add(child);
      // Attributes too: a kept-mounted overlay reopens by flipping its state attributes.
      containerObserver.observe(child, { attributes: true, childList: true, subtree: true });
    }
  };
  const bodyObserver = new MutationObserver(() => {
    observeContainers();
    schedule();
  });
  bodyObserver.observe(document.body, { childList: true });
  // The material and scope can change while an overlay is open (Appearance settings).
  const materialObserver = new MutationObserver(schedule);
  materialObserver.observe(documentElement, {
    attributes: true,
    attributeFilter: ["data-window-material", "data-window-translucency"],
  });
  observeContainers();
  schedule();

  return () => {
    bodyObserver.disconnect();
    containerObserver.disconnect();
    materialObserver.disconnect();
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("scroll", onViewportChange, { capture: true });
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    applyClipPath([]);
    svg.remove();
  };
}
