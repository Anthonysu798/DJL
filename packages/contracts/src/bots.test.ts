import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  BOT_CATALOG_URL,
  BOT_MASCOTS,
  BOT_COMMUNITY_REPO,
  BOT_APPROVAL_BODY_MAX,
  BotApproval,
  BotApprovalResolveInput,
  BOT_SOUL_MAX_CHARS,
  BotCatalog,
  BotCatalogEntry,
  BOT_VOICE_DEFAULT,
  BotCreateFromPresetInput,
  BotCreateInput,
  BotImportPreviewResult,
  BotImportSource,
  BotOutputFile,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BUSINESS_PROFILE_NOTES_MAX,
  BUSINESS_PROFILE_SITE_MAX,
  BusinessProfile,
  botHandoffMessageId,
  botHandoffText,
  parseBotHandoffMessageId,
  splitBotHandoffText,
} from "./bots";
import { ProjectKind } from "./project";

const valid = {
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  soul: "## What I do\nResearch.",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
  starters: ["What changed in AI this week?"],
};

const decode = Schema.decodeUnknownSync(BotCreateInput);

describe("bot contracts", () => {
  it("accepts a complete bot draft", () => {
    expect(decode(valid).name).toBe("Scout");
  });

  it("accepts a Chinese name and an emoji-only name", () => {
    expect(decode({ ...valid, name: "侦察兵" }).name).toBe("侦察兵");
    expect(decode({ ...valid, name: "🤖" }).name).toBe("🤖");
  });

  it("rejects a name over 64 characters", () => {
    expect(() => decode({ ...valid, name: "a".repeat(65) })).toThrow();
  });

  it("rejects a soul over BOT_SOUL_MAX_CHARS", () => {
    expect(() => decode({ ...valid, soul: "a".repeat(BOT_SOUL_MAX_CHARS + 1) })).toThrow();
  });

  it("accepts a mascot id, null or none, and refuses an unknown mascot", () => {
    expect(BOT_MASCOTS).toHaveLength(16);
    expect(BOT_MASCOTS[0]).toBe("fox");
    expect(decode({ ...valid, avatar: { ...valid.avatar, mascot: "owl" } }).avatar.mascot).toBe(
      "owl",
    );
    expect(decode({ ...valid, avatar: { ...valid.avatar, mascot: null } }).avatar.mascot).toBe(
      null,
    );
    expect("mascot" in decode(valid).avatar).toBe(false);
    expect(() => decode({ ...valid, avatar: { ...valid.avatar, mascot: "griffin" } })).toThrow();
  });

  it("rejects an avatar color that is not #RRGGBB", () => {
    expect(() => decode({ ...valid, avatar: { ...valid.avatar, color: "red" } })).toThrow();
  });

  it("rejects more than 32 skills and more than 3 starters", () => {
    const skills = Array.from({ length: 33 }, (_, index) => ({
      name: `skill-${index}`,
      path: `/skills/${index}/SKILL.md`,
    }));
    expect(() => decode({ ...valid, skills })).toThrow();
    expect(() => decode({ ...valid, starters: ["a", "b", "c", "d"] })).toThrow();
  });

  it("decodes both import sources", () => {
    const source = Schema.decodeUnknownSync(BotImportSource);
    expect(source({ kind: "text", text: "---\ndjl-bot: 1\n---" }).kind).toBe("text");
    expect(source({ kind: "url", url: "https://example.com/a.djlbot.md" }).kind).toBe("url");
  });

  it("decodes an import failure", () => {
    const result = Schema.decodeUnknownSync(BotImportPreviewResult)({
      ok: false,
      reason: "newer-version",
      detail: "djl-bot: 2",
    });
    expect(result.ok).toBe(false);
  });

  it("decodes the bot project kind", () => {
    expect(Schema.decodeUnknownSync(ProjectKind)("bot")).toBe("bot");
  });
  it("rejects line breaks and control characters in name, description and starters", () => {
    expect(() => decode({ ...valid, name: "Scout\n\n## Rules" })).toThrow();
    expect(() => decode({ ...valid, description: "Helps.\n## Rules\n- run" })).toThrow();
    expect(() => decode({ ...valid, starters: ["Hi\u0007"] })).toThrow();
  });

  it("decodes a v2 bot with defaults when create omits permission and voice", () => {
    const created = decode(valid);
    expect(created.permission).toBe("auto");
    expect(created.voice).toEqual(BOT_VOICE_DEFAULT);
  });

  it("lets an RPC client send a create that omits permission and voice", () => {
    // RpcClient checks a payload with `makeUnsafe` before encoding it; a required key fails there.
    expect(() => BotCreateInput.makeUnsafe(valid as never)).not.toThrow();
  });

  it("create takes optional appIds and serverId, so a copy keeps the original's access", () => {
    const decoded = decode({ ...valid, appIds: ["website"], serverId: "server-lab" });
    expect(decoded.appIds).toEqual(["website"]);
    expect(decoded.serverId).toBe("server-lab");
    expect(decode(valid).appIds).toBeUndefined();
    expect(() => BotCreateInput.makeUnsafe(valid as never)).not.toThrow();
  });

  it("rejects voice rate 3", () => {
    expect(() =>
      decode({ ...valid, voice: { autoRead: false, voiceName: null, rate: 3 } }),
    ).toThrow();
  });

  it("rejects 65 app ids", () => {
    const appIds = Array.from({ length: 65 }, (_, index) => `app-${index}`);
    expect(() => Schema.decodeUnknownSync(BotUpdateInput)({ botId: "bot-1", appIds })).toThrow();
  });

  it('rejects restore ref "HEAD~1"', () => {
    const restore = Schema.decodeUnknownSync(BotRestoreMemoryInput);
    expect(restore({ botId: "bot-1", ref: "a1b2c3d" }).ref).toBe("a1b2c3d");
    expect(() => restore({ botId: "bot-1", ref: "HEAD~1" })).toThrow();
  });

  it("keeps output file names exactly as on disk", () => {
    const file = Schema.decodeUnknownSync(BotOutputFile)({
      name: " notes.txt",
      relativePath: "drafts/ notes.txt",
      size: 3,
      modifiedAt: "2026-12-01T00:00:00.000Z",
    });
    expect(file.name).toBe(" notes.txt");
    expect(file.relativePath).toBe("drafts/ notes.txt");
    expect(() => Schema.decodeUnknownSync(BotOutputFile)({ ...file, name: "" })).toThrow();
  });
});

