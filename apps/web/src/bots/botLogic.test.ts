import { type Bot, BotCreateInput, BotId, ProjectId, ServerId, ThreadId } from "@djl/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  type BotThreadLike,
  botEffortPatch,
  botPermissionToRuntimeMode,
  botSkillChoices,
  normalizeBotDraft,
  chooseImportedModel,
  duplicateDraft,
  orderBotsByActivity,
  orderRoster,
  pickLatestBotThread,
  pickLatestBotThreadOf,
  pickLatestLocalBotThread,
  resolveBotSkillNames,
  starterSkillRef,
  validateBotDraft,
} from "./botLogic";

const projectA = ProjectId.makeUnsafe("project-a");
const projectB = ProjectId.makeUnsafe("project-b");

const thread = (
  id: string,
  projectId: ProjectId,
  activity: string,
  extra: Partial<BotThreadLike> = {},
): BotThreadLike => ({
  id: ThreadId.makeUnsafe(id),
  projectId,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: activity,
  latestUserMessageAt: null,
  archivedAt: null,
  worktreePath: null,
  ...extra,
});

const bot = (id: string, projectId: ProjectId, createdAt: string): Bot => ({
  id: BotId.makeUnsafe(id),
  projectId,
  homePath: `/tmp/bots/${id}`,
  name: "Scout",
  description: "Finds facts.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
  starters: ["Hi"],
  presetId: "researcher",
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "auto",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt,
  updatedAt: createdAt,
});

describe("bot logic", () => {
  it("pickLatestBotThread ignores other projects and archived chats, newest activity wins", () => {
    const threads = [
      thread("old", projectA, "2026-11-10T00:00:00.000Z"),
      thread("other", projectB, "2026-11-30T00:00:00.000Z"),
      thread("archived", projectA, "2026-11-29T00:00:00.000Z", {
        archivedAt: "2026-11-29T01:00:00.000Z",
      }),
      thread("new", projectA, "2026-11-01T00:00:00.000Z", {
        latestUserMessageAt: "2026-11-20T00:00:00.000Z",
      }),
    ];
    expect(pickLatestBotThread(threads, projectA)).toBe("new");
    expect(pickLatestBotThread([], projectA)).toBeNull();
    // The summary itself comes back, so callers need no second scan to find it.
    expect(pickLatestBotThreadOf(threads, projectA)).toBe(threads[3]);
  });

  it("pickLatestLocalBotThread skips worktree chats, even newer ones", () => {
    const threads = [
      thread("local", projectA, "2026-11-02T00:00:00.000Z"),
      thread("worktree", projectA, "2026-11-05T00:00:00.000Z", { worktreePath: "/tmp/wt" }),
    ];
    expect(pickLatestBotThread(threads, projectA)).toBe("worktree");
    expect(pickLatestLocalBotThread(threads, projectA)).toBe("local");
    expect(pickLatestLocalBotThread(threads.slice(1), projectA)).toBeNull();
  });

  it("orderBotsByActivity puts the most recently used bot first, then new bots", () => {
    const quiet = bot("quiet", ProjectId.makeUnsafe("p-quiet"), "2026-11-01T00:00:00.000Z");
    const busy = bot("busy", projectA, "2026-10-01T00:00:00.000Z");
    const fresh = bot("fresh", ProjectId.makeUnsafe("p-fresh"), "2026-11-25T00:00:00.000Z");
    const ordered = orderBotsByActivity(
      [quiet, busy, fresh],
      [thread("t", projectA, "2026-11-30T00:00:00.000Z")],
    );
    expect(ordered.map((entry) => entry.id)).toEqual(["busy", "fresh", "quiet"]);
  });

  it("resolveBotSkillNames matches case-insensitively and lists missing names", () => {
    const result = resolveBotSkillNames(
      ["DJL-Research", "mystery-skill"],
      [{ name: "djl-research", path: "/skills/djl-research/SKILL.md" }],
    );
    expect(result.skills).toEqual([
      { name: "djl-research", path: "/skills/djl-research/SKILL.md" },
    ]);
    expect(result.missing).toEqual(["mystery-skill"]);
  });

  it("starterSkillRef points at the bundled skill", () => {
    expect(starterSkillRef("pptx")).toEqual({ name: "pptx", path: "djl-starter://pptx" });
  });

  it("chooseImportedModel keeps a ready provider and falls back otherwise", () => {
    const fallback = { provider: "claudeAgent" as const, model: "claude-opus-5-5" };
    const suggested = { provider: "codex" as const, model: "gpt-5.5" };
    expect(chooseImportedModel(suggested, new Set(["codex"]), fallback)).toEqual(suggested);
    expect(chooseImportedModel(suggested, new Set(["claudeAgent"]), fallback)).toEqual(fallback);
    expect(chooseImportedModel(null, new Set(["codex"]), fallback)).toEqual(fallback);
  });

  it("botEffortPatch maps per provider", () => {
    expect(botEffortPatch("claudeAgent", "high")).toEqual({ effort: "high" });
    expect(botEffortPatch("codex", "high")).toEqual({ reasoningEffort: "high" });
    expect(botEffortPatch("gemini", "low")).toEqual({ thinkingLevel: "low" });
    expect(botEffortPatch("kimi", "high")).toEqual({});
  });

  it("validateBotDraft", () => {
    expect(validateBotDraft({ name: "  ", soul: "" })).toEqual({ name: "required" });
    expect(validateBotDraft({ name: "a".repeat(65), soul: "" })).toEqual({ name: "tooLong" });
    expect(validateBotDraft({ name: "Scout", soul: "a".repeat(20_001) })).toEqual({
      soul: "tooLong",
    });
    expect(validateBotDraft({ name: "Scout", soul: "ok" })).toEqual({});
  });

  it("duplicate keeps permission ask and voice", () => {
    const voice = { autoRead: true, voiceName: "Samantha", rate: 1.5 };
    const original = {
      ...bot("scout", projectA, "2026-11-01T00:00:00.000Z"),
      importedFrom: "helper.djlbot.md",
      permission: "ask" as const,
      voice,
    };
    const draft = duplicateDraft(original, "My soul", "Scout copy");
    expect(draft.permission).toBe("ask");
    expect(draft.voice).toEqual(voice);
    expect(Schema.decodeUnknownSync(BotCreateInput)(draft).permission).toBe("ask");
  });

  it("duplicateDraft renames and keeps skills and AI", () => {
    const original = bot("scout", projectA, "2026-11-01T00:00:00.000Z");
    const draft = duplicateDraft(original, "My soul", "Scout copy");
    expect(draft).toEqual({
      name: "Scout copy",
      description: original.description,
      avatar: original.avatar,
      soul: "My soul",
      modelSelection: original.modelSelection,
      computerUse: false,
      skills: original.skills,
      starters: original.starters,
      presetId: "researcher",
      importedFrom: null,
      permission: original.permission,
      voice: original.voice,
      appIds: original.appIds,
      serverId: original.serverId,
    });
  });

  it("a copy keeps its original's app access and server", () => {
    const original = {
      ...bot("scout", projectA, "2026-11-01T00:00:00.000Z"),
      appIds: ["website"],
      serverId: ServerId.makeUnsafe("server-lab"),
    };
    const decoded = Schema.decodeUnknownSync(BotCreateInput)(
      duplicateDraft(original, "My soul", "Scout copy"),
    );
    expect(decoded.appIds).toEqual(["website"]);
    expect(decoded.serverId).toBe("server-lab");
  });
  it("botSkillChoices adds DJL's bundled skills without duplicating catalog entries", () => {
    const choices = botSkillChoices([
      { name: "djl-research", path: "/home/me/.djl/skills/djl-research/SKILL.md" },
      { name: "imagegen", path: "/skills/imagegen/SKILL.md" },
    ]);
    expect(choices.filter((choice) => choice.name === "djl-research")).toEqual([
      { name: "djl-research", path: "/home/me/.djl/skills/djl-research/SKILL.md" },
    ]);
    expect(choices).toContainEqual({ name: "pptx", path: "djl-starter://pptx" });
    expect(choices).toContainEqual({ name: "imagegen", path: "/skills/imagegen/SKILL.md" });
  });

  it("resolveBotSkillNames finds bundled skills through botSkillChoices", () => {
    expect(resolveBotSkillNames(["pptx"], botSkillChoices([]))).toEqual({
      skills: [{ name: "pptx", path: "djl-starter://pptx" }],
      missing: [],
    });
  });
  it("normalizeBotDraft trims name, description and questions so the save is accepted", () => {
    const original = bot("scout", projectA, "2026-11-01T00:00:00.000Z");
    const draft = normalizeBotDraft({
      ...duplicateDraft(original, "Soul", " Scout "),
      description: " Finds facts. ",
      starters: ["Plan my week ", "   "],
    });
    expect(draft).toMatchObject({
      name: "Scout",
      description: "Finds facts.",
      starters: ["Plan my week"],
    });
    expect(() => Schema.decodeUnknownSync(BotCreateInput)(draft)).not.toThrow();
  });
});

