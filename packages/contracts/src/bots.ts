// FILE: bots.ts
// Purpose: Schemas for DJL Bots (saved agents with a name, picture, soul, memory, AI and skills)
//          and their RPC payloads, including the shareable `.djlbot.md` package.
// Layer: Contracts

import { Schema } from "effect";

import {
  IsoDateTime,
  NonNegativeInt,
  PositiveInt,
  ProjectId,
  ThreadId,
  TrimmedNonEmptyString,
  TrimmedString,
} from "./baseSchemas";
import { AutomationEvent } from "./automation";
import { NewTaskModelSelection } from "./orchestration";
import { ProviderSkillReference } from "./providerDiscovery";
import { ServerId } from "./servers";

export const BOT_NAME_MAX = 64;
export const BOT_DESCRIPTION_MAX = 200;
export const BOT_SOUL_MAX_CHARS = 20_000;
export const BOT_MEMORY_MAX_CHARS = 50_000;
export const BOT_SKILLS_MAX = 32;
export const BOT_STARTERS_MAX = 3;
export const BOT_STARTER_MAX = 200;
export const BOT_AVATAR_EMOJI_MAX = 16;
export const BOT_AVATAR_IMAGE_MAX_CHARS = 120_000;
/** The largest `.djlbot.md` file DJL reads, from disk, a paste or a link. */
export const BOT_PACKAGE_MAX_BYTES = 262_144;
export const BOT_LIMITS = {
  /** Bots one person can have. */
  bots: 50,
  /** Allowed app (plugin) ids in one bot's allowlist. */
  appIds: 64,
  /** Routines one bot can have. */
  routines: 20,
} as const;
export const BOT_APP_ID_MAX = 128;
export const BOT_VOICE_NAME_MAX = 128;
export const BOT_OUTPUTS_MAX = 200;

export const BotId = TrimmedNonEmptyString.pipe(Schema.brand("BotId"));
export type BotId = typeof BotId.Type;