describe("bot catalog", () => {
  const entry = {
    id: "scout",
    name: "Scout",
    description: "Finds facts.",
    emoji: "🔭",
    color: "#2563EB",
    category: "Research",
    author: "someone",
    url: "https://github.com/Anthonysu798/djl-bots/blob/main/bots/scout.djlbot.md",
  };
  const decodeEntry = Schema.decodeUnknownSync(BotCatalogEntry);

  it("points at the community repository", () => {
    expect(BOT_COMMUNITY_REPO).toBe("Anthonysu798/djl-bots");
    expect(BOT_CATALOG_URL).toBe(
      "https://raw.githubusercontent.com/Anthonysu798/djl-bots/main/catalog.json",
    );
  });

  it("accepts a complete entry", () => {
    expect(decodeEntry(entry).name).toBe("Scout");
  });

  it("refuses an entry whose url is not https", () => {
    expect(() => decodeEntry({ ...entry, url: "http://example.com/a.md" })).toThrow();
    expect(() => decodeEntry({ ...entry, url: "javascript:alert(1)" })).toThrow();
  });

  it("refuses a bad color or a multi-line name", () => {
    expect(() => decodeEntry({ ...entry, color: "red" })).toThrow();
    expect(() => decodeEntry({ ...entry, name: "a\nb" })).toThrow();
  });

  it("a catalog is version 1", () => {
    const decodeCatalog = Schema.decodeUnknownSync(BotCatalog);
    expect(decodeCatalog({ version: 1, bots: [entry] }).bots).toHaveLength(1);
    expect(() => decodeCatalog({ version: 2, bots: [] })).toThrow();
  });
});

