// FILE: planChatImports.ts
// Purpose: Decides what a history scan does with the chats it found: which project each belongs
//          to, which are new, which gained turns in their own app since they were copied, and
//          which to leave (DJL's own chats, chats outside every project, chats already continued
//          in DJL).
// Layer: Server history import (pure)

import path from "node:path";

import type { ExternalChat } from "./historyFiles";

export interface ImportProject {
  readonly id: string;
  readonly workspaceRoot: string;
}

export interface ImportRecord {
  readonly provider: string;
  readonly externalId: string;
  readonly threadId: string;
  readonly sourceUpdatedAt: string;
  readonly importedMessageCount: number;
}

export interface ChatImportPlan {
  readonly create: ReadonlyArray<{ readonly chat: ExternalChat; readonly project: ImportProject }>;
  readonly refresh: ReadonlyArray<{ readonly chat: ExternalChat; readonly record: ImportRecord }>;
}

export const recordKey = (provider: string, externalId: string) => `${provider}:${externalId}`;

function normalize(folder: string, platform: NodeJS.Platform): string {
  const resolved = path.resolve(folder);
  // macOS and Windows folders are case-insensitive by default.
  return platform === "linux" ? resolved : resolved.toLowerCase();
}

/** The project a folder is in (the deepest one, when projects nest), or null. */
export function projectForFolder(
  folder: string,
  projects: readonly ImportProject[],
  platform: NodeJS.Platform = process.platform,
): ImportProject | null {
  const target = normalize(folder, platform);
  let best: ImportProject | null = null;
  let bestLength = -1;
  for (const project of projects) {
    const root = normalize(project.workspaceRoot, platform);
    const relative = path.relative(root, target);
    const inside = relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
    if (inside && root.length > bestLength) {
      best = project;
      bestLength = root.length;
    }
  }
  return best;
}

export function planChatImports(input: {
  readonly chats: readonly ExternalChat[];
  readonly projects: readonly ImportProject[];
  readonly records: ReadonlyMap<string, ImportRecord>;
  /** Session ids DJL's own threads already run on: those chats are DJL's, not imports. */
  readonly ownSessionIds: ReadonlySet<string>;
  /** New chats a project takes in one scan; the rest come in on later scans. */
  readonly perProjectLimit: number;
  readonly platform?: NodeJS.Platform;
}): ChatImportPlan {
  const create: Array<{ chat: ExternalChat; project: ImportProject }> = [];
  const refresh: Array<{ chat: ExternalChat; record: ImportRecord }> = [];
  const takenByProject = new Map<string, number>();
  const seen = new Set<string>();
  // Newest first, so a busy project's latest chats come in first.
  for (const chat of input.chats.toSorted((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  )) {
    const key = recordKey(chat.provider, chat.externalId);
    if (seen.has(key)) continue;
    seen.add(key);
    const record = input.records.get(key);
    if (record) {
      if (chat.updatedAt > record.sourceUpdatedAt) refresh.push({ chat, record });
      continue;
    }
    if (input.ownSessionIds.has(chat.externalId)) continue;
    const project = projectForFolder(chat.cwd, input.projects, input.platform);
    if (!project) continue;
    const taken = takenByProject.get(project.id) ?? 0;
    if (taken >= input.perProjectLimit) continue;
    takenByProject.set(project.id, taken + 1);
    create.push({ chat, project });
  }
  return { create, refresh };
}

// Worktrees a coding tool made inside a repository belong to that repository.
const WORKTREE_TAIL =
  /^(.+?)[\\/]\.(?:claude|codex|cursor|djl|worktrees)[\\/]worktrees(?:[\\/].*)?$/;

/** The folder a chat's project should be: its folder, or the repository a worktree belongs to. */
export function projectFolderForChat(cwd: string): string {
  const match = WORKTREE_TAIL.exec(path.resolve(cwd));
  return match ? match[1]! : path.resolve(cwd);
}

/**
 * Folders worth becoming projects: they hold recent chats no project covers, and they are a
 * real work folder (not home itself, a hidden or system folder, or a temporary one). Folders the
 * person removed as projects stay removed. Most recent first, at most `limit`.
 */
export function proposeProjectFolders(input: {
  readonly chats: readonly ExternalChat[];
  readonly projects: readonly ImportProject[];
  readonly removedFolders: readonly string[];
  readonly records: ReadonlyMap<string, ImportRecord>;
  readonly ownSessionIds: ReadonlySet<string>;
  readonly home: string;
  readonly tempDirs: readonly string[];
  readonly since: string;
  readonly limit: number;
  readonly platform?: NodeJS.Platform;
}): string[] {
  const platform = input.platform ?? process.platform;
  const key = (folder: string) => normalize(folder, platform);
  const home = key(input.home);
  const removed = new Set(input.removedFolders.map(key));
  const blocked = [
    ...input.tempDirs,
    path.join(input.home, "Library"),
    path.join(input.home, "AppData"),
    // Codex Desktop's own folder for chats started outside any project.
    path.join(input.home, "Documents", "Codex"),
  ].map(key);
  const isInside = (folder: string, parent: string) => {
    const relative = path.relative(parent, folder);
    return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
  };
  const newest = new Map<string, { folder: string; updatedAt: string }>();
  for (const chat of input.chats) {
    if (chat.updatedAt < input.since) continue;
    if (input.records.has(recordKey(chat.provider, chat.externalId))) continue;
    if (input.ownSessionIds.has(chat.externalId)) continue;
    if (projectForFolder(chat.cwd, input.projects, platform)) continue;
    const folder = projectFolderForChat(chat.cwd);
    const folderKey = key(folder);
    // Home itself, a folder above it, or one of its hidden folders (~/.codex, ~/.config).
    if (folderKey === home || isInside(home, folderKey)) continue;
    const inHome = path.relative(home, folderKey);
    if (!inHome.startsWith("..") && inHome.split(path.sep)[0]?.startsWith(".")) continue;
    if (blocked.some((parent) => isInside(folderKey, parent))) continue;
    if (removed.has(folderKey)) continue;
    const seen = newest.get(folderKey);
    if (!seen || chat.updatedAt > seen.updatedAt)
      newest.set(folderKey, { folder, updatedAt: chat.updatedAt });
  }
  return [...newest.values()]
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, input.limit)
    .map((entry) => entry.folder);
}