// Single-line text: no line breaks or control characters, so a shared file cannot slip extra
// structure into the instructions DJL writes from these fields.
const SINGLE_LINE = /^[^\u0000-\u001F\u007F\u2028\u2029]*$/;
const BotName = TrimmedNonEmptyString.check(
  Schema.isMaxLength(BOT_NAME_MAX),
  Schema.isPattern(SINGLE_LINE),
);
const BotDescription = Schema.String.check(
  Schema.isMaxLength(BOT_DESCRIPTION_MAX),
  Schema.isPattern(SINGLE_LINE),
);
const BotSoul = Schema.String.check(Schema.isMaxLength(BOT_SOUL_MAX_CHARS));
const BotMemory = Schema.String.check(Schema.isMaxLength(BOT_MEMORY_MAX_CHARS));
const BotEmoji = TrimmedNonEmptyString.check(Schema.isMaxLength(BOT_AVATAR_EMOJI_MAX));
const BotColor = Schema.String.check(Schema.isPattern(/^#[0-9A-Fa-f]{6}$/));
const BotAvatarImage = Schema.String.check(
  Schema.isPattern(/^data:image\//),
  Schema.isMaxLength(BOT_AVATAR_IMAGE_MAX_CHARS),
);
const BotStarter = TrimmedNonEmptyString.check(
  Schema.isMaxLength(BOT_STARTER_MAX),
  Schema.isPattern(SINGLE_LINE),
);
const BotSkills = Schema.Array(ProviderSkillReference).check(Schema.isMaxLength(BOT_SKILLS_MAX));
const BotStarters = Schema.Array(BotStarter).check(Schema.isMaxLength(BOT_STARTERS_MAX));

/** `ask` runs chats with approval required; `auto` runs them with full access (the default). */
export const BotPermission = Schema.Literals(["ask", "auto"]);
export type BotPermission = typeof BotPermission.Type;

export const BOT_PERMISSION_DEFAULT = "auto" as const;

const BotVoiceRate = Schema.Number.check(
  Schema.isGreaterThanOrEqualTo(0.5),
  Schema.isLessThanOrEqualTo(2),
);

/** Read-aloud settings. `voiceName` picks an operating system voice; null means the default. */
export const BotVoice = Schema.Struct({
  autoRead: Schema.Boolean,
  voiceName: Schema.NullOr(Schema.String.check(Schema.isMaxLength(BOT_VOICE_NAME_MAX))),
  rate: BotVoiceRate,
});
export type BotVoice = typeof BotVoice.Type;

export const BOT_VOICE_DEFAULT: BotVoice = { autoRead: false, voiceName: null, rate: 1 };

/** The plugin ids a bot may use; null means all my apps. */
const BotAppIds = Schema.NullOr(
  Schema.Array(Schema.String.check(Schema.isMaxLength(BOT_APP_ID_MAX))).check(
    Schema.isMaxLength(BOT_LIMITS.appIds),
  ),
);

/** The earlier animal mascot pictures. Apps that still ship them show each as `<id>.webp`. */
export const BOT_MASCOTS = [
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
] as const;
/**
 * DJL Buddies, the characters a buddy wears (from the DJL Buddy Lab), in picker order. Apps draw
 * each from its geometry in the buddy's own color. The animal mascots above stay valid so
 * buddies saved before them, packages and older apps still decode; apps show them as a buddy.
 */
export const BOT_BUDDIES = [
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
] as const;
export type BotBuddyId = (typeof BOT_BUDDIES)[number];
export const BotMascotId = Schema.Literals([...BOT_MASCOTS, ...BOT_BUDDIES]);
export type BotMascotId = typeof BotMascotId.Type;

/**
 * An uploaded photo (kept on this computer, never shared), else a mascot on the color tile, else
 * the emoji on it. `emoji` stays filled so apps without mascots still show something. `mascot`
 * is optional so avatars saved before mascots, and older apps, still decode.
 */
export const BotAvatar = Schema.Struct({
  emoji: BotEmoji,
  color: BotColor,
  image: Schema.NullOr(BotAvatarImage),
  mascot: Schema.optional(Schema.NullOr(BotMascotId)),
});
export type BotAvatar = typeof BotAvatar.Type;

const BotProfileFields = {
  name: BotName,
  description: BotDescription,
  avatar: BotAvatar,
  modelSelection: NewTaskModelSelection,
  computerUse: Schema.Boolean,
  skills: BotSkills,
  starters: BotStarters,
};

export const Bot = Schema.Struct({
  id: BotId,
  projectId: ProjectId,
  homePath: TrimmedNonEmptyString,
  ...BotProfileFields,
  presetId: Schema.NullOr(Schema.String),
  importedFrom: Schema.NullOr(Schema.String),
  pinned: Schema.Boolean,
  hidden: Schema.Boolean,
  permission: BotPermission,
  appIds: BotAppIds,
  voice: BotVoice,
  /** Where the bot's commands run; null means this computer. */
  serverId: Schema.NullOr(ServerId),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type Bot = typeof Bot.Type;

export const BotCreateInput = Schema.Struct({
  ...BotProfileFields,
  soul: BotSoul,
  presetId: Schema.optional(Schema.NullOr(Schema.String)),
  importedFrom: Schema.optional(Schema.NullOr(Schema.String)),
  // `optional` first, as in automation.ts: without it the RPC client refuses a payload that
  // leaves the key out before it is ever sent.
  permission: Schema.optional(BotPermission).pipe(
    Schema.withDecodingDefault(() => BOT_PERMISSION_DEFAULT),
  ),
  voice: Schema.optional(BotVoice).pipe(Schema.withDecodingDefault(() => BOT_VOICE_DEFAULT)),
  // A copy keeps its original's app access and server. Left out, a new bot may use all my apps
  // on this computer. The server ignores both for an imported bot.
  appIds: Schema.optional(BotAppIds),
  serverId: Schema.optional(Schema.NullOr(ServerId)),
});
/** What callers send: `permission` and `voice` may be left out and decode to the defaults. */
export type BotCreateInput = Schema.Codec.Encoded<typeof BotCreateInput>;

export const BotUpdateInput = Schema.Struct({
  botId: BotId,
  name: Schema.optional(BotName),
  description: Schema.optional(BotDescription),
  avatar: Schema.optional(BotAvatar),
  modelSelection: Schema.optional(NewTaskModelSelection),
  computerUse: Schema.optional(Schema.Boolean),
  skills: Schema.optional(BotSkills),
  starters: Schema.optional(BotStarters),
  soul: Schema.optional(BotSoul),
  pinned: Schema.optional(Schema.Boolean),
  hidden: Schema.optional(Schema.Boolean),
  permission: Schema.optional(BotPermission),
  appIds: Schema.optional(BotAppIds),
  voice: Schema.optional(BotVoice),
  serverId: Schema.optional(Schema.NullOr(ServerId)),
});
export type BotUpdateInput = typeof BotUpdateInput.Type;

export const BotRef = Schema.Struct({ botId: BotId });
export type BotRef = typeof BotRef.Type;

export const BotListResult = Schema.Struct({ bots: Schema.Array(Bot) });
export type BotListResult = typeof BotListResult.Type;

export const BotDeleteResult = Schema.Struct({ botId: BotId, homePath: TrimmedNonEmptyString });
export type BotDeleteResult = typeof BotDeleteResult.Type;

export const BotHome = Schema.Struct({
  botId: BotId,
  homePath: TrimmedNonEmptyString,
  soul: Schema.String,
  memory: Schema.String,
});
export type BotHome = typeof BotHome.Type;

export const BotWriteMemoryInput = Schema.Struct({ botId: BotId, memory: BotMemory });
export type BotWriteMemoryInput = typeof BotWriteMemoryInput.Type;

/** One saved version of `MEMORY.md` in the bot home's git history. */
export const BotMemoryEntry = Schema.Struct({
  ref: Schema.String,
  at: IsoDateTime,
  added: NonNegativeInt,
  removed: NonNegativeInt,
});
export type BotMemoryEntry = typeof BotMemoryEntry.Type;

export const BotMemoryHistoryResult = Schema.Struct({ entries: Schema.Array(BotMemoryEntry) });
export type BotMemoryHistoryResult = typeof BotMemoryHistoryResult.Type;

/** `ref` is a commit hash only, so it can never name a branch, a range or an option. */
export const BotRestoreMemoryInput = Schema.Struct({
  botId: BotId,
  ref: Schema.String.check(Schema.isPattern(/^[0-9a-f]{7,40}$/)),
});
export type BotRestoreMemoryInput = typeof BotRestoreMemoryInput.Type;

// File names are kept exactly as they are on disk (" notes.txt" is a real name), so no trimming.
const BotOutputPath = Schema.String.check(Schema.isNonEmpty());

/** A file the bot made, under its home's outputs folder. */
export const BotOutputFile = Schema.Struct({
  name: BotOutputPath,
  /** Relative to the outputs folder, with `/` separators. */
  relativePath: BotOutputPath,
  size: NonNegativeInt,
  modifiedAt: IsoDateTime,
});
export type BotOutputFile = typeof BotOutputFile.Type;

export const BotOutputsResult = Schema.Struct({
  files: Schema.Array(BotOutputFile).check(Schema.isMaxLength(BOT_OUTPUTS_MAX)),
});
export type BotOutputsResult = typeof BotOutputsResult.Type;

/** `field: "soul"` gives a soul line; "profile" means the name, description, questions or skills. */
export const BotSecretFinding = Schema.Struct({
  line: PositiveInt,
  kind: Schema.String,
  field: Schema.optional(Schema.Literals(["soul", "profile"])),
});
export type BotSecretFinding = typeof BotSecretFinding.Type;

export const BotExportResult = Schema.Struct({
  fileName: TrimmedNonEmptyString,
  text: Schema.String,
  secretFindings: Schema.Array(BotSecretFinding),
});
export type BotExportResult = typeof BotExportResult.Type;

/**
 * What a `.djlbot.md` file carries. Never memory, chats, files, photos, accounts, keys or paths,
 * and never app ids, a server or a voice name.
 */
export const BotPackageData = Schema.Struct({
  name: BotName,
  description: BotDescription,
  avatar: Schema.Struct({
    emoji: BotEmoji,
    color: BotColor,
    mascot: Schema.optional(BotMascotId),
  }),
  soul: BotSoul,
  modelSelection: Schema.NullOr(NewTaskModelSelection),
  computerUse: Schema.Boolean,
  skillNames: Schema.Array(TrimmedNonEmptyString).check(Schema.isMaxLength(BOT_SKILLS_MAX)),
  starters: BotStarters,
  /** A suggestion the import review shows; the person still chooses. */
  permission: Schema.optional(BotPermission),
  voiceRate: Schema.optional(BotVoiceRate),
});
export type BotPackageData = typeof BotPackageData.Type;

export const BotImportSource = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("text"),
    text: Schema.String.check(Schema.isMaxLength(BOT_PACKAGE_MAX_BYTES)),
  }),
  Schema.Struct({
    kind: Schema.Literal("url"),
    url: TrimmedNonEmptyString.check(Schema.isMaxLength(2048)),
  }),
]);
export type BotImportSource = typeof BotImportSource.Type;

/** RPC payload: request bodies must be structs, so the source union rides inside one. */
export const BotPreviewImportInput = Schema.Struct({ source: BotImportSource });
export type BotPreviewImportInput = typeof BotPreviewImportInput.Type;

export const BOT_IMPORT_FAILURE_REASONS = [
  "not-a-bot-file",
  "newer-version",
  "invalid",
  "fetch-failed",
  "too-large",
] as const;
export const BotImportFailureReason = Schema.Literals(BOT_IMPORT_FAILURE_REASONS);
export type BotImportFailureReason = typeof BotImportFailureReason.Type;

export const BotImportPreviewResult = Schema.Union([
  Schema.Struct({
    ok: Schema.Literal(true),
    package: BotPackageData,
    ignoredKeys: Schema.Array(Schema.String),
    source: Schema.String,
  }),
  Schema.Struct({
    ok: Schema.Literal(false),
    reason: BotImportFailureReason,
    detail: Schema.String,
  }),
]);
export type BotImportPreviewResult = typeof BotImportPreviewResult.Type;

/** The online bot gallery (spec D18): a catalog in the community repository, read by the server. */
export const BOT_COMMUNITY_REPO = "Anthonysu798/djl-bots";
export const BOT_CATALOG_URL =
  "https://raw.githubusercontent.com/Anthonysu798/djl-bots/main/catalog.json";
/** The most entries the gallery shows; the catalog file itself is capped at BOT_PACKAGE_MAX_BYTES. */
export const BOT_CATALOG_MAX_ENTRIES = 500;
const BOT_CATALOG_LABEL_MAX = 64;
const BOT_CATALOG_URL_MAX = 2048;

const BotCatalogLabel = TrimmedNonEmptyString.check(
  Schema.isMaxLength(BOT_CATALOG_LABEL_MAX),
  Schema.isPattern(SINGLE_LINE),
);

/** Someone else wrote every entry: plain single-line text, and an https link to a `.djlbot.md`. */
export const BotCatalogEntry = Schema.Struct({
  id: BotCatalogLabel,
  name: BotName,
  description: BotDescription,
  emoji: BotEmoji,
  color: BotColor,
  category: BotCatalogLabel,
  author: BotCatalogLabel,
  url: Schema.String.check(
    Schema.isMaxLength(BOT_CATALOG_URL_MAX),
    Schema.isPattern(/^https:\/\/[^\s/?#]+[^\s]*$/),
  ),
});
export type BotCatalogEntry = typeof BotCatalogEntry.Type;

export const BotCatalog = Schema.Struct({
  version: Schema.Literal(1),
  bots: Schema.Array(BotCatalogEntry).check(Schema.isMaxLength(BOT_CATALOG_MAX_ENTRIES)),
});
export type BotCatalog = typeof BotCatalog.Type;

// Approvals: a bot never sends, posts, pays or replies on its own. It asks with the Work tool
// `djl_request_approval`; only the person approves (with the text as sent, maybe edited) or skips.
export const BOT_APPROVAL_TITLE_MAX = 120;
export const BOT_APPROVAL_BODY_MAX = 8_000;
export const BOT_APPROVAL_RECIPIENT_MAX = 200;

/**
 * A thread activity the server adds to a chat when something needs the person: a bot's draft
 * waiting for approval, or a routine result that needs a look. It carries ids only. The phone
 * gateway turns it into an "attention" push; the desktop chat does not show it.
 */
export const BOT_ATTENTION_ACTIVITY_KIND = "bot.attention";

// Handoffs: a bot passes a task to another of its owner's bots with the Work tool `djl_hand_off`.
// The task arrives in that bot's latest chat as a server message (dispatch origin "agent", which
// no client can set), and its message id names the sending bot and how many bots the task has
// passed through, so a chain between bots stops by itself.
export const BOT_HANDOFF_TASK_MAX = 4_000;

// Routines a bot makes itself (`djl_create_routine` in the Work tools). They start switched
// off; the "Routine created" card in the chat lets the owner turn one on or discard it.
export const BOT_ROUTINE_CREATED_ACTIVITY_KIND = "bot.routine-created";
export const BOT_ROUTINE_INSTRUCTION_MAX = 4_000;
/** A task passes from bot to bot at most this many times; then a person has to step in. */
export const BOT_HANDOFF_MAX_HOPS = 3;
/** One bot hands off at most this many tasks in an hour. */
export const BOT_HANDOFFS_PER_HOUR = 10;
/**
 * The activity the server adds to the sending chat: `{ botId, botName, threadId }` of the bot
 * and chat that got the task. The desktop shows it as "Handed to <bot>" with a link.
 */
export const BOT_HANDOFF_ACTIVITY_KIND = "bot.handoff";

const BOT_HANDOFF_MESSAGE_ID = /^bot-handoff-h(\d+)-([A-Za-z0-9_]+)-[A-Za-z0-9_]+$/;

/** The id of a handed-off message: the sending bot, the hop (1 for the first handoff), a nonce. */
export function botHandoffMessageId(fromBotId: string, hop: number, nonce: string): string {
  return `bot-handoff-h${hop}-${fromBotId}-${nonce}`;
}

export function parseBotHandoffMessageId(
  messageId: string,
): { readonly fromBotId: string; readonly hop: number } | null {
  const match = BOT_HANDOFF_MESSAGE_ID.exec(messageId);
  return match ? { fromBotId: match[2]!, hop: Number(match[1]) } : null;
}

const BOT_HANDOFF_HEADER = /^From (.+) \(another of your bots\):\n\n/;

/** What the receiving bot reads: who it is from, then the task. */
export function botHandoffText(fromBotName: string, task: string): string {
  return `From ${fromBotName} (another of your bots):\n\n${task}`;
}

/** The sender's name and the task from a handed-off message's text; null for any other text. */
export function splitBotHandoffText(
  text: string,
): { readonly fromBotName: string; readonly task: string } | null {
  const match = BOT_HANDOFF_HEADER.exec(text);
  return match ? { fromBotName: match[1]!, task: text.slice(match[0].length) } : null;
}

export const BotApprovalId = TrimmedNonEmptyString.pipe(Schema.brand("BotApprovalId"));
export type BotApprovalId = typeof BotApprovalId.Type;

export const BOT_APPROVAL_KINDS = ["email", "post", "message", "invoice", "other"] as const;
export const BotApprovalKind = Schema.Literals(BOT_APPROVAL_KINDS);
export type BotApprovalKind = typeof BotApprovalKind.Type;

export const BotApprovalStatus = Schema.Literals(["pending", "approved", "skipped"]);
export type BotApprovalStatus = typeof BotApprovalStatus.Type;

const BotApprovalTitle = TrimmedNonEmptyString.check(
  Schema.isMaxLength(BOT_APPROVAL_TITLE_MAX),
  Schema.isPattern(SINGLE_LINE),
);
const BotApprovalBody = TrimmedNonEmptyString.check(Schema.isMaxLength(BOT_APPROVAL_BODY_MAX));
const BotApprovalRecipient = TrimmedNonEmptyString.check(
  Schema.isMaxLength(BOT_APPROVAL_RECIPIENT_MAX),
  Schema.isPattern(SINGLE_LINE),
);

export const BotApproval = Schema.Struct({
  id: BotApprovalId,
  botId: BotId,
  /** The bot chat that asked; the approval or skip is posted back into it. */
  threadId: ThreadId,
  kind: BotApprovalKind,
  title: BotApprovalTitle,
  /** The draft as the bot wrote it. */
  body: BotApprovalBody,
  recipient: Schema.NullOr(BotApprovalRecipient),
  status: BotApprovalStatus,
  createdAt: IsoDateTime,
  resolvedAt: Schema.NullOr(IsoDateTime),
  /** The text the person approved, edited or not; null until approved. */
  finalBody: Schema.NullOr(BotApprovalBody),
});
export type BotApproval = typeof BotApproval.Type;

/** Pending first (oldest first), then the most recently resolved. */
export const BotApprovalsListResult = Schema.Struct({ approvals: Schema.Array(BotApproval) });
export type BotApprovalsListResult = typeof BotApprovalsListResult.Type;

export const BotApprovalResolveInput = Schema.Struct({
  id: BotApprovalId,
  action: Schema.Literals(["approve", "skip"]),
  /** The edited text to approve; left out, the bot's draft is approved as it is. */
  body: Schema.optional(BotApprovalBody),
});
export type BotApprovalResolveInput = typeof BotApprovalResolveInput.Type;

// The business profile: one set of facts about the owner's business that every bot reads from
// its instructions, so no bot has to ask for the site or the customers again.
export const BUSINESS_PROFILE_SITE_MAX = 200;
export const BUSINESS_PROFILE_FIELD_MAX = 1_000;
export const BUSINESS_PROFILE_NOTES_MAX = 2_000;

const BusinessProfileText = (max: number) =>
  Schema.optional(TrimmedString.check(Schema.isMaxLength(max)));

export const BusinessProfile = Schema.Struct({
  site: Schema.optional(
    TrimmedString.check(
      Schema.isMaxLength(BUSINESS_PROFILE_SITE_MAX),
      Schema.isPattern(SINGLE_LINE),
    ),
  ),
  /** What the business does. */
  business: BusinessProfileText(BUSINESS_PROFILE_FIELD_MAX),
  /** Products and prices. */
  products: BusinessProfileText(BUSINESS_PROFILE_FIELD_MAX),
  customers: BusinessProfileText(BUSINESS_PROFILE_FIELD_MAX),
  competitors: BusinessProfileText(BUSINESS_PROFILE_FIELD_MAX),
  /** The tone of voice to write in. */
  tone: BusinessProfileText(BUSINESS_PROFILE_FIELD_MAX),
  /** Anything else the bots should know. */
  notes: BusinessProfileText(BUSINESS_PROFILE_NOTES_MAX),
});
export type BusinessProfile = typeof BusinessProfile.Type;

/** The profile's fields in the order every form and the bots' instructions show them. */
export const BUSINESS_PROFILE_FIELDS = [
  "site",
  "business",
  "products",
  "customers",
  "competitors",
  "tone",
  "notes",
] as const satisfies ReadonlyArray<keyof BusinessProfile>;

/**
 * When a routine runs: `time` is "HH:MM"; `day` is 0 (Sunday) to 6; `at` is ISO. An `event`
 * routine runs each time its event happens instead of on a clock.
 */
export const BotRoutineWhen = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("daily"), time: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("weekdays"), time: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("weekly"), day: Schema.Number, time: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("every"), hours: Schema.Number }),
  Schema.Struct({ kind: Schema.Literal("once"), at: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("event"), event: AutomationEvent }),
]);
export type BotRoutineWhen = typeof BotRoutineWhen.Type;

