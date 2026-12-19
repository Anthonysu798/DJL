// FILE: electron-bots.js
// Purpose: Gives the paired phone its DJL Bots: maps djl/bots/* requests onto the backend (the
//          roster with each bot's latest chat and status, a new chat in a bot's home, a bot's
//          settings, memory, routines and nightly memory tidy-up, the drafts bots asked the
//          person to approve, the business profile every bot reads, and a new bot from a
//          template with its plugins and routines), and tells the chat list which projects
//          belong to bots.
// Layer: CLI helper
// Exports: createElectronBots
// Depends on: nothing

const BOTS_LIST = "bots.list";
const BOTS_UPDATE = "bots.update";
const BOTS_READ_HOME = "bots.readHome";
const BOTS_WRITE_MEMORY = "bots.writeMemory";
const AUTOMATION_LIST = "automation.list";
const AUTOMATION_CREATE = "automation.create";
const AUTOMATION_UPDATE = "automation.update";
const AUTOMATION_DELETE = "automation.delete";
const AUTOMATION_RUN_NOW = "automation.runNow";
const BOTS_APPROVALS_LIST = "bots.approvals.list";
const BOTS_APPROVALS_RESOLVE = "bots.approvals.resolve";
// BOT_APPROVAL_BODY_MAX in packages/contracts/src/bots.ts.
const APPROVAL_BODY_MAX = 8_000;
const BOTS_LIST_PRESETS = "bots.listPresets";
const BOTS_CREATE_FROM_PRESET = "bots.createFromPreset";
const PLUGINS_GET_SNAPSHOT = "plugins.getSnapshot";
// The desktop's own screen allow-list (remoteGatewayRuntime.ts) checks the same shape.
const PLUGIN_ID = /^[A-Za-z0-9:._-]{1,200}$/;
// BOT_PERMISSION_DEFAULT in packages/contracts/src/bots.ts: a new bot acts on its own.
const NEW_BOT_PERMISSION = "auto";
const STARTERS_MAX = 3;
const STARTER_MAX = 200;
const BOTS_PROFILE_GET = "bots.profile.get";
const BOTS_PROFILE_SET = "bots.profile.set";
// BusinessProfile in packages/contracts/src/bots.ts: each field and its longest length.
const PROFILE_FIELDS = {
  site: 200,
  business: 1_000,
  products: 1_000,
  customers: 1_000,
  competitors: 1_000,
  tone: 1_000,
  notes: 2_000,
};
const BOT_NOT_FOUND = "This bot was not found. Refresh the list and try again.";
const ROUTINE_NOT_FOUND = "This routine was not found. Refresh and try again.";
// botPermissionToRuntimeMode in packages/shared/src/botRoutines.ts.
const RUNTIME_MODE_BY_PERMISSION = { ask: "approval-required", auto: "full-access" };
// GENERIC_CHAT_THREAD_TITLE in packages/shared: the server replaces it after the first turn.
const NEW_CHAT_TITLE = "New thread";
// The limits in packages/contracts/src/bots.ts (BOT_LIMITS.routines and the field schemas).
const ROUTINE_LIMIT = 20;
const NAME_MAX = 64;
const DESCRIPTION_MAX = 200;
const EMOJI_MAX = 16;
const SOUL_MAX = 20_000;
const MEMORY_MAX = 50_000;
// oxlint-disable-next-line no-control-regex -- Names and descriptions stay on one line.
const SINGLE_LINE = /^[^\u0000-\u001F\u007F\u2028\u2029]*$/;
const COLOR = /^#[0-9A-Fa-f]{6}$/;
// BOT_MASCOTS and BOT_BUDDIES in packages/contracts/src/bots.ts: the
// earlier animals still save, and the phone picks from the buddies.
const MASCOTS = new Set([
  "fox",
  "owl",
  "panda",
  "bunny",
  "cat",
  "penguin",
  "bear",
  "octopus",
  "bee",
  "frog",
  "koala",
  "dragon",
  "robot",
  "unicorn",
  "hedgehog",
  "otter",
  "pip",
  "nimbus",
  "mango",
  "inky",
  "skip",
  "scout",
  "ruby",
  "mimi",
  "sunny",
  "pico",
  "dew",
  "tango",
  "flint",
  "bibi",
  "ash",
  "reel",
  "loop",
  "blue",
  "tink",
  "dawn",
  "ray",
  "dash",
  "pose",
  "hex",
  "kiko",
  "cooper",
  "guard",
  "tide",
  "fern",
  "sprig",
  "luma",
  "moss",
  "peach",
  "mint",
  "rush",
  "snow",
  "bloom",
  "stella",
  "val",
  "bo",
  "clover",
  "muse",
  "nova",
  "bean",
  "kit",
  "sol",
  "dot",
  "juno",
]);
// The web's routine form (NewRoutineDialog.tsx, automationForm.ts).
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const EVERY_HOURS_MAX = 168;
const ROUTINE_NAME_MAX = 60;
// The nightly memory tidy-up, word for word as packages/shared/src/botRoutines.ts makes it: the
// marker leads the prompt so the switch finds its routine again.
const TIDY_MEMORY_NAME = "Tidy memory";
const TIDY_MEMORY_MARKER = "[djl:tidy-memory]";
const TIDY_MEMORY_PROMPT = [
  TIDY_MEMORY_MARKER,
  "Tidy your memory file, MEMORY.md.",
  "Merge lines that say the same thing into one, and drop duplicates.",
  "Drop lines that are stale: out of date, replaced by a newer line, or no longer true.",
  "Keep every dated fact, with its date.",
  "Never add new facts, and change no other file.",
  "When you are done, reply with one short line saying what you changed.",
].join("\n");
// The prompt as the first build shipped it (no marker), still recognized.
const LEGACY_TIDY_MEMORY_PROMPT = TIDY_MEMORY_PROMPT.slice(TIDY_MEMORY_MARKER.length + 1);

