import type { PluginCatalogEntry } from "@djl/contracts";
import type { CSSProperties } from "react";

import {
  ComputerUseIcon,
  GlobeIcon,
  type LucideIcon,
  MegaphoneIcon,
  PluginIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import { SiteFavicon } from "../SiteFavicon";

/**
 * DJL's own plugins have no website logo, so each gets a flat mark from what it does,
 * drawn in the text color like every other glyph in the app (Social and MultiPost share
 * the sidebar's Social mark). Anything else without a logo keeps the plugin mark.
 */
const BUILT_IN_PLUGIN_MARKS: Readonly<Record<string, LucideIcon>> = {
  "djl-social": MegaphoneIcon,
  "djl-multipost": MegaphoneIcon,
  "djl-computer-use": ComputerUseIcon,
  "djl-website": GlobeIcon,
};

/** The mark for a plugin with no logo of its own. */
export function PluginFallbackMark(props: {
  pluginId: string;
  brandColor?: string | undefined;
  className?: string;
  style?: CSSProperties;
}) {
  const BuiltIn = BUILT_IN_PLUGIN_MARKS[props.pluginId];
  if (BuiltIn) {
    return <BuiltIn aria-hidden className={props.className} style={props.style} />;
  }
  return (
    <PluginIcon
      aria-hidden
      className={props.className}
      style={{ ...props.style, ...(props.brandColor ? { color: props.brandColor } : {}) }}
    />
  );
}

/** The rounded icon tile for a plugin: its logo, or a flat mark. */
export function PluginGlyph({
  plugin,
  size = "md",
}: {
  plugin: Pick<PluginCatalogEntry, "id" | "websiteUrl" | "iconDomain" | "brandColor">;
  size?: "sm" | "md" | "lg";
}) {
  const iconSize = size === "lg" ? 40 : size === "md" ? 24 : 18;
  // Its own website's icon, or the site named for a plugin that has none.
  const logoSite = plugin.websiteUrl ?? plugin.iconDomain;
  // Line marks read heavier than filled logos at the same box, so they sit a step smaller.
  const markSize = Math.round(iconSize * 0.8);
  const mark = (
    <PluginFallbackMark
      pluginId={plugin.id}
      brandColor={plugin.brandColor}
      className="text-foreground/80"
      style={{ width: markSize, height: markSize }}
    />
  );
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center border border-border/70 bg-muted/40",
        size === "lg" ? "size-[72px] rounded-[18px]" : null,
        size === "md" ? "size-11 rounded-xl" : null,
        size === "sm" ? "size-9 rounded-lg" : null,
      )}
    >
      {logoSite ? (
        <SiteFavicon url={logoSite} size={iconSize} className="rounded-[5px]" fallback={mark} />
      ) : (
        mark
      )}
    </span>
  );
}