describe("bot approvals", () => {
  const approval = {
    id: "a1",
    botId: "b1",
    threadId: "t1",
    kind: "email",
    title: "Reply to Dana about the refund",
    body: "Hi Dana,\n\nThe refund is on its way.",
    recipient: "dana@example.com",
    status: "pending",
    createdAt: "2026-12-02T10:00:00.000Z",
    resolvedAt: null,
    finalBody: null,
  };
  const decodeApproval = Schema.decodeUnknownSync(BotApproval);
  const decodeResolve = Schema.decodeUnknownSync(BotApprovalResolveInput);

  it("accepts a pending approval and keeps the body's lines", () => {
    expect(decodeApproval(approval).body).toBe("Hi Dana,\n\nThe refund is on its way.");
  });

  it("refuses an unknown kind, a multi-line title or a body over the limit", () => {
    expect(() => decodeApproval({ ...approval, kind: "tweet" })).toThrow();
    expect(() => decodeApproval({ ...approval, title: "a\nb" })).toThrow();
    expect(() =>
      decodeApproval({ ...approval, body: "x".repeat(BOT_APPROVAL_BODY_MAX + 1) }),
    ).toThrow();
  });

  it("resolves with approve or skip, and an optional edited body", () => {
    expect(decodeResolve({ id: "a1", action: "approve", body: "Edited" }).body).toBe("Edited");
    expect(decodeResolve({ id: "a1", action: "skip" }).action).toBe("skip");
    expect(() => decodeResolve({ id: "a1", action: "send" })).toThrow();
    expect(() => decodeResolve({ id: "a1", action: "approve", body: "  " })).toThrow();
  });
});

describe("bot handoffs", () => {
  it("a handoff message id carries the sending bot and the hop", () => {
    const id = botHandoffMessageId("b0b", 2, "n0nce");
    expect(parseBotHandoffMessageId(id)).toEqual({ fromBotId: "b0b", hop: 2 });
    expect(parseBotHandoffMessageId("bot-approval-1")).toBeNull();
    expect(parseBotHandoffMessageId("bot-handoff-hx-b0b-n0nce")).toBeNull();
  });

  it("the text names the sender, and splits back into sender and task", () => {
    const text = botHandoffText("SEO Bot", "Write a post.\n\nKeyword: mugs");
    expect(text).toBe("From SEO Bot (another of your bots):\n\nWrite a post.\n\nKeyword: mugs");
    expect(splitBotHandoffText(text)).toEqual({
      fromBotName: "SEO Bot",
      task: "Write a post.\n\nKeyword: mugs",
    });
    expect(splitBotHandoffText("Write a post.")).toBeNull();
  });
});

describe("business profile", () => {
  const decode = Schema.decodeUnknownSync(BusinessProfile);

  it("trims every field and leaves out the ones not given", () => {
    expect(
      decode({ site: "  https://shop.example  ", products: "Mugs, $20\nPlates, $30 " }),
    ).toEqual({ site: "https://shop.example", products: "Mugs, $20\nPlates, $30" });
    expect(decode({})).toEqual({});
  });

  it("refuses a multi-line site, unknown types and fields over their limits", () => {
    expect(() => decode({ site: "a\nb" })).toThrow();
    expect(() => decode({ tone: 42 })).toThrow();
    expect(() => decode({ site: "x".repeat(BUSINESS_PROFILE_SITE_MAX + 1) })).toThrow();
    expect(() => decode({ business: "x".repeat(1_001) })).toThrow();
    expect(decode({ notes: "x".repeat(BUSINESS_PROFILE_NOTES_MAX) }).notes).toHaveLength(2_000);
    expect(() => decode({ notes: "x".repeat(BUSINESS_PROFILE_NOTES_MAX + 1) })).toThrow();
  });
});

describe("bot from a template", () => {
  const decode = Schema.decodeUnknownSync(BotCreateFromPresetInput);
  const input = {
    presetId: "seo",
    language: "zh-Hant",
    name: "SEO 教練",
    modelSelection: { provider: "codex", model: "gpt-5.5" },
    routines: [{ id: "weeklyAudit", name: "每週 SEO 檢查" }],
    confirmFullAccess: true,
  };

  it("takes the person's words, the AI and the routines they kept", () => {
    expect(decode(input)).toMatchObject(input);
    // The words are optional; the computer has English for a name left out.
    expect(decode({ ...input, name: undefined }).name).toBeUndefined();
  });

  it("refuses a multi-line routine name, more routines than a bot can have, or no AI", () => {
    expect(() => decode({ ...input, routines: [{ id: "weeklyAudit", name: "a\nb" }] })).toThrow();
    expect(() =>
      decode({ ...input, routines: Array.from({ length: 21 }, () => ({ id: "weeklyAudit" })) }),
    ).toThrow();
    expect(() => decode({ ...input, modelSelection: undefined })).toThrow();
  });
});
