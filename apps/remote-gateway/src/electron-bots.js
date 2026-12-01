// FILE: electron-bots.js
// Purpose: Gives the paired phone its DJL Bots: maps djl/bots/* requests onto the backend (the
//          roster with each bot's latest chat and status, and a new chat in a bot's home), and
//          tells the chat list which projects belong to bots.
// Layer: CLI helper
// Exports: createElectronBots
// Depends on: nothing

const BOTS_LIST = "bots.list";
// botPermissionToRuntimeMode in apps/web/src/bots/botLogic.ts.
const RUNTIME_MODE_BY_PERMISSION = { ask: "approval-required", auto: "full-access" };
// GENERIC_CHAT_THREAD_TITLE in packages/shared: the server replaces it after the first turn.
const NEW_CHAT_TITLE = "New thread";

// `readThreads` returns the snapshot's unarchived threads; `dispatchCommand` is the adapter's own
// orchestration helper, so a new bot chat is created like any other chat.
function createElectronBots({ request, readThreads, dispatchCommand, now }) {
  const listBots = async () => (await request(BOTS_LIST, {})).bots || [];

  // Asked on every chat list rather than kept, so a bot made or deleted since is right. A failed
  // read only loses the tags: the chat list itself must still load.
  async function botIdsByProject() {
    const bots = await listBots().catch(() => []);
    return new Map(bots.map((bot) => [bot.projectId, { botId: bot.id, botName: bot.name }]));
  }

  // A chat started in a bot's home (the phone's New chat or /clear in a bot chat) is that bot's:
  // its AI and its access, never the phone's. Null for any other project.
  async function botChatSettings(projectId) {
    const bot = (await listBots().catch(() => [])).find((entry) => entry.projectId === projectId);
    if (!bot) return null;
    return {
      botId: bot.id,
      botName: bot.name,
      modelSelection: bot.modelSelection,
      runtimeMode: RUNTIME_MODE_BY_PERMISSION[bot.permission] || "full-access",
    };
  }

  // The roster as the desktop orders it: pinned, then the rest, then hidden; each by its latest
  // chat. Only the emoji and color travel: an uploaded photo is a large data URL.
  async function list() {
    const [bots, threads] = await Promise.all([listBots(), readThreads()]);
    const latest = latestThreadByProject(threads);
    const rows = bots.map((bot) => {
      const thread = latest.get(bot.projectId) || null;
      return {
        bot,
        activity: thread ? activityOf(thread) : null,
        row: {
          id: bot.id,
          name: bot.name,
          description: bot.description,
          emoji: bot.avatar?.emoji,
          color: bot.avatar?.color,
          projectId: bot.projectId,
          latestThreadId: thread?.id ?? null,
          status: botStatus(thread),
          pinned: bot.pinned === true,
          hidden: bot.hidden === true,
        },
      };
    });
    rows.sort(
      (a, b) =>
        rank(a.bot) - rank(b.bot) ||
        compareDesc(a.activity, b.activity) ||
        String(b.bot.createdAt).localeCompare(String(a.bot.createdAt)),
    );
    return { bots: rows.map((entry) => entry.row) };
  }

  // The same chat the desktop makes for a bot (ensureBotThread.ts): local, in the bot's home,
  // on the bot's AI, with the access its permission gives.
  async function newChat(params, mutation) {
    const botId = typeof params.botId === "string" ? params.botId.trim() : "";
    const bot = (await listBots()).find((entry) => entry.id === botId);
    if (!bot) throw new Error("This bot was not found. Refresh the list and try again.");
    const threadId = mutation.entityId("djl-thread", "thread");
    await dispatchCommand(
      {
        type: "thread.create",
        commandId: mutation.commandId("bot-new-chat"),
        threadId,
        projectId: bot.projectId,
        title: NEW_CHAT_TITLE,
        modelSelection: bot.modelSelection,
        runtimeMode: RUNTIME_MODE_BY_PERMISSION[bot.permission] || "full-access",
        interactionMode: "default",
        envMode: "local",
        branch: null,
        worktreePath: null,
        lastKnownPr: null,
        createdAt: now(),
      },
      mutation,
    );
    return { threadId };
  }

  // Returns undefined for a method that is not a bot method.
  function handleRequest(method, params, mutation) {
    switch (method) {
      case "djl/bots/list":
        return list();
      case "djl/bots/newChat":
        return newChat(params || {}, mutation);
      default:
        return undefined;
    }
  }

  return { handleRequest, botIdsByProject, botChatSettings };
}

// The desktop's pickLatestBotThread: last user message, else last update, else creation.
function activityOf(thread) {
  return String(thread.latestUserMessageAt || thread.updatedAt || thread.createdAt || "");
}

function latestThreadByProject(threads) {
  const latest = new Map();
  for (const thread of threads) {
    const previous = latest.get(thread.projectId);
    if (!previous || activityOf(thread) > activityOf(previous))
      latest.set(thread.projectId, thread);
  }
  return latest;
}

/**
 * What the bot is doing, read from its latest chat, highest priority first (the desktop's
 * deriveBotPresence, spec D3):
 * - "waiting": the chat has a pending approval or question on a session that can still answer it.
 * - "failed": the latest turn ended in an error.
 * - "working": the session is starting or running.
 * - "idle": anything else, including no chat. The desktop's "done" means "finished and not yet
 *   seen", and only the phone knows what it has seen, so the gateway never sends "done": the phone
 *   compares the chat's `updatedAt` in thread/list with when it last opened it.
 */
function botStatus(thread) {
  if (!thread) return "idle";
  const sessionStatus = thread.session?.status;
  const canAnswer = sessionStatus !== "error" && sessionStatus !== "stopped";
  if ((thread.hasPendingApprovals || thread.hasPendingUserInput) && canAnswer) return "waiting";
  if (thread.latestTurn?.state === "error") return "failed";
  if (sessionStatus === "running" || sessionStatus === "starting") return "working";
  return "idle";
}

function rank(bot) {
  if (bot.hidden) return 2;
  return bot.pinned ? 0 : 1;
}

// Newest first; a bot without chats goes after every bot with one.
function compareDesc(a, b) {
  if (a && b) return b.localeCompare(a);
  if (a) return -1;
  if (b) return 1;
  return 0;
}

module.exports = { createElectronBots };
