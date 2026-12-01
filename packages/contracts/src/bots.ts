// FILE: bots.ts
// Purpose: Schemas for DJL Bots (saved agents with a name, picture, soul, memory, AI and skills)
//          and their RPC payloads, including the shareable `.djlbot.md` package.
// Layer: Contracts

import { Schema } from "effect";

import { IsoDateTime, PositiveInt, ProjectId, TrimmedNonEmptyString } from "./baseSchemas";
import { NewTaskModelSelection } from "./orchestration";
import { ProviderSkillReference } from "./providerDiscovery";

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

/** An emoji on a colored tile, or an uploaded photo (kept on this computer, never shared). */
export const BotAvatar = Schema.Struct({
  emoji: BotEmoji,
  color: BotColor,
  image: Schema.NullOr(BotAvatarImage),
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
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type Bot = typeof Bot.Type;

export const BotCreateInput = Schema.Struct({
  ...BotProfileFields,
  soul: BotSoul,
  presetId: Schema.optional(Schema.NullOr(Schema.String)),
  importedFrom: Schema.optional(Schema.NullOr(Schema.String)),
});
export type BotCreateInput = typeof BotCreateInput.Type;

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

/** What a `.djlbot.md` file carries. Never memory, chats, files, photos, accounts, keys or paths. */
export const BotPackageData = Schema.Struct({
  name: BotName,
  description: BotDescription,
  avatar: Schema.Struct({ emoji: BotEmoji, color: BotColor }),
  soul: BotSoul,
  modelSelection: Schema.NullOr(NewTaskModelSelection),
  computerUse: Schema.Boolean,
  skillNames: Schema.Array(TrimmedNonEmptyString).check(Schema.isMaxLength(BOT_SKILLS_MAX)),
  starters: BotStarters,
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
