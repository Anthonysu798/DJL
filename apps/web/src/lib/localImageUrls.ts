// FILE: localImageUrls.ts
// Purpose: Builds authenticated local-image URLs for markdown image previews and downloads.
// Layer: Web utility
// Exports: local image URL detection and builders
// Depends on: wsHttpUrl (so desktop requests carry the legacy startup token used by attachments)
//             and @djl/shared/localPreviewFiles for the canonical route + extension allowlist.

import {
  isSupportedLocalAudioPath,
  isSupportedLocalVideoPath,
  LOCAL_IMAGE_ROUTE_PATH,
  SUPPORTED_LOCAL_IMAGE_EXTENSION_REGEX,
} from "@djl/shared/localPreviewFiles";
import { isWindowsAbsolutePath } from "@djl/shared/path";

import { resolveWsHttpUrl } from "./wsHttpUrl";

function normalizeMarkdownImagePath(src: string): string {
  const trimmed = src.trim();
  if (trimmed.startsWith("file://")) {
    try {
      return decodeURIComponent(new URL(trimmed).pathname);
    } catch {
      return trimmed;
    }
  }
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

/** A path on this computer rather than a web address (no `scheme:` prefix). */
function isLocalMarkdownPath(normalized: string): boolean {
  // Treat Windows-style absolute paths (e.g. `C:\foo\bar.png`) as local even though
  // their drive prefix would otherwise look like a URI scheme.
  if (isWindowsAbsolutePath(normalized)) {
    return true;
  }
  return (
    normalized.startsWith("/") ||
    normalized.startsWith("./") ||
    normalized.startsWith("../") ||
    !/^[a-z][a-z0-9+.-]*:/i.test(normalized)
  );
}

export function isLocalImageMarkdownSrc(src: string | undefined): src is string {
  if (!src) {
    return false;
  }
  const normalized = normalizeMarkdownImagePath(src);
  if (!SUPPORTED_LOCAL_IMAGE_EXTENSION_REGEX.test(normalized)) {
    return false;
  }
  return isLocalMarkdownPath(normalized);
}

/**
 * A markdown image whose source is a local video or audio file (agents embed a film they made
 * as `![Film](./out/film.mp4)`): which player it needs, or null for anything else.
 */
export function localMediaMarkdownKind(src: string | undefined): "video" | "audio" | null {
  if (!src) return null;
  const normalized = normalizeMarkdownImagePath(src);
  if (!isLocalMarkdownPath(normalized)) return null;
  if (isSupportedLocalVideoPath(normalized)) return "video";
  if (isSupportedLocalAudioPath(normalized)) return "audio";
  return null;
}

export function buildLocalImageUrl(input: {
  readonly src: string;
  readonly cwd: string | undefined;
  readonly download?: boolean;
  // Accept an explicit `undefined` (not just absent) so callers can forward an
  // optional `previewGrant: string | null | undefined` straight through under
  // exactOptionalPropertyTypes. Internally falsy grants are simply omitted below.
  readonly grant?: string | null | undefined;
}): string {
  const params = new URLSearchParams({ path: normalizeMarkdownImagePath(input.src) });
  if (input.cwd) {
    params.set("cwd", input.cwd);
  }
  if (input.grant) {
    params.set("grant", input.grant);
  }
  if (input.download) {
    params.set("download", "1");
  }
  // Always route through the WS-derived HTTP origin so desktop builds (custom protocol)
  // include the same legacy startup token attachments already use; in web/dev (where
  // the page and server share an origin) this falls back to the same relative path.
  return resolveWsHttpUrl(`${LOCAL_IMAGE_ROUTE_PATH}?${params.toString()}`);
}

export function localImageFileName(src: string): string {
  const normalized = normalizeMarkdownImagePath(src);
  const slash = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  return slash >= 0 ? normalized.slice(slash + 1) : normalized;
}
