// FILE: chatWorkspaceFolders.test.ts
// Purpose: Verifies date/short-id workspace folder naming for general chats.

import { describe, expect, it } from "vitest";

import {
  formatChatWorkspaceDate,
  isChatWorkspaceFolderOfDay,
  newChatWorkspaceFolderPath,
} from "./chatWorkspaceFolders";

describe("chatWorkspaceFolders", () => {
  const createdAt = new Date(2026, 5, 11, 23, 30, 43);

  it("formats local date buckets like Codex chat folders", () => {
    expect(formatChatWorkspaceDate(createdAt)).toBe("2026-06-11");
  });

  it("places new chat folders under a date and a short id, never the message", () => {
    const folder = newChatWorkspaceFolderPath("/Users/tester/Documents/DJL", createdAt);
    expect(folder).toMatch(/^\/Users\/tester\/Documents\/DJL\/2026-06-11\/[a-z0-9]{8}$/);
    expect(newChatWorkspaceFolderPath("/Users/tester/Documents/DJL", createdAt)).not.toBe(folder);
  });

  it("preserves Windows separators when the server root uses them", () => {
    expect(newChatWorkspaceFolderPath("C:\\Users\\tester\\Documents\\DJL", createdAt)).toMatch(
      /^C:\\Users\\tester\\Documents\\DJL\\2026-06-11\\[a-z0-9]{8}$/,
    );
  });

  it("tells whether a chat folder was made on a given day", () => {
    const root = "/Users/tester/Documents/DJL";
    const folder = newChatWorkspaceFolderPath(root, createdAt);
    expect(isChatWorkspaceFolderOfDay(folder, root, createdAt)).toBe(true);
    expect(isChatWorkspaceFolderOfDay(folder, root, new Date(2026, 5, 12, 0, 1))).toBe(false);
    expect(isChatWorkspaceFolderOfDay(`${folder}/deeper`, root, createdAt)).toBe(false);
    expect(isChatWorkspaceFolderOfDay(folder, "/elsewhere", createdAt)).toBe(false);
  });
});