describe("orderRoster", () => {
  it("orders pinned first, hidden last, then by activity", () => {
    const at = "2026-11-01T00:00:00.000Z";
    const make = (id: string, extra: Partial<Bot> = {}): Bot => ({
      ...bot(id, ProjectId.makeUnsafe(`p-${id}`), at),
      ...extra,
    });
    const quiet = make("quiet");
    const busy = make("busy");
    const pinnedOld = make("pinned-old", { pinned: true });
    const pinnedNew = make("pinned-new", { pinned: true });
    const hidden = make("hidden", { hidden: true });
    const hiddenPinned = make("hidden-pinned", { hidden: true, pinned: true });
    const threads = [
      thread("t1", ProjectId.makeUnsafe("p-busy"), "2026-11-30T00:00:00.000Z"),
      thread("t2", ProjectId.makeUnsafe("p-pinned-new"), "2026-11-29T00:00:00.000Z"),
      thread("thread-3", ProjectId.makeUnsafe("p-pinned-old"), "2026-11-02T00:00:00.000Z"),
      thread("t4", ProjectId.makeUnsafe("p-hidden-pinned"), "2026-11-28T00:00:00.000Z"),
    ];

    const roster = orderRoster([quiet, hidden, pinnedOld, busy, hiddenPinned, pinnedNew], threads);

    expect(roster.pinned.map((entry) => entry.id)).toEqual(["pinned-new", "pinned-old"]);
    expect(roster.others.map((entry) => entry.id)).toEqual(["busy", "quiet"]);
    expect(roster.hidden.map((entry) => entry.id)).toEqual(["hidden-pinned", "hidden"]);
  });
});

describe("botPermissionToRuntimeMode", () => {
  it("maps ask to approval-required and auto to full-access", () => {
    expect(botPermissionToRuntimeMode("ask")).toBe("approval-required");
    expect(botPermissionToRuntimeMode("auto")).toBe("full-access");
  });
});
