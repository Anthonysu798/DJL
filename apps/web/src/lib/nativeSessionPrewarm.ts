// FILE: nativeSessionPrewarm.ts
// Purpose: Decide where a new chat's CLI starts before its first message is sent, and keep one
//          spare Claude CLI warm for the next Home chat.
// Layer: Web domain helper
// Exports: resolveSessionPrewarm, each Home draft's folder, and the spare's lifecycle.

import type { ProviderKind, ProviderSessionStartInput, ThreadId } from "@djl/contracts";
import { workspaceRootsEqual } from "@djl/shared/threadWorkspace";

import { isChatWorkspaceFolderOfDay, newChatWorkspaceFolderPath } from "./chatWorkspaceFolders";

/** Providers whose CLI is started ahead of a new chat's first message. */
const PREWARM_PROVIDERS: ReadonlySet<ProviderKind> = new Set(["claudeAgent"]);
/** Settings changed this close together replace the spare's CLI once. */
export const PREWARM_REPLACE_DEBOUNCE_MS = 800;
/** How long after a Home chat starts the next spare is warmed, leaving that chat the CPU. */
export const SPARE_REFILL_DELAY_MS = 2_000;
/** The server closes a warm CLI idle for ten minutes; the spare is kept alive inside that. */
export const SPARE_KEEPALIVE_MS = 4 * 60_000;
const SPARE_STORAGE_KEY = "djl.homeChatSpare.v1";

export type PrewarmWorkspace =
  /** A Home chat: it runs in a dated folder of its own. */
  | {
      readonly kind: "new-chat";
      readonly chatWorkspaceRoot: string;
      readonly existingWorkspaceRoots: readonly string[];
    }
  /** A chat whose folder is already known. */
  | { readonly kind: "folder"; readonly cwd: string };

const isTaken = (cwd: string, existingWorkspaceRoots: readonly string[]) =>
  existingWorkspaceRoots.some((root) => workspaceRootsEqual(root, cwd));

const chatFolders = new Map<string, string>();

/**
 * The folder a Home draft will run in. It is chosen once, so the draft's CLI can start there
 * before anything is typed; a new one is chosen when another chat took it or the day changed.
 */
export function chatFolderFor(
  threadId: string,
  chatWorkspaceRoot: string,
  now: Date,
  existingWorkspaceRoots: readonly string[],
): string {
  const held = chatFolders.get(threadId);
  if (
    held &&
    isChatWorkspaceFolderOfDay(held, chatWorkspaceRoot, now) &&
    !isTaken(held, existingWorkspaceRoots)
  )
    return held;
  const cwd = newChatWorkspaceFolderPath(chatWorkspaceRoot, now);
  chatFolders.set(threadId, cwd);
  return cwd;
}

export function forgetChatFolder(threadId: string): void {
  chatFolders.delete(threadId);
}

export function resolveSessionPrewarm(input: {
  readonly provider: ProviderKind;
  readonly isFirstMessage: boolean;
  readonly prompt: string;
  readonly threadId: string;
  readonly workspace: PrewarmWorkspace | null;
  readonly now: Date;
}): { readonly cwd: string } | null {
  const { workspace } = input;
  if (!PREWARM_PROVIDERS.has(input.provider) || !input.isFirstMessage || !workspace) return null;
  if (workspace.kind === "new-chat")
    return {
      cwd: chatFolderFor(
        input.threadId,
        workspace.chatWorkspaceRoot,
        input.now,
        workspace.existingWorkspaceRoots,
      ),
    };
  return input.prompt.trim() ? { cwd: workspace.cwd } : null;
}

type SpareStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * One Claude CLI kept warm for the next Home chat: a chat id and folder chosen ahead, started
 * with the settings the chat will use. A new Home chat takes that id, so it starts on the CLI.
 * The Home draft on screen is the spare while it is unsent; the server keeps only one new chat
 * warm, so the spare it replaces loses its CLI.
 */
export function makeHomeChatSpare(deps: {
  readonly send: (request: ProviderSessionStartInput) => Promise<void>;
  readonly newThreadId: () => ThreadId;
  readonly storage: SpareStorage | null;
}) {
  let spare: ThreadId | undefined;
  // What the server was last asked to warm, and the newest settings for it.
  let sentKey: string | null = null;
  let latest: ProviderSessionStartInput | null = null;
  let replaceTimer: ReturnType<typeof setTimeout> | undefined;
  let keepAlive: ReturnType<typeof setInterval> | undefined;

  try {
    const saved = JSON.parse(deps.storage?.getItem(SPARE_STORAGE_KEY) ?? "null") as {
      threadId?: ThreadId;
      cwd?: string;
    } | null;
    if (saved?.threadId && saved.cwd) {
      spare = saved.threadId;
      chatFolders.set(saved.threadId, saved.cwd);
    }
  } catch {
    // A spare that cannot be read is made again.
  }

  const save = () => {
    const cwd = spare && chatFolders.get(spare);
    try {
      if (cwd) deps.storage?.setItem(SPARE_STORAGE_KEY, JSON.stringify({ threadId: spare, cwd }));
      else deps.storage?.removeItem(SPARE_STORAGE_KEY);
    } catch {
      // Without storage the spare is simply made again after a restart.
    }
  };
  const idle = () => {
    clearTimeout(replaceTimer);
    clearInterval(keepAlive);
    keepAlive = undefined;
    sentKey = null;
    latest = null;
  };
  const send = (request: ProviderSessionStartInput) => {
    const key = JSON.stringify(request);
    sentKey = key;
    void deps.send(request).catch(() => {
      if (sentKey === key) sentKey = null;
    });
  };

  return {
    /** The chat id the next new Home chat takes, so it starts on the spare. */
    threadId: () => spare,
    /** Makes the Home draft on screen the spare, or makes one when there is none. */
    hold: (threadId?: ThreadId): ThreadId => {
      if (threadId && threadId !== spare) {
        idle();
        spare = threadId;
      }
      spare ??= deps.newThreadId();
      save();
      return spare;
    },
    /** Whether the spare has settings to start with. */
    isWarm: () => latest !== null && sentKey !== null,
    /** Starts the spare's CLI; changed settings replace it once they stop changing. */
    warm: (request: ProviderSessionStartInput) => {
      if (request.threadId !== spare) return;
      latest = request;
      save();
      clearTimeout(replaceTimer);
      const key = JSON.stringify(request);
      if (key === sentKey) return;
      if (sentKey === null) send(request);
      else replaceTimer = setTimeout(() => send(request), PREWARM_REPLACE_DEBOUNCE_MS);
      keepAlive ??= setInterval(() => {
        if (latest) send(latest);
      }, SPARE_KEEPALIVE_MS);
    },
    /** Claude is not chosen or not signed in: the CLI closes, the chat id and folder stay. */
    drop: () => {
      if (!spare || !latest) return;
      const { provider, runtimeMode } = latest;
      const threadId = spare;
      const wasSent = sentKey !== null;
      idle();
      // A warm request with no folder tells the server to close what it warmed for the chat.
      if (wasSent) void deps.send({ threadId, provider, runtimeMode }).catch(() => undefined);
    },
    /** The spare's chat started: it is used up. */
    take: (threadId: ThreadId) => {
      if (threadId !== spare) return;
      idle();
      spare = undefined;
      save();
    },
  };
}

export type HomeChatSpare = ReturnType<typeof makeHomeChatSpare>;