// The bundled templates (`BOT_PRESETS` in @djl/shared/botPresets) for apps that can't read the
// shared code, such as the phone's gateway. Names and routine names are each app's own words.
export const BotPresetSummary = Schema.Struct({
  id: TrimmedNonEmptyString,
  emoji: BotEmoji,
  mascot: BotMascotId,
  color: BotColor,
  /** Catalog plugin ids the bot works best with. */
  plugins: Schema.Array(Schema.String),
  routines: Schema.Array(Schema.Struct({ id: TrimmedNonEmptyString, when: BotRoutineWhen })),
});
export type BotPresetSummary = typeof BotPresetSummary.Type;

export const BotPresetsListResult = Schema.Struct({ presets: Schema.Array(BotPresetSummary) });
export type BotPresetsListResult = typeof BotPresetsListResult.Type;

const BOT_PRESET_ID_MAX = 40;
const BOT_LANGUAGE_MAX = 35;
const BOT_ROUTINE_NAME_MAX = 60;

/**
 * A bot made from a template on this computer, in the person's words (the app sending it has the
 * template's name, one-liner and questions in their language), with the template routines they
 * kept. `confirmFullAccess`: they saw the full-access warning for those routines and went ahead.
 */
export const BotCreateFromPresetInput = Schema.Struct({
  presetId: TrimmedNonEmptyString.check(Schema.isMaxLength(BOT_PRESET_ID_MAX)),
  /** The person's language, e.g. "zh-Hant": the soul and routine instructions follow it. */
  language: TrimmedNonEmptyString.check(Schema.isMaxLength(BOT_LANGUAGE_MAX)),
  name: Schema.optional(BotName),
  description: Schema.optional(BotDescription),
  starters: Schema.optional(BotStarters),
  modelSelection: NewTaskModelSelection,
  routines: Schema.Array(
    Schema.Struct({
      id: TrimmedNonEmptyString.check(Schema.isMaxLength(BOT_PRESET_ID_MAX)),
      name: Schema.optional(
        TrimmedNonEmptyString.check(
          Schema.isMaxLength(BOT_ROUTINE_NAME_MAX),
          Schema.isPattern(SINGLE_LINE),
        ),
      ),
    }),
  ).check(Schema.isMaxLength(BOT_LIMITS.routines)),
  confirmFullAccess: Schema.Boolean,
});
export type BotCreateFromPresetInput = typeof BotCreateFromPresetInput.Type;

/** The new bot, and whether each chosen routine was set up (a failed one doesn't undo the bot). */
export const BotCreateFromPresetResult = Schema.Struct({
  bot: Bot,
  routines: Schema.Array(Schema.Struct({ id: Schema.String, ok: Schema.Boolean })),
});
export type BotCreateFromPresetResult = typeof BotCreateFromPresetResult.Type;
