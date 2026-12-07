/**
 * Chat folders for new chats whose CLI starts before the first message is sent.
 *
 * A new chat runs in `<chat root>/<YYYY-MM-DD>/<short id>`, so warming its CLI means creating
 * that folder first. Only one new chat folder is warm at a time (the spare, or the draft on
 * screen). A draft that moves to another folder, starts somewhere else or is abandoned leaves
 * its warmed folder behind; it is removed when empty and nothing uses it.
 */
import { mkdir, rmdir } from "node:fs/promises";
import { isAbsolute, relative, sep } from "node:path";

/** Whether `cwd` is exactly a new chat's folder, `<chat root>/<YYYY-MM-DD>/<name>`. */
export const isNewChatFolder = (chatRoot: string, cwd: string): boolean => {
  const path = relative(chatRoot, cwd);
  if (!path || isAbsolute(path)) return false;
  const [date, slug, ...rest] = path.split(sep);
  return (
    rest.length === 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? "")
  );
};

export const makeChatFolderPrewarms = (options: {
  readonly chatRoot: string;
  /** Whether a running chat works in this folder. */
  readonly inUse: (folder: string) => Promise<boolean>;
  /** How long an unsent draft keeps its folder. */
  readonly idleMs: number;
}) => {
  const warmed = new Map<string, { folder: string; timer: ReturnType<typeof setTimeout> }>();

  // `rmdir` only removes an empty folder, so nothing written there is ever lost.
  const release = async (folder: string) => {
    if ([...warmed.values()].some((entry) => entry.folder === folder)) return;
    if (await options.inUse(folder)) return;
    await rmdir(folder).catch(() => undefined);
  };

  const forget = (threadId: string) => {
    const entry = warmed.get(threadId);
    if (!entry) return undefined;
    clearTimeout(entry.timer);
    warmed.delete(threadId);
    return entry.folder;
  };

  return {
    /**
     * Readies the folder a draft's CLI will start in; only a new chat's folder is created.
     * Returns the other drafts whose warmed folders this one replaced.
     */
    prepare: async (threadId: string, cwd: string): Promise<string[]> => {
      if (!isNewChatFolder(options.chatRoot, cwd)) return [];
      const previous = forget(threadId);
      const displaced = [...warmed.keys()];
      const displacedFolders = displaced.map(forget);
      await mkdir(cwd, { recursive: true });
      const timer = setTimeout(() => {
        if (warmed.get(threadId)?.timer !== timer) return;
        const folder = forget(threadId);
        if (folder) void release(folder);
      }, options.idleMs);
      timer.unref?.();
      warmed.set(threadId, { folder: cwd, timer });
      if (previous && previous !== cwd) await release(previous);
      for (const folder of displacedFolders) if (folder) await release(folder);
      return displaced;
    },
    /** The draft became a chat in `cwd`; a warmed folder it did not use is released. */
    started: async (threadId: string, cwd: string | undefined) => {
      const folder = forget(threadId);
      if (folder && folder !== cwd) await release(folder);
    },
    /** The app is quitting: no warmed folder will be used. */
    releaseAll: async () => {
      for (const threadId of warmed.keys()) {
        const folder = forget(threadId);
        if (folder) await release(folder);
      }
    },
  };
};
