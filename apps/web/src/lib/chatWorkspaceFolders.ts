// FILE: chatWorkspaceFolders.ts
// Purpose: Build Codex-style local workspace folders for general chats.
// Layer: Web domain helper
// Exports: date helpers plus new chat workspace folder paths.

import { randomUUID } from "./utils";

function padDatePart(value: number): string {
  return value.toString().padStart(2, "0");
}

function trimTrailingPathSeparators(path: string): string {
  return path.replace(/[\\/]+$/g, "");
}

function preferredPathSeparator(root: string): "\\" | "/" {
  return root.includes("\\") && !root.includes("/") ? "\\" : "/";
}

function joinWorkspacePath(root: string, ...segments: readonly string[]): string {
  const separator = preferredPathSeparator(root);
  return [trimTrailingPathSeparators(root), ...segments].filter(Boolean).join(separator);
}

// Uses the user's local calendar day, matching the date-bucketed folders Codex creates.
export function formatChatWorkspaceDate(date: Date): string {
  return [date.getFullYear(), padDatePart(date.getMonth() + 1), padDatePart(date.getDate())].join(
    "-",
  );
}

/**
 * A new chat's folder, `<chat root>/<YYYY-MM-DD>/<short id>`. Its title comes from its first
 * message; its folder does not, so the folder (and a CLI warm in it) exists before anything is
 * typed.
 */
export function newChatWorkspaceFolderPath(chatWorkspaceRoot: string, createdAt: Date): string {
  const id = randomUUID().replaceAll("-", "").slice(0, 8);
  return joinWorkspacePath(chatWorkspaceRoot, formatChatWorkspaceDate(createdAt), id);
}

/** Whether `folder` is a chat folder dated on `date`'s day. */
export function isChatWorkspaceFolderOfDay(
  folder: string,
  chatWorkspaceRoot: string,
  date: Date,
): boolean {
  const day = joinWorkspacePath(chatWorkspaceRoot, formatChatWorkspaceDate(date));
  return folder.startsWith(day) && /^[\\/][^\\/]+$/.test(folder.slice(day.length));
}
