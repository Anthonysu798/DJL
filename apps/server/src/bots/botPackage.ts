// FILE: botPackage.ts
// Purpose: The shareable `.djlbot.md` file: Markdown with YAML frontmatter (`djl-bot: 1`) and the
//          bot's soul as the body. Readable by people and by any agent. Carries no memory,
//          chats, files, photo, accounts, keys, ids or paths.
// Layer: Server bots

import {
  BOT_DESCRIPTION_MAX,
  BOT_NAME_MAX,
  BOT_SKILLS_MAX,
  BOT_SOUL_MAX_CHARS,
  BOT_STARTERS_MAX,
  BotMascotId,
  type BotPackageData,
  BotPackageData as BotPackageDataSchema,
  BotPermission,
  type BotSecretFinding,
  NewTaskModelSelection,
} from "@djl/contracts";
import { Option, Schema } from "effect";
import { parse, stringify } from "yaml";

export const BOT_PACKAGE_FORMAT_VERSION = 1;

const DEFAULT_PACKAGE_AVATAR = { emoji: "🤖", color: "#6366F1" } as const;
const KNOWN_KEYS = new Set([
  "djl-bot",
  "name",
  "description",
  "avatar",
  "model",
  "computer-use",
  "skills",
  "starters",
  "permission",
  "voice-rate",
]);

export type BotPackageParseResult =
  | { readonly ok: true; readonly package: BotPackageData; readonly ignoredKeys: string[] }
  | {
      readonly ok: false;
      readonly reason: "not-a-bot-file" | "newer-version" | "invalid";
      readonly detail: string;
    };

export function serializeBotPackage(pkg: BotPackageData): string {
  const frontmatter: Record<string, unknown> = {
    "djl-bot": BOT_PACKAGE_FORMAT_VERSION,
    name: pkg.name,
    description: pkg.description,
    // A mascot travels as its id; a photo never does.
    avatar: {
      emoji: pkg.avatar.emoji,
      color: pkg.avatar.color,
      ...(pkg.avatar.mascot ? { mascot: pkg.avatar.mascot } : {}),
    },
    ...(pkg.modelSelection ? { model: pkg.modelSelection } : {}),
    "computer-use": pkg.computerUse,
    skills: [...pkg.skillNames],
    starters: [...pkg.starters],
    // Only these two settings travel; app ids, the server and the voice name stay on this computer.
    ...(pkg.permission ? { permission: pkg.permission } : {}),
    ...(pkg.voiceRate !== undefined ? { "voice-rate": pkg.voiceRate } : {}),
  };
  return `---\n${stringify(frontmatter, { lineWidth: 0 })}---\n\n${pkg.soul.trimEnd()}\n`;
}

const decodeModel = Schema.decodeUnknownOption(NewTaskModelSelection);
const decodePackage = Schema.decodeUnknownOption(BotPackageDataSchema);
const isPermission = Schema.is(BotPermission);
const isMascot = Schema.is(BotMascotId);
const isVoiceRate = Schema.is(BotPackageDataSchema.fields.voiceRate);

