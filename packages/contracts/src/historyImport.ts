import { Schema } from "effect";

/** One app a history sync brought chats in from, and how many. */
export const PastChatsSyncSource = Schema.Struct({
  source: Schema.String,
  imported: Schema.Number,
  updated: Schema.Number,
});
export type PastChatsSyncSource = typeof PastChatsSyncSource.Type;

/**
 * A history sync: chats made in other apps (Codex, Claude Code, Cursor, OpenCode, DeepSeek,
 * Gemini, Kimi, CodeBuddy) brought into DJL under
 * the project they ran in, and chats imported earlier that gained turns in their app since.
 */
export const PastChatsSyncResult = Schema.Struct({
  /** Folders with recent chats that became projects. */
  projectsCreated: Schema.Number,
  imported: Schema.Number,
  updated: Schema.Number,
  sources: Schema.Array(PastChatsSyncSource),
  /** When the sync finished. */
  syncedAt: Schema.String,
  /** Off in settings: nothing was read. */
  skipped: Schema.Boolean,
});
export type PastChatsSyncResult = typeof PastChatsSyncResult.Type;
