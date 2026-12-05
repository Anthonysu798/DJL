// FILE: desktopIdentity.ts
// Purpose: Defines the canonical desktop application identity across packaging and runtime.

// The renderer loads from its own privileged scheme, separate from the djl:// deep links.
export const DJL_DESKTOP_SCHEME = "djl-app";
export const DJL_DESKTOP_ORIGIN = `${DJL_DESKTOP_SCHEME}://app`;
export const DJL_DESKTOP_ENTRY_URL = `${DJL_DESKTOP_ORIGIN}/index.html`;
// Builds up to v0.7.0 read the "djl" channel, and so do the pre-rename builds signed as
// LEGACY_SYNARA_PRODUCTION_BUNDLE_ID. macOS refuses to update those to an app.djl.desktop bundle, so
// current builds read their own channel and "djl" can later serve the legacy bundle bridge.
export const DJL_DESKTOP_UPDATE_CHANNEL = "desktop";
export const LEGACY_DJL_DESKTOP_UPDATE_CHANNEL = "djl";
export const DJL_PRODUCTION_BUNDLE_ID = "app.djl.desktop";
// v0.5.12 and earlier were signed with this identifier; see legacyBundleBridge.ts.
export const LEGACY_SYNARA_PRODUCTION_BUNDLE_ID = "com.emanueledipietro.synara";
export const DJL_APPLE_TEAM_ID = "U76N9JSK4M";
export const DJL_DEVELOPMENT_BUNDLE_ID = `${DJL_PRODUCTION_BUNDLE_ID}.dev`;

export function djlBundleId(isDevelopment: boolean): string {
  return isDevelopment ? DJL_DEVELOPMENT_BUNDLE_ID : DJL_PRODUCTION_BUNDLE_ID;
}

export const DJL_DESKTOP_BUNDLE_ID_ENV = "DJL_DESKTOP_BUNDLE_ID";

// Marks the one-time build signed as LEGACY_SYNARA_PRODUCTION_BUNDLE_ID that replaces itself with
// the current app.djl.desktop bundle (apps/desktop/src/legacyBundleBridge.ts).
export const LEGACY_BUNDLE_BRIDGE_MARKER = "synara-bundle-bridge";
export const LEGACY_BUNDLE_BRIDGE_ENV = "DJL_DESKTOP_LEGACY_BUNDLE_BRIDGE";

export function isLegacyBundleBridgeBuild(packageJson: unknown): boolean {
  return (
    typeof packageJson === "object" &&
    packageJson !== null &&
    "djlLegacyBundleBridge" in packageJson &&
    packageJson.djlLegacyBundleBridge === LEGACY_BUNDLE_BRIDGE_MARKER
  );
}
