// FILE: buddies.ts
// Purpose: DJL Buddies, the characters a buddy wears (from the DJL Buddy Lab kit): their names,
//          their default colors, and each one's static drawing in any color. The earlier animal
//          mascots map to a buddy so every saved buddy shows a character.
// Layer: Web bots data
// Exports: resolveBuddyId, buddyName, buddyDefaultColor, buddySvgMarkup, BUDDY_PALETTE

import { BOT_BUDDIES, type BotBuddyId, type BotMascotId } from "@djl/contracts";

// The kit's static drawings (script-free SVG, see src/bots/buddies). Bundled as text so a
// buddy can be redrawn in its owner's color without a request per tile.
const RAW_SVGS = import.meta.glob<string>("./buddies/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

const BUDDY_SET: ReadonlySet<string> = new Set(BOT_BUDDIES);

/** The colors offered for a buddy, from the Buddy Lab swatches. */
export const BUDDY_PALETTE = [
  "#E52D88",
  "#F23742",
  "#FF7116",
  "#FFB517",
  "#00AB70",
  "#00B6A2",
  "#2082FA",
  "#8B61F5",
  "#939398",
  "#101014",
] as const;

// Each earlier animal shows as the buddy closest to its role in the old templates.
const LEGACY_MASCOT_BUDDIES: Readonly<Record<string, BotBuddyId>> = {
  robot: "pip",
  owl: "sunny",
  fox: "bloom",
  octopus: "pico",
  penguin: "tide",
  bunny: "nimbus",
  bee: "mango",
  otter: "ash",
  panda: "clover",
  hedgehog: "scout",
  dragon: "sol",
  koala: "ruby",
  cat: "stella",
  bear: "cooper",
  frog: "fern",
  unicorn: "bo",
};

/** The buddy a saved avatar shows, or null when it has none (a photo or an emoji). */
export function resolveBuddyId(mascot: BotMascotId | null | undefined): BotBuddyId | null {
  if (!mascot) return null;
  if (BUDDY_SET.has(mascot)) return mascot as BotBuddyId;
  return LEGACY_MASCOT_BUDDIES[mascot] ?? null;
}

/** A buddy's name as the kit writes it ("pip" is Pip). Names are names: never translated. */
export function buddyName(id: BotBuddyId): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function rawSvg(id: BotBuddyId): string {
  return RAW_SVGS[`./buddies/${id}.svg`] ?? "";
}

/** The color a buddy comes in, read from its drawing. */
export function buddyDefaultColor(id: BotBuddyId): string {
  return /<g fill="(#[0-9A-Fa-f]{6})" stroke=/u.exec(rawSvg(id))?.[1] ?? "#2082FA";
}

// The kit's rule (djl-buddies.js `ink`): white eyes on a dark body, near-black eyes otherwise.
function eyeInk(color: string): "#FFFFFF" | "#18171B" {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
  return (r ?? 0) * 0.299 + (g ?? 0) * 0.587 + (b ?? 0) * 0.114 < 87 ? "#FFFFFF" : "#18171B";
}

const markupCache = new Map<string, string>();

/**
 * A buddy's static drawing in `color`, as SVG markup that fills its box. Only the body, eye and
 * spark colors change; the geometry is the kit's. `color` must be a six digit hex, otherwise
 * the buddy keeps its own color, so nothing but a validated value ever enters the markup.
 */
export function buddySvgMarkup(id: BotBuddyId, color: string): string {
  const fill = /^#[0-9A-Fa-f]{6}$/u.test(color) ? color.toUpperCase() : buddyDefaultColor(id);
  const key = `${id}:${fill}`;
  const cached = markupCache.get(key);
  if (cached) return cached;
  const ink = eyeInk(fill);
  // A white body or white eyes get a faint outline so the buddy holds its edge on any tile.
  const outlined = fill === "#FFFFFF" || ink === "#FFFFFF";
  const markup = rawSvg(id)
    .replace(/ width="128" height="128"/u, ' width="100%" height="100%"')
    .replace(/ role="img" aria-label="[^"]*"/u, ' aria-hidden="true" focusable="false"')
    .replace(
      /<g fill="#[0-9A-Fa-f]{6}" stroke="#[0-9A-Fa-f]{6}" stroke-width="1" stroke-opacity="[^"]*"/u,
      `<g fill="${fill}" stroke="${ink === "#FFFFFF" ? "#FFFFFF" : "#11111A"}" stroke-width="1" stroke-opacity="${outlined ? ".18" : "0"}"`,
    )
    .replace(
      /data-face="" fill="#[0-9A-Fa-f]{6}" color="#[0-9A-Fa-f]{6}"/u,
      `data-face="" fill="${ink}" color="${ink}"`,
    )
    .replace(
      /data-sparks="" opacity="0" fill="#[0-9A-Fa-f]{6}"/u,
      `data-sparks="" opacity="0" fill="${fill}"`,
    );
  markupCache.set(key, markup);
  return markup;
}
