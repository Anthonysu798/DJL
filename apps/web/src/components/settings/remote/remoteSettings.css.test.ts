import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

// The production build minifies CSS with Lightning CSS (through Vite). It turned an `animation`
// shorthand without a name into `animation: none`, which stopped the Remote loop in the built app
// while the unminified browser test still passed.
// Lightning CSS is Vite's dependency, not the app's, so it is loaded from where Vite finds it.
const { transform } = createRequire(createRequire(import.meta.url).resolve("vite"))(
  "lightningcss",
) as {
  transform: (options: { filename: string; code: Uint8Array; minify: boolean }) => {
    code: Uint8Array;
  };
};

const minified = new TextDecoder().decode(
  transform({
    filename: "remoteSettings.css",
    code: readFileSync(new URL("./remoteSettings.css", import.meta.url)),
    minify: true,
  }).code,
);

const rule = (selector: string) =>
  minified.match(new RegExp(`(?:^|})${selector.replace(".", "\\.")}\\{([^}]*)\\}`))?.[1] ?? "";

describe("Remote scene animation after minification", () => {
  it("keeps the shared timing on every layer", () => {
    const layer = rule(".remote-scene-layer");
    expect(layer).toContain("animation-duration:9s");
    expect(layer).toContain("animation-iteration-count:infinite");
    expect(layer).not.toMatch(/animation:none/);
  });

  it.each(["logo", "devices", "reply", "pulse"])("keeps the %s layer's animation", (name) => {
    expect(rule(`.remote-scene-${name}`)).toContain(`animation-name:remote-scene-${name}`);
    expect(minified).toContain(`@keyframes remote-scene-${name}{`);
  });
});
