// FILE: nativeSessionPrewarm.ts
// Purpose: Decide where a new chat's CLI starts before its first message is sent, and keep one
//          spare Claude CLI warm for the next Home chat.
// Layer: Web domain helper
// Exports: resolveSessionPrewarm, claudeRanInProjectFolder, each Home draft's folder, and the spare's lifecycle.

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

/**
 * Whether the user already sent Claude a message in the project's own folder. Starting Claude runs
 * the folder's hooks, so a folder it never ran in waits until the user begins to write.
 */
export function claudeRanInProjectFolder(
  chats: Iterable<{
    readonly projectId: string;
    readonly modelSelection: { readonly provider: ProviderKind };
    readonly session: { readonly provider: ProviderKind } | null;
    readonly worktreePath: string | null;
    readonly latestUserMessageAt: string | null;
  }>,
  projectId: string,
): boolean {
  for (const chat of chats)
    if (
      chat.projectId === projectId &&
      chat.latestUserMessageAt !== null &&
      chat.worktreePath === null &&
      (chat.session?.provider ?? chat.modelSelection.provider) === "claudeAgent"
    )
      return true;
  return false;
}

export function resolveSessionPrewarm(input: {
  readonly provider: ProviderKind;
  readonly isFirstMessage: boolean;
  /** A new chat that is on screen, in a folder Claude may start in (claudeRanInProjectFolder). */
  readonly isOpenDraft?: boolean;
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
  return input.isOpenDraft || input.prompt.trim() ? { cwd: workspace.cwd } : null;
}

/** Whether a draft holds anything to send: text, attachments, context or comments. */
export function holdsDraftContent(
  draft:
    | {
        readonly prompt: string;
        readonly images: readonly unknown[];
        readonly files: readonly unknown[];
        readonly persistedAttachments: readonly unknown[];
        readonly terminalContexts: readonly unknown[];
        readonly pastedTexts: readonly unknown[];
        readonly browserFindings: readonly unknown[];
        readonly assistantSelections: readonly unknown[];
        readonly fileComments: readonly unknown[];
      }
    | undefined,
): boolean {
  if (!draft) return false;
  return (
    draft.prompt.trim().length > 0 ||
    [
      draft.images,
      draft.files,
      draft.persistedAttachments,
      draft.terminalContexts,
      draft.pastedTexts,
      draft.browserFindings,
      draft.assistantSelections,
      draft.fileComments,
    ].some((items) => items.length > 0)
  );
}

/**
 * One Claude CLI kept warm for the next Home chat: a chat id and folder chosen ahead, started
 * with the settings the last Home draft used. A new Home chat takes that id, so it starts on the
 * CLI. The Home draft on screen is the spare while it is unsent; the server keeps only one new
 * chat warm, so the spare it replaces loses its CLI. Nothing is saved: a restart makes a new one.
 */
export function makeHomeChatSpare(deps: {
  readonly send: (request: ProviderSessionStartInput) => Promise<void>;
  readonly newThreadId: () => ThreadId;
}) {
  let spare: ThreadId | undefined;
  // What the server was last asked to warm, the replacement waiting to be sent, and the newest
  // settings for it.
  let sentKey: string | null = null;
  let pendingKey: string | null = null;
  let latest: ProviderSessionStartInput | null = null;
  // The settings the last Home draft asked for: what the next Home chat starts with.
  let template: ProviderSessionStartInput | null = null;
  let replaceTimer: ReturnType<typeof setTimeout> | undefined;
  let keepAlive: ReturnType<typeof setInterval> | undefined;
  // Chats that started on a spare: a late render of their draft must never claim them again.
  const taken = new Set<string>();

  const cancelReplace = () => {
    clearTimeout(replaceTimer);
    pendingKey = null;
  };
  const idle = () => {
    cancelReplace();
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
  const hold = (threadId?: ThreadId): ThreadId => {
    if (threadId && threadId !== spare && !taken.has(threadId)) {
      idle();
      spare = threadId;
    }
    spare ??= deps.newThreadId();
    return spare;
  };
  const isWarm = () => latest !== null && sentKey !== null;
  /**
   * Starts the spare's CLI; changed settings replace it once they stop changing. `resend` asks
   * again even for settings already sent (a Home draft appeared): the server may have lost the
   * spare, and it ignores a repeat it still has.
   */
  const warm = (request: ProviderSessionStartInput, options?: { readonly resend?: boolean }) => {
    if (request.threadId !== spare) return;
    latest = request;
    template = request;
    const key = JSON.stringify(request);
    if (key === sentKey) {
      cancelReplace();
      if (options?.resend) send(request);
    } else if (sentKey === null) {
      cancelReplace();
      send(request);
    } else if (key !== pendingKey) {
      cancelReplace();
      pendingKey = key;
      replaceTimer = setTimeout(() => {
        pendingKey = null;
        send(request);
      }, PREWARM_REPLACE_DEBOUNCE_MS);
    }
    keepAlive ??= setInterval(() => {
      if (latest) send(latest);
    }, SPARE_KEEPALIVE_MS);
  };

  /**
   * Warms a new spare like the last Home draft, once the one it had was used. A warm request
   * that fails is asked again by the keepalive, and by the next Home draft that appears.
   */
  const refill = (folderFor: (threadId: ThreadId) => string) => {
    if (!template || isWarm()) return;
    const threadId = hold();
    warm({ ...template, threadId, cwd: folderFor(threadId) });
  };

  return {
    /** The chat id the next new Home chat takes, so it starts on the spare. */
    threadId: () => spare,
    /** Makes the Home draft on screen the spare, or makes one when there is none. */
    hold,
    /** Whether the spare has settings to start with. */
    isWarm,
    /** Whether this chat already started on a spare. */
    isTaken: (threadId: ThreadId) => taken.has(threadId),
    warm,
    refill,
    /** Claude is not chosen or not signed in: the CLI closes, the chat id and folder stay. */
    drop: () => {
      template = null;
      if (!spare || !latest) return;
      const { provider, runtimeMode } = latest;
      const threadId = spare;
      const wasSent = sentKey !== null;
      idle();
      // A warm request with no folder tells the server to close what it warmed for the chat.
      if (wasSent) void deps.send({ threadId, provider, runtimeMode }).catch(() => undefined);
    },
    /**
     * The spare's chat started: it is used up, and the next one is warmed a moment later, once
     * that chat's CLI has the CPU to itself.
     */
    take: (threadId: ThreadId, folderFor?: (threadId: ThreadId) => string) => {
      if (threadId !== spare) return;
      taken.add(threadId);
      idle();
      spare = undefined;
      if (folderFor) setTimeout(() => refill(folderFor), SPARE_REFILL_DELAY_MS);
    },
  };
}
