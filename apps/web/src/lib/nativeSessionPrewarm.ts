// FILE: nativeSessionPrewarm.ts
// Purpose: Decide where a new chat's CLI can start while its first message is still being typed.
// Layer: Web domain helper
// Exports: resolveSessionPrewarm plus the per-draft record of warmed chat folders.

import type { ProviderKind } from "@djl/contracts";
import { workspaceRootsEqual } from "@djl/shared/threadWorkspace";

import { buildChatWorkspaceFolderPath, slugifyChatWorkspaceSeed } from "./chatWorkspaceFolders";

/** Providers whose CLI is started ahead of a new chat's first message. */
const PREWARM_PROVIDERS: ReadonlySet<ProviderKind> = new Set(["claudeAgent"]);
/** A typing pause this long counts as the message having settled. */
export const PREWARM_TYPING_PAUSE_MS = 300;
// A new chat's folder is named after its first words: enough of them name it well while typing
// goes on; once typing pauses, any message is settled, so a quick "hi" starts warm too.
const FOLDER_NAME_WORDS_WHILE_TYPING = 6;
const FOLDER_NAME_WORDS_AFTER_PAUSE = 1;
// A folder named from fewer words than this (a quick "hi") is named again, once, if the message
// grows into a request.
const SHORT_FOLDER_NAME_WORDS = 3;

/** A new chat folder warmed for a draft, and the message slug it was named from. */
export interface ChatFolderPrewarm {
  readonly cwd: string;
  readonly slug: string;
}

export type PrewarmWorkspace =
  /** A Home chat: its folder is named after the first message when it is sent. */
  | {
      readonly kind: "new-chat";
      readonly chatWorkspaceRoot: string;
      readonly existingWorkspaceRoots: readonly string[];
    }
  /** A chat whose folder is already known. */
  | { readonly kind: "folder"; readonly cwd: string };

const wordCount = (slug: string) => slug.split("-").length;

// A longer message keeps the folder named after its first words.
const folderFits = (warmed: ChatFolderPrewarm, slug: string) =>
  slug === warmed.slug || slug.startsWith(`${warmed.slug}-`);

const isTaken = (cwd: string, existingWorkspaceRoots: readonly string[]) =>
  existingWorkspaceRoots.some((root) => workspaceRootsEqual(root, cwd));

export function resolveSessionPrewarm(input: {
  readonly provider: ProviderKind;
  readonly isFirstMessage: boolean;
  readonly prompt: string;
  readonly workspace: PrewarmWorkspace | null;
  /** The folder already warmed for this draft, if any. */
  readonly warmed: ChatFolderPrewarm | undefined;
  /** Typing has paused (see PREWARM_TYPING_PAUSE_MS). */
  readonly paused: boolean;
  readonly now: Date;
}): { readonly cwd: string; readonly chatFolder?: ChatFolderPrewarm } | null {
  const { workspace, warmed } = input;
  const prompt = input.prompt.trim();
  if (!PREWARM_PROVIDERS.has(input.provider) || !input.isFirstMessage || !workspace || !prompt)
    return null;
  if (workspace.kind === "folder") return { cwd: workspace.cwd };

  const slug = slugifyChatWorkspaceSeed(prompt);
  const keep =
    warmed && folderFits(warmed, slug) && !isTaken(warmed.cwd, workspace.existingWorkspaceRoots)
      ? { cwd: warmed.cwd, chatFolder: warmed }
      : null;
  if (keep && wordCount(warmed!.slug) >= SHORT_FOLDER_NAME_WORDS) return keep;
  // Text with no Latin letters or digits always gets the fallback name, so it is final already.
  // Otherwise only finished words name the folder while typing goes on.
  const latin = /[a-z0-9]/i.test(prompt);
  const seed =
    !latin || input.paused ? prompt : input.prompt.trimStart().replace(/\S*$/, "").trim();
  const words = seed ? seed.split(/\s+/).length : 0;
  if (
    latin &&
    words < (input.paused ? FOLDER_NAME_WORDS_AFTER_PAUSE : FOLDER_NAME_WORDS_WHILE_TYPING)
  )
    return keep;
  if (keep && words < SHORT_FOLDER_NAME_WORDS) return keep;
  const cwd = buildChatWorkspaceFolderPath({
    chatWorkspaceRoot: workspace.chatWorkspaceRoot,
    createdAt: input.now,
    existingWorkspaceRoots: workspace.existingWorkspaceRoots,
    titleSeed: seed,
  });
  return { cwd, chatFolder: { cwd, slug: slugifyChatWorkspaceSeed(seed) } };
}

const warmedChatFolders = new Map<string, ChatFolderPrewarm>();

export function rememberChatFolderPrewarm(threadId: string, folder: ChatFolderPrewarm): void {
  warmedChatFolders.set(threadId, folder);
}

export function forgetChatFolderPrewarm(threadId: string): void {
  warmedChatFolders.delete(threadId);
}

export function chatFolderPrewarmOf(threadId: string): ChatFolderPrewarm | undefined {
  return warmedChatFolders.get(threadId);
}

/**
 * The folder warmed for this draft, when the message being sent still fits it and no other
 * chat has taken it; the chat then starts on the CLI already running there.
 */
export function warmedChatFolderFor(
  threadId: string,
  titleSeed: string,
  existingWorkspaceRoots: readonly string[],
): string | null {
  const warmed = warmedChatFolders.get(threadId);
  if (!warmed || isTaken(warmed.cwd, existingWorkspaceRoots)) return null;
  const slug = slugifyChatWorkspaceSeed(titleSeed);
  // A folder named after a quick "hi" is never a real request's folder.
  if (
    wordCount(warmed.slug) < SHORT_FOLDER_NAME_WORDS &&
    wordCount(slug) >= SHORT_FOLDER_NAME_WORDS
  )
    return null;
  return folderFits(warmed, slug) ? warmed.cwd : null;
}