// `readThreads` returns the snapshot's unarchived threads; `dispatchCommand` is the adapter's own
// orchestration helper, so a new bot chat is created like any other chat. `effortKeyFor` names
// the model option a provider keeps its thinking effort under. `defaultModel` is the AI a new
// chat from the phone starts on; `openPluginScreen` shows a plugin's page on the desktop and
// says whether there was one to show it on.
function createElectronBots({
  request,
  readThreads,
  dispatchCommand,
  now,
  effortKeyFor,
  defaultModel,
  openPluginScreen,
}) {
  const listBots = async () => (await request(BOTS_LIST, {})).bots || [];

  async function findBot(botId) {
    const id = typeof botId === "string" ? botId.trim() : "";
    const bot = (await listBots()).find((entry) => entry.id === id);
    if (!bot) throw new Error(BOT_NOT_FOUND);
    return bot;
  }

  async function latestThreadOf(bot) {
    return latestThreadByProject(await readThreads()).get(bot.projectId) || null;
  }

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
  // chat. Only the emoji, color and mascot id travel: an uploaded photo is a large data URL.
  async function list() {
    const [bots, threads] = await Promise.all([listBots(), readThreads()]);
    const latest = latestThreadByProject(threads);
    const rows = bots.map((bot) => {
      const thread = latest.get(bot.projectId) || null;
      return { bot, activity: thread ? activityOf(thread) : null, row: rowOf(bot, thread) };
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
    return { threadId: await createBotThread(await findBot(params.botId), mutation) };
  }

  async function createBotThread(bot, mutation) {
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
    return threadId;
  }

  // The list row plus everything the phone's bot sheet shows and changes.
  function settingsRow(bot, thread) {
    const selection = bot.modelSelection;
    const effortKey = selection ? effortKeyFor(selection.provider) : undefined;
    return {
      ...rowOf(bot, thread),
      permission: bot.permission === "ask" ? "ask" : "auto",
      computerUse: bot.computerUse === true,
      voice: { autoRead: bot.voice?.autoRead === true, rate: bot.voice?.rate ?? 1 },
      model: selection
        ? {
            provider: selection.provider,
            model: selection.model,
            effort: (effortKey && selection.options?.[effortKey]) || null,
          }
        : null,
      starters: bot.starters || [],
    };
  }

  // A bot's routines are every automation in its project, oldest first (useBotRoutines.ts).
  async function projectAutomations(projectId) {
    return (await projectAutomationList(projectId)).definitions;
  }

  async function projectAutomationList(projectId) {
    const list = await request(AUTOMATION_LIST, { projectId });
    return {
      definitions: (list.definitions || [])
        .filter((definition) => definition.projectId === projectId)
        .toSorted((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))),
      runs: (list.runs || []).filter((run) => run.projectId === projectId),
    };
  }

  async function get(params) {
    const bot = await findBot(params.botId);
    const [thread, home, { definitions: automations, runs }] = await Promise.all([
      latestThreadOf(bot),
      request(BOTS_READ_HOME, { botId: bot.id }),
      projectAutomationList(bot.projectId),
    ]);
    // On only while it runs, like the desktop's switch: a paused tidy-up reads as off.
    const tidy = automations.find(isTidyRoutine);
    return {
      bot: settingsRow(bot, thread),
      soul: home.soul ?? "",
      memory: home.memory ?? "",
      tidy: tidy?.enabled === true,
      routines: automations
        .filter((entry) => !isTidyRoutine(entry))
        .map((definition) => routineRow(definition, runs)),
    };
  }

  // Only the fields sent change. Every check runs before anything is saved.
  async function update(params) {
    const bot = await findBot(params.botId);
    const input = { botId: bot.id };
    const has = (key) => params[key] !== undefined;
    if (has("name")) {
      const name = typeof params.name === "string" ? params.name.trim() : "";
      if (!name || name.length > NAME_MAX || !SINGLE_LINE.test(name))
        throw new Error(`A bot's name is 1 to ${NAME_MAX} characters on one line.`);
      input.name = name;
    }
    if (has("description")) {
      const description = typeof params.description === "string" ? params.description.trim() : null;
      if (
        description == null ||
        description.length > DESCRIPTION_MAX ||
        !SINGLE_LINE.test(description)
      )
        throw new Error(`What a bot does is up to ${DESCRIPTION_MAX} characters on one line.`);
      input.description = description;
    }
    if (has("emoji") || has("color") || has("mascot")) {
      const emoji = has("emoji") && typeof params.emoji === "string" ? params.emoji.trim() : "";
      if (has("emoji") && (!emoji || emoji.length > EMOJI_MAX)) throw new Error("Pick an emoji.");
      if (has("color") && !COLOR.test(params.color)) throw new Error("Pick a color like #3366FF.");
      if (has("mascot") && params.mascot !== null && !MASCOTS.has(params.mascot))
        throw new Error("Pick one of the mascots.");
      // A new emoji means the person picked an emoji, so the mascot goes; a color keeps it.
      const emojiChanged = has("emoji") && emoji !== bot.avatar?.emoji;
      // A new look replaces an uploaded photo, or the change would not show.
      input.avatar = {
        emoji: has("emoji") ? emoji : bot.avatar?.emoji,
        color: has("color") ? params.color : bot.avatar?.color,
        image: null,
        mascot: has("mascot") ? params.mascot : emojiChanged ? null : (bot.avatar?.mascot ?? null),
      };
    }
    for (const key of ["pinned", "hidden", "computerUse", "autoRead"]) {
      if (has(key) && typeof params[key] !== "boolean")
        throw new Error(`${key} must be on or off.`);
    }
    if (has("pinned")) input.pinned = params.pinned;
    if (has("hidden")) input.hidden = params.hidden;
    if (has("permission")) {
      if (params.permission !== "ask" && params.permission !== "auto")
        throw new Error('Permission is "ask" or "auto".');
      input.permission = params.permission;
    }
    if (has("computerUse")) input.computerUse = params.computerUse;
    if (has("rate") && !Number.isFinite(params.rate)) throw new Error("The speed is a number.");
    if (has("autoRead") || has("rate")) {
      input.voice = {
        autoRead: false,
        voiceName: null,
        rate: 1,
        ...bot.voice,
        ...(has("autoRead") ? { autoRead: params.autoRead } : {}),
        ...(has("rate") ? { rate: Math.min(2, Math.max(0.5, params.rate)) } : {}),
      };
    }
    if (has("model")) input.modelSelection = modelSelectionOf(params.model, bot.modelSelection);
    if (has("soul")) {
      if (typeof params.soul !== "string" || params.soul.length > SOUL_MAX)
        throw new Error(`A bot's personality is up to ${SOUL_MAX} characters.`);
      input.soul = params.soul;
    }
    const updated = await request(BOTS_UPDATE, input);
    return { bot: settingsRow(updated, await latestThreadOf(updated)) };
  }

  // The effort goes under the provider's own option key; the provider's other options stay.
  function modelSelectionOf(model, current) {
    const provider = typeof model?.provider === "string" ? model.provider.trim() : "";
    const slug = typeof model?.model === "string" ? model.model.trim() : "";
    const effort = typeof model?.effort === "string" ? model.effort.trim() : "";
    if (!provider || !slug) throw new Error("Pick a model.");
    const key = effortKeyFor(provider);
    const options = current?.provider === provider ? { ...current.options } : {};
    if (key) delete options[key];
    if (key && effort) options[key] = effort;
    return { provider, model: slug, ...(Object.keys(options).length ? { options } : {}) };
  }

  async function writeMemory(params) {
    const bot = await findBot(params.botId);
    if (typeof params.memory !== "string" || params.memory.length > MEMORY_MAX)
      throw new Error(`A bot's memory is up to ${MEMORY_MAX} characters.`);
    await request(BOTS_WRITE_MEMORY, { botId: bot.id, memory: params.memory });
    return { ok: true };
  }

  // The web's routineName: one line, up to 60 characters; a longer one is cut at the last word
  // that fits (or at 59 when there's no space to cut at) and ends in "…".
  function routineName(text) {
    const line = text.replace(/\s+/g, " ").trim();
    if (line.length <= ROUTINE_NAME_MAX) return line;
    const cut = line.slice(0, ROUTINE_NAME_MAX - 1);
    const space = cut.lastIndexOf(" ");
    const head = space >= ROUTINE_NAME_MAX / 2 ? cut.slice(0, space) : cut;
    return `${head.replace(/[\s,.;:]+$/, "")}…`;
  }

  async function createRoutine(params, mutation) {
    const bot = await findBot(params.botId);
    const instruction = typeof params.instruction === "string" ? params.instruction.trim() : "";
    if (!instruction) throw new Error("Say what the routine should do.");
    const schedule = routineSchedule(params.when, params.timezone);
    const automations = await projectAutomations(bot.projectId);
    const routine = await createBotAutomation(bot, automations, mutation, {
      name: routineName(
        typeof params.name === "string" && params.name.trim() ? params.name : instruction,
      ),
      prompt: instruction,
      schedule,
      confirmFullAccess: params.confirmFullAccess === true,
    });
    return { routine: routineRow(routine) };
  }

  // The web's botAutomationInput: a heartbeat in the bot's project that continues its latest
  // home chat (one is made when it has none), on the bot's AI and access.
  async function createBotAutomation(bot, automations, mutation, routine) {
    const runtimeMode = RUNTIME_MODE_BY_PERMISSION[bot.permission] || "full-access";
    // The phone shows its own full-access warning for this.
    if (runtimeMode === "full-access" && !routine.confirmFullAccess)
      throw new Error("confirm-full-access");
    if (automations.length >= ROUTINE_LIMIT)
      throw new Error(`A bot can have ${ROUTINE_LIMIT} routines. Delete one to add another.`);
    const local = (await readThreads()).filter((thread) => thread.worktreePath == null);
    const latest = latestThreadByProject(local).get(bot.projectId);
    const threadId = latest ? latest.id : await createBotThread(bot, mutation);
    return request(AUTOMATION_CREATE, {
      projectId: bot.projectId,
      sourceThreadId: null,
      name: routine.name,
      prompt: routine.prompt,
      schedule: routine.schedule,
      enabled: true,
      modelSelection: bot.modelSelection,
      runtimeMode,
      interactionMode: "default",
      worktreeMode: "auto",
      mode: "heartbeat",
      targetThreadId: threadId,
      maxIterations: null,
      stopOnError: false,
      completionPolicy: { type: "none" },
      acknowledgedRisks: runtimeMode === "full-access" ? ["full-access"] : [],
    });
  }

  // The web's routineSchedule, after the checks its routine form makes. A phone that cannot
  // name its time zone gets this computer's, which is the one the web uses.
  function routineSchedule(when, timezone) {
    const zone =
      (typeof timezone === "string" && timezone.trim()) ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      "UTC";
    const kind = when?.kind;
    if (
      (kind === "daily" || kind === "weekdays" || kind === "weekly") &&
      !TIME_OF_DAY.test(when.time)
    )
      throw new Error("Pick a time like 09:30.");
    switch (kind) {
      case "daily":
      case "weekdays":
        return { type: kind, timeOfDay: when.time, timezone: zone };
      case "weekly":
        if (!Number.isInteger(when.day) || when.day < 0 || when.day > 6)
          throw new Error("Pick a day of the week.");
        return { type: "weekly", dayOfWeek: when.day, timeOfDay: when.time, timezone: zone };
      case "every":
        if (!Number.isInteger(when.hours) || when.hours < 1 || when.hours > EVERY_HOURS_MAX)
          throw new Error(`Pick every 1 to ${EVERY_HOURS_MAX} hours.`);
        return { type: "interval", everySeconds: when.hours * 3600 };
      case "once": {
        // The phone sends a wall time on this computer's clock; older phones send an instant.
        const at =
          typeof when.date === "string"
            ? wallTimeToUtc(when.date, when.time, zone)
            : typeof when.at === "string"
              ? Date.parse(when.at)
              : Number.NaN;
        if (!Number.isFinite(at)) throw new Error("Pick a date and time.");
        if (at <= Date.parse(now())) throw new Error("Pick a time in the future.");
        return { type: "once", runAt: new Date(at).toISOString() };
      }
      default:
        throw new Error("Pick when the routine runs.");
    }
  }

  // Routine methods name an automation by id; only one in a bot's project is the phone's.
  async function findBotRoutine(routineId) {
    const id = typeof routineId === "string" ? routineId.trim() : "";
    const [bots, list] = await Promise.all([listBots(), request(AUTOMATION_LIST, {})]);
    const projects = new Set(bots.map((bot) => bot.projectId));
    const routine = (list.definitions || []).find((definition) => definition.id === id);
    if (!id || !routine || !projects.has(routine.projectId)) throw new Error(ROUTINE_NOT_FOUND);
    return routine;
  }

  async function setRoutineEnabled(params) {
    if (typeof params.enabled !== "boolean") throw new Error("enabled must be on or off.");
    const routine = await findBotRoutine(params.routineId);
    return {
      routine: routineRow(
        await request(AUTOMATION_UPDATE, { id: routine.id, enabled: params.enabled }),
      ),
    };
  }

  async function runRoutineNow(params) {
    const routine = await findBotRoutine(params.routineId);
    await request(AUTOMATION_RUN_NOW, { automationId: routine.id });
    return { ok: true };
  }

  async function deleteRoutine(params) {
    const routine = await findBotRoutine(params.routineId);
    await request(AUTOMATION_DELETE, { id: routine.id });
    return { ok: true };
  }

  // The desktop's "Tidy memory every night" switch: on resumes a paused tidy-up or makes one
  // (daily at 03:00 with the fixed prompt), off deletes it.
  async function setTidy(params, mutation) {
    const bot = await findBot(params.botId);
    if (typeof params.enabled !== "boolean") throw new Error("enabled must be on or off.");
    const automations = await projectAutomations(bot.projectId);
    const tidy = automations.find(isTidyRoutine);
    if (!params.enabled) {
      if (tidy) await request(AUTOMATION_DELETE, { id: tidy.id });
    } else if (tidy) {
      if (!tidy.enabled) await request(AUTOMATION_UPDATE, { id: tidy.id, enabled: true });
    } else {
      await createBotAutomation(bot, automations, mutation, {
        name: TIDY_MEMORY_NAME,
        prompt: TIDY_MEMORY_PROMPT,
        schedule: routineSchedule({ kind: "daily", time: "03:00" }, params.timezone),
        confirmFullAccess: params.confirmFullAccess === true,
      });
    }
    return { tidy: params.enabled };
  }

  // The drafts bots asked to send (djl_request_approval), pending first, each with its bot's
  // look. A draft keeps showing after its bot is gone, without one.
  async function listApprovals() {
    const [bots, result] = await Promise.all([listBots(), request(BOTS_APPROVALS_LIST, {})]);
    const byId = new Map(bots.map((entry) => [entry.id, entry]));
    return {
      approvals: (result.approvals || []).map((approval) => {
        const owner = byId.get(approval.botId);
        return {
          ...approval,
          botName: owner?.name ?? null,
          emoji: owner?.avatar?.emoji ?? null,
          color: owner?.avatar?.color ?? null,
          mascot: owner?.avatar?.mascot ?? null,
        };
      }),
    };
  }

  // The person's answer, from their own phone. The computer refuses a second answer.
  async function resolveApproval(params) {
    const id = typeof params.id === "string" ? params.id.trim() : "";
    if (!id) throw new Error("This draft was not found. Refresh and try again.");
    if (params.action !== "approve" && params.action !== "skip")
      throw new Error('The answer is "approve" or "skip".');
    const input = { id, action: params.action };
    if (params.action === "approve" && params.body !== undefined) {
      const body = typeof params.body === "string" ? params.body.trim() : "";
      if (!body || body.length > APPROVAL_BODY_MAX)
        throw new Error(`The text to send is 1 to ${APPROVAL_BODY_MAX} characters.`);
      input.body = body;
    }
    return { approval: await request(BOTS_APPROVALS_RESOLVE, input) };
  }

  async function getProfile() {
    return { profile: await request(BOTS_PROFILE_GET, {}) };
  }

  // The whole profile is replaced: a field left out or empty is cleared. The computer then
  // rewrites every bot's instructions with it.
  async function setProfile(params) {
    const profile = {};
    for (const [field, max] of Object.entries(PROFILE_FIELDS)) {
      const value = params[field] ?? "";
      if (typeof value !== "string") throw new Error("Each business profile field is text.");
      const text = value.trim();
      if (text.length > max) throw new Error(`Keep each field under ${max} characters.`);
      if (field === "site" && !SINGLE_LINE.test(text)) throw new Error("The website is one line.");
      profile[field] = text;
    }
    return { profile: await request(BOTS_PROFILE_SET, profile) };
  }

  // The desktop's templates with each plugin's name and state on this computer. Only plugins its
  // catalog has (as in the New bot dialog); a catalog that can't be read only loses the plugins.
  async function templates() {
    const [{ presets }, snapshot] = await Promise.all([
      request(BOTS_LIST_PRESETS, {}),
      request(PLUGINS_GET_SNAPSHOT, {}).catch(() => null),
    ]);
    return {
      templates: (presets || []).map((preset) => ({
        id: preset.id,
        emoji: preset.emoji,
        mascot: preset.mascot,
        color: preset.color,
        plugins: snapshot
          ? (preset.plugins || []).flatMap((id) => {
              const entry = catalogEntry(snapshot, id);
              return entry
                ? [
                    {
                      id,
                      name: entry.displayName || entry.name || id,
                      connected: pluginReady(snapshot, entry),
                    },
                  ]
                : [];
            })
          : [],
        routines: (preset.routines || []).map(({ id, when }) => ({ id, when })),
      })),
    };
  }

  // A bot from a template, in the phone's words, on the AI a new chat from the phone starts on.
  // Its routines run with full access (a new bot acts on its own), so the phone shows its own
  // warning first. Every check runs before the computer makes anything.
  async function create(params) {
    const { presets } = await request(BOTS_LIST_PRESETS, {});
    const preset = (presets || []).find((entry) => entry.id === params.presetId);
    if (!preset) throw new Error("This template was not found. Refresh and try again.");
    const name = typeof params.name === "string" ? params.name.trim() : "";
    if (!name || name.length > NAME_MAX || !SINGLE_LINE.test(name))
      throw new Error(`A bot's name is 1 to ${NAME_MAX} characters on one line.`);
    const description = typeof params.description === "string" ? params.description.trim() : "";
    if (description.length > DESCRIPTION_MAX || !SINGLE_LINE.test(description))
      throw new Error(`What a bot does is up to ${DESCRIPTION_MAX} characters on one line.`);
    const starters = (Array.isArray(params.starters) ? params.starters : [])
      .map((starter) => (typeof starter === "string" ? starter.trim() : ""))
      .filter(Boolean)
      .slice(0, STARTERS_MAX);
    if (starters.some((starter) => starter.length > STARTER_MAX || !SINGLE_LINE.test(starter)))
      throw new Error(`Each question is up to ${STARTER_MAX} characters on one line.`);
    if (!Array.isArray(params.routines)) throw new Error("Pick the routines to set up.");
    const routines = params.routines.map((choice) => {
      const id = typeof choice?.id === "string" ? choice.id : "";
      if (!(preset.routines || []).some((routine) => routine.id === id))
        throw new Error("This routine was not found. Refresh and try again.");
      const routineLabel = typeof choice.name === "string" ? choice.name.trim() : "";
      return routineLabel ? { id, name: routineName(routineLabel) } : { id };
    });
    const confirmFullAccess = params.confirmFullAccess === true;
    if (
      routines.length > 0 &&
      RUNTIME_MODE_BY_PERMISSION[NEW_BOT_PERMISSION] === "full-access" &&
      !confirmFullAccess
    )
      throw new Error("confirm-full-access");
    const language =
      typeof params.language === "string" && params.language.trim() ? params.language.trim() : "en";
    const result = await request(BOTS_CREATE_FROM_PRESET, {
      presetId: preset.id,
      language,
      name,
      description,
      starters,
      modelSelection: await defaultModel(),
      routines,
      confirmFullAccess,
    });
    return { bot: rowOf(result.bot, null), routines: result.routines || [] };
  }

  // A template's plugin, added and signed in to on the desktop's own plugin page.
  async function openPlugin(params) {
    const pluginId = typeof params.pluginId === "string" ? params.pluginId.trim() : "";
    if (!PLUGIN_ID.test(pluginId)) throw new Error("This plugin was not found.");
    if (!catalogEntry(await request(PLUGINS_GET_SNAPSHOT, {}), pluginId))
      throw new Error("This plugin was not found.");
    return { opened: await openPluginScreen(pluginId) };
  }

  // Returns undefined for a method that is not a bot method.
  function handleRequest(method, params, mutation) {
    switch (method) {
      case "djl/bots/list":
        return list();
      case "djl/bots/newChat":
        return newChat(params || {}, mutation);
      case "djl/bots/get":
        return get(params || {});
      case "djl/bots/update":
        return update(params || {});
      case "djl/bots/memory/write":
        return writeMemory(params || {});
      case "djl/bots/routines/create":
        return createRoutine(params || {}, mutation);
      case "djl/bots/routines/update":
        return setRoutineEnabled(params || {});
      case "djl/bots/routines/runNow":
        return runRoutineNow(params || {});
      case "djl/bots/routines/delete":
        return deleteRoutine(params || {});
      case "djl/bots/tidy":
        return setTidy(params || {}, mutation);
      case "djl/bots/approvals/list":
        return listApprovals();
      case "djl/bots/approvals/resolve":
        return resolveApproval(params || {});
      case "djl/bots/profile/get":
        return getProfile();
      case "djl/bots/profile/set":
        return setProfile(params || {});
      case "djl/bots/templates":
        return templates();
      case "djl/bots/create":
        return create(params || {});
      case "djl/bots/openPlugin":
        return openPlugin(params || {});
      default:
        return undefined;
    }
  }

  return { handleRequest, botIdsByProject, botChatSettings };
}

// One roster row.
function rowOf(bot, thread) {
  return {
    id: bot.id,
    name: bot.name,
    description: bot.description,
    emoji: bot.avatar?.emoji,
    color: bot.avatar?.color,
    mascot: bot.avatar?.mascot ?? null,
    projectId: bot.projectId,
    latestThreadId: thread?.id ?? null,
    status: botStatus(thread),
    pinned: bot.pinned === true,
    hidden: bot.hidden === true,
    presetId: bot.presetId ?? null,
  };
}

// findPluginCatalogEntry in packages/contracts/src/plugins.ts.
function catalogEntry(snapshot, pluginId) {
  for (const source of snapshot?.sources || []) {
    const entry = (source.plugins || []).find((plugin) => plugin.id === pluginId);
    if (entry) return entry;
  }
  return null;
}

// The New bot dialog's pluginStatus (BotPresetSetup.tsx): added, and signed in to every app
// that needs it.
function pluginReady(snapshot, entry) {
  const installed =
    entry.builtIn === true ||
    (snapshot.installed || []).some((installed) => installed.pluginId === entry.id);
  if (!installed) return false;
  return (entry.apps || [])
    .filter((app) => app.auth !== "none")
    .every((app) =>
      (snapshot.connections || []).some(
        (connection) =>
          connection.pluginId === entry.id &&
          connection.appId === app.id &&
          connection.state === "connected",
      ),
    );
}

// What a routine last reported (djl_report_result), newest first: two, so the phone can show
// how each number changed. Runs that reported nothing are not results.
const LAST_RESULTS = 2;

function lastResultsOf(definitionId, runs) {
  return runs
    .filter((run) => run.automationId === definitionId && run.result?.headline)
    .map((run) => ({ run, at: run.finishedAt ?? run.startedAt ?? run.scheduledFor }))
    .toSorted((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, LAST_RESULTS)
    .map(({ run, at }) => ({
      headline: run.result.headline,
      summary: run.result.summary ?? null,
      severity: run.result.severity ?? "info",
      metrics: run.result.metrics ?? [],
      at,
    }));
}

function routineRow(definition, runs = []) {
  const runAt = definition.schedule?.type === "once" ? definition.schedule.runAt : null;
  const lastResults = lastResultsOf(definition.id, runs);
  return {
    id: definition.id,
    name: definition.name,
    prompt: definition.prompt,
    schedule: definition.schedule,
    enabled: definition.enabled === true,
    nextRunAt: definition.nextRunAt ?? null,
    // A once routine's time on this computer's clock, so the phone shows the computer's time.
    ...(typeof runAt === "string" && Number.isFinite(Date.parse(runAt))
      ? { localRunAt: wallTime(Date.parse(runAt), computerZone()) }
      : {}),
    // Left out when there is none, so the row keeps the shape older phones know.
    ...(lastResults.length > 0 ? { lastResults } : {}),
  };
}

function computerZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

// "YYYY-MM-DDTHH:MM" for [ms] on the clock of [zone].
function wallTime(ms, zone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(new Date(ms))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// The instant a wall time ("YYYY-MM-DD", "HH:MM") names on the clock of [zone]; NaN when it
// is not a real date and time.
function wallTimeToUtc(date, time, zone) {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!day || !TIME_OF_DAY.test(String(time))) return Number.NaN;
  const [hour, minute] = String(time).split(":").map(Number);
  const wanted = Date.UTC(+day[1], +day[2] - 1, +day[3], hour, minute);
  const check = new Date(wanted);
  if (check.getUTCMonth() + 1 !== +day[2] || check.getUTCDate() !== +day[3]) return Number.NaN;
  // Guess with the zone's offset at that moment, then correct once for a change in between.
  const offset = (ms) => Date.parse(`${wallTime(ms, zone)}:00Z`) - Math.floor(ms / 60000) * 60000;
  let at = wanted - offset(wanted);
  at = wanted - offset(at);
  return at;
}

// The web's isTidyRoutine.
function isTidyRoutine(definition) {
  const prompt = String(definition.prompt || "");
  return prompt.startsWith(TIDY_MEMORY_MARKER) || prompt === LEGACY_TIDY_MEMORY_PROMPT;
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
