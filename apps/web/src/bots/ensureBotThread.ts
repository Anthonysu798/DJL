// FILE: ensureBotThread.ts
// Purpose: The bot chat a routine posts into: the bot's latest chat in its home (not a
//          worktree chat), or a new local server chat when it has none. Never navigates. A
//          routine needs a real server thread (a heartbeat continues it), so a client-only draft
//          does not count, and the first routine on a bot with no chats creates an empty one.
// Layer: Web bots logic

import type { Bot, ProjectId, ThreadId } from "@djl/contracts";
import { GENERIC_CHAT_THREAD_TITLE } from "@djl/shared/chatThreads";

import { promoteThreadCreate } from "~/lib/threadCreatePromotion";
import { newCommandId, newThreadId } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";

import {
  botPermissionToRuntimeMode,
  pickLatestBotThread,
  pickLatestLocalBotThread,
} from "./botLogic";

const selectThreads = createSidebarThreadSummariesSelector();

/** The bot's latest unarchived server chat, if it has one (any kind; for opening the bot). */
export function latestBotThread(bot: Pick<Bot, "projectId">): ThreadId | null {
  return pickLatestBotThread(selectThreads(useStore.getState()), bot.projectId);
}

// One creation per bot at a time, so two quick routines share one new chat.
const creating = new Map<ProjectId, Promise<ThreadId>>();

export function ensureBotThread(bot: Bot): Promise<ThreadId> {
  const local = pickLatestLocalBotThread(selectThreads(useStore.getState()), bot.projectId);
  if (local) return Promise.resolve(local);
  const pending = creating.get(bot.projectId);
  if (pending) return pending;
  const created = createLocalBotThread(bot).finally(() => creating.delete(bot.projectId));
  creating.set(bot.projectId, created);
  return created;
}

async function createLocalBotThread(bot: Bot): Promise<ThreadId> {
  const threadId = newThreadId();
  // A local chat (no worktree) works in the project root, which is the bot's home. The generic
  // title is replaced by a generated one after the first turn, as with any new chat.
  const result = await promoteThreadCreate(
    {
      type: "thread.create",
      commandId: newCommandId(),
      threadId,
      projectId: bot.projectId,
      title: GENERIC_CHAT_THREAD_TITLE,
      modelSelection: bot.modelSelection,
      runtimeMode: botPermissionToRuntimeMode(bot.permission),
      interactionMode: "default",
      envMode: "local",
      branch: null,
      worktreePath: null,
      createdAt: new Date().toISOString(),
    },
    ensureNativeApi(),
  );
  if (result === "unavailable") throw new Error("The DJL server is not reachable.");
  return threadId;
}
