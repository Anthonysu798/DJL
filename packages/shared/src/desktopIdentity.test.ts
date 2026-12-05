import { describe, expect, it } from "vitest";

import {
  DJL_DESKTOP_ENTRY_URL,
  DJL_DESKTOP_ORIGIN,
  DJL_DESKTOP_UPDATE_CHANNEL,
  DJL_DEVELOPMENT_BUNDLE_ID,
  DJL_PRODUCTION_BUNDLE_ID,
  LEGACY_BUNDLE_BRIDGE_MARKER,
  LEGACY_DJL_DESKTOP_UPDATE_CHANNEL,
  LEGACY_SYNARA_PRODUCTION_BUNDLE_ID,
  djlBundleId,
  isLegacyBundleBridgeBuild,
} from "./desktopIdentity";

describe("desktopIdentity", () => {
  it("uses the exact canonical production and development bundle IDs", () => {
    expect(DJL_PRODUCTION_BUNDLE_ID).toBe("app.djl.desktop");
    expect(DJL_DEVELOPMENT_BUNDLE_ID).toBe("app.djl.desktop.dev");
    expect(djlBundleId(false)).toBe(DJL_PRODUCTION_BUNDLE_ID);
    expect(djlBundleId(true)).toBe(DJL_DEVELOPMENT_BUNDLE_ID);
  });

  it("uses the exact packaged renderer origin and entry URL", () => {
    expect(DJL_DESKTOP_ORIGIN).toBe("djl-app://app");
    expect(DJL_DESKTOP_ENTRY_URL).toBe("djl-app://app/index.html");
  });

  it("reads its own update channel, separate from the one pre-v0.8 builds read", () => {
    expect(DJL_DESKTOP_UPDATE_CHANNEL).toBe("desktop");
    expect(LEGACY_DJL_DESKTOP_UPDATE_CHANNEL).toBe("djl");
  });

  it("recognizes only the legacy bundle bridge build by its marker", () => {
    expect(LEGACY_SYNARA_PRODUCTION_BUNDLE_ID).toBe("com.emanueledipietro.synara");
    expect(isLegacyBundleBridgeBuild({ djlLegacyBundleBridge: LEGACY_BUNDLE_BRIDGE_MARKER })).toBe(
      true,
    );
    expect(isLegacyBundleBridgeBuild({ djlLegacyBundleBridge: "other" })).toBe(false);
    expect(isLegacyBundleBridgeBuild({ name: "djl-desktop" })).toBe(false);
    expect(isLegacyBundleBridgeBuild(null)).toBe(false);
  });
});