const invalid = (detail: string): BotPackageParseResult => ({
  ok: false,
  reason: "invalid",
  detail,
});
const stringList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function parseBotPackage(text: string): BotPackageParseResult {
  const normalized = text.replace(/\r\n?/g, "\n").replace(/^﻿/, "");
  const notABot: BotPackageParseResult = {
    ok: false,
    reason: "not-a-bot-file",
    detail: "No djl-bot frontmatter",
  };
  if (!normalized.startsWith("---\n")) return notABot;
  const end = normalized.indexOf("\n---", 3);
  if (end < 0) return notABot;
  const afterFence = normalized.indexOf("\n", end + 4);
  const body = afterFence < 0 ? "" : normalized.slice(afterFence + 1);

  let frontmatter: unknown;
  try {
    frontmatter = parse(normalized.slice(4, end + 1));
  } catch {
    // A file that never claimed to be a bot (a README with other frontmatter) is just not one.
    return /^djl-bot\s*:/m.test(normalized.slice(4, end + 1))
      ? invalid("the settings at the top of the file could not be read")
      : notABot;
  }
  if (!frontmatter || typeof frontmatter !== "object" || Array.isArray(frontmatter)) return notABot;
  const fields = frontmatter as Record<string, unknown>;
  const version = fields["djl-bot"];
  if (version === undefined) return notABot;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return invalid("djl-bot must be a whole number");
  }
  if (version > BOT_PACKAGE_FORMAT_VERSION) {
    return { ok: false, reason: "newer-version", detail: `djl-bot: ${version}` };
  }

  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (!name) return invalid("name is missing");
  if (name.length > BOT_NAME_MAX) return invalid(`name is over ${BOT_NAME_MAX} characters`);
  const description = typeof fields.description === "string" ? fields.description.trim() : "";
  if (description.length > BOT_DESCRIPTION_MAX) {
    return invalid(`description is over ${BOT_DESCRIPTION_MAX} characters`);
  }
  const soul = body.replace(/^\n+/, "").trimEnd();
  if (soul.length > BOT_SOUL_MAX_CHARS) {
    return invalid(`soul is over ${BOT_SOUL_MAX_CHARS} characters`);
  }
  const skillNames = stringList(fields.skills);
  if (skillNames.length > BOT_SKILLS_MAX) return invalid(`more than ${BOT_SKILLS_MAX} skills`);
  const starters = stringList(fields.starters);
  if (starters.length > BOT_STARTERS_MAX) return invalid(`more than ${BOT_STARTERS_MAX} starters`);

  const avatarField = fields.avatar as Record<string, unknown> | undefined;
  const avatar =
    avatarField && typeof avatarField === "object"
      ? {
          emoji: avatarField.emoji,
          color: avatarField.color,
          // A mascot this version doesn't know is dropped rather than refusing the file.
          ...(isMascot(avatarField.mascot) ? { mascot: avatarField.mascot } : {}),
        }
      : DEFAULT_PACKAGE_AVATAR;

  const candidate = {
    name,
    description,
    avatar,
    soul,
    modelSelection: Option.getOrNull(decodeModel(fields.model)),
    computerUse: fields["computer-use"] === true,
    skillNames: skillNames.map((skill) => (typeof skill === "string" ? skill.trim() : skill)),
    starters: starters.map((starter) => (typeof starter === "string" ? starter.trim() : starter)),
    // Suggestions only: a bad value is dropped rather than refusing the whole file.
    ...(isPermission(fields.permission) ? { permission: fields.permission } : {}),
    ...(typeof fields["voice-rate"] === "number" && isVoiceRate(fields["voice-rate"])
      ? { voiceRate: fields["voice-rate"] }
      : {}),
  };
  const decoded = decodePackage(candidate);
  if (Option.isNone(decoded)) {
    return invalid("avatar, skills or starters have the wrong shape");
  }
  const ignoredKeys = Object.keys(fields).filter((key) => !KNOWN_KEYS.has(key));
  return { ok: true, package: decoded.value, ignoredKeys };
}

const SECRET_PATTERNS: ReadonlyArray<{ readonly kind: string; readonly pattern: RegExp }> = [
  // Each prefix must start a token, so words like "risk-benefit-…" or "desk-research-…" pass.
  { kind: "api-key", pattern: /(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}/ },
  { kind: "github-token", pattern: /(?<![A-Za-z0-9_-])gh[pousr]_[A-Za-z0-9]{30,}/ },
  { kind: "aws-key", pattern: /(?<![A-Za-z0-9_-])AKIA[0-9A-Z]{16}/ },
  { kind: "slack-token", pattern: /(?<![A-Za-z0-9_-])xox[abposr]-[A-Za-z0-9-]{10,}/ },
  { kind: "google-key", pattern: /(?<![A-Za-z0-9_-])AIza[0-9A-Za-z_-]{35}/ },
  { kind: "private-key", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

/** Things that look like keys, by line (1-based). Sharing is refused while any are found. */
export function findSecretLikeStrings(text: string): BotSecretFinding[] {
  const findings: BotSecretFinding[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    for (const { kind, pattern } of SECRET_PATTERNS) {
      if (pattern.test(line)) findings.push({ line: index + 1, kind });
    }
  });
  return findings;
}

export function botPackageFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "bot"}.djlbot.md`;
}

const GITHUB_BLOB = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/;

export function toRawGitHubUrl(url: string): string {
  const match = GITHUB_BLOB.exec(url);
  return match ? `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}` : url;
}
