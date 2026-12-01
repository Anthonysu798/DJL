// FILE: desktop-platform-build-config.ts
// Purpose: Builds platform-specific electron-builder config fragments for desktop artifacts.
// Layer: Release/build helper
// Depends on: Desktop packaging policy and electron-builder config shape.

export const MICROPHONE_USAGE_DESCRIPTION =
  "DJL needs microphone access so you can record voice notes and transcribe them into the chat composer.";
export const SPEECH_RECOGNITION_USAGE_DESCRIPTION =
  "DJL uses on-device speech recognition to turn your voice notes into text.";
export const COMPUTER_USE_ACCESSIBILITY_DESCRIPTION =
  "DJL uses Accessibility to observe and control the app window you select for computer use.";
export const COMPUTER_USE_SCREEN_CAPTURE_DESCRIPTION =
  "DJL captures the app window you select for a computer-use session and displays its preview.";
export const MAC_ENTITLEMENTS_PATH = "apps/desktop/resources/entitlements.mac.plist";
export const MAC_INHERITED_ENTITLEMENTS_PATH =
  "apps/desktop/resources/entitlements.mac.inherit.plist";
export const WINDOWS_INSTALLER_GUID = "368107a8-afe6-5db5-ab3b-d4f331684868";
const MAC_DMG_ICON_PATH = "icon.icns";
export const NODE_PTY_ASAR_UNPACK_GLOBS = ["node_modules/node-pty/**"] as const;
/**
 * `djl://` deep links (DJL Cloud browser sign-in returns to djl://auth/callback).
 * Electron Builder turns this into CFBundleURLTypes on macOS, the NSIS protocol
 * registration on Windows, and `x-scheme-handler/djl` in the Linux .desktop file.
 */
export const DESKTOP_URL_PROTOCOLS = [{ name: "DJL", schemes: ["djl"] }] as const;
export const AI_DETECTOR_ASAR_UNPACK_GLOBS = [
  "node_modules/onnxruntime-node/**",
  "node_modules/sharp/**",
  "node_modules/@img/**",
] as const;

export interface DesktopPlatformBuildConfig {
  readonly afterPack?: string;
  readonly afterSign?: string;
  readonly asarUnpack?: ReadonlyArray<string>;
  readonly dmg?: Record<string, unknown>;
  readonly linux?: Record<string, unknown>;
  readonly mac?: Record<string, unknown>;
  readonly nsis?: Record<string, unknown>;
  readonly protocols: ReadonlyArray<{ readonly name: string; readonly schemes: readonly string[] }>;
  readonly win?: Record<string, unknown>;
}

export interface CreateDesktopPlatformBuildConfigInput {
  readonly platform: "linux" | "mac" | "win";
  readonly target: string;
  readonly macIdentity?: string;
  readonly macAfterSignHook?: string;
  readonly signed?: boolean;
  readonly windowsAzureSignOptions?: Record<string, string>;
  readonly windowsAfterPackHook?: string;
}

export interface DesktopNativeBuildHostInput {
  readonly arch: "arm64" | "x64" | "universal";
  readonly hostArch: string;
  readonly hostPlatform: NodeJS.Platform;
  readonly platform: "linux" | "mac" | "win";
}

// electron-builder names the macOS app folder "mac" for x64, not "mac-x64".
export function macPackagedAppDirectory(arch: string): string {
  return arch === "x64" ? "mac" : `mac-${arch}`;
}

export function validateDesktopNativeBuildHost(input: DesktopNativeBuildHostInput): string | null {
  if (input.platform !== "linux") return null;
  if (input.arch === "universal") {
    return "Linux desktop artifacts support x64 or arm64 builds, not universal builds.";
  }
  if (input.hostPlatform === "linux" && input.hostArch === input.arch) return null;

  return [
    "Linux desktop artifacts include the native node-pty terminal dependency.",
    `Build linux/${input.arch} on a matching Linux host so pty.node and spawn-helper are compiled for Linux.`,
    `Current host is ${input.hostPlatform}/${input.hostArch}.`,
  ].join(" ");
}

export function createDesktopPlatformBuildConfig(
  input: CreateDesktopPlatformBuildConfigInput,
): DesktopPlatformBuildConfig {
  const nativePackaging = {
    asarUnpack: [...NODE_PTY_ASAR_UNPACK_GLOBS, ...AI_DETECTOR_ASAR_UNPACK_GLOBS],
    protocols: DESKTOP_URL_PROTOCOLS,
  };

  if (input.platform === "mac") {
    if (input.signed && !input.macAfterSignHook) {
      throw new Error("Signed macOS builds require the repository-owned notarization hook.");
    }
    const mac = {
      target: input.target === "dmg" ? [input.target, "zip"] : [input.target],
      icon: MAC_DMG_ICON_PATH,
      ...(input.macIdentity ? { identity: input.macIdentity } : {}),
      // Electron Builder's built-in `notarize: true` uses one blocking
      // notarytool invocation. The repository hook owns submit/poll/staple so
      // polling retries cannot create duplicate submissions.
      notarize: false,
      category: "public.app-category.developer-tools",
      hardenedRuntime: true,
      entitlements: MAC_ENTITLEMENTS_PATH,
      entitlementsInherit: MAC_INHERITED_ENTITLEMENTS_PATH,
      extendInfo: {
        NSMicrophoneUsageDescription: MICROPHONE_USAGE_DESCRIPTION,
        NSSpeechRecognitionUsageDescription: SPEECH_RECOGNITION_USAGE_DESCRIPTION,
        NSAccessibilityUsageDescription: COMPUTER_USE_ACCESSIBILITY_DESCRIPTION,
        NSScreenCaptureUsageDescription: COMPUTER_USE_SCREEN_CAPTURE_DESCRIPTION,
      },
    } satisfies Record<string, unknown>;

    return {
      ...nativePackaging,
      ...(input.signed ? { afterSign: input.macAfterSignHook } : {}),
      ...(input.signed ? { dmg: { sign: true } } : {}),
      mac,
    };
  }

  if (input.platform === "linux") {
    return {
      ...nativePackaging,
      linux: {
        target: [input.target],
        executableName: "djl",
        icon: "icon.png",
        category: "Development",
        desktop: {
          entry: {
            StartupWMClass: "djl",
          },
        },
      },
    };
  }

  return {
    ...nativePackaging,
    ...(input.windowsAfterPackHook ? { afterPack: input.windowsAfterPackHook } : {}),
    // Keep the Windows product registration stable while the public app ID changes.
    // This lets NSIS updates replace the existing installation and own its uninstaller.
    nsis: {
      guid: WINDOWS_INSTALLER_GUID,
      deleteAppDataOnUninstall: false,
    },
    win: {
      target: [input.target],
      icon: "icon.ico",
      ...(input.windowsAzureSignOptions ? { azureSignOptions: input.windowsAzureSignOptions } : {}),
    },
  };
}
