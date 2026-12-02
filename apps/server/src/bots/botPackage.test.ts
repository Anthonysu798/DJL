import type { BotPackageData } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  botPackageFileName,
  findSecretLikeStrings,
  parseBotPackage,
  serializeBotPackage,
  toRawGitHubUrl,
} from "./botPackage";

const pkg: BotPackageData = {
  name: "Scout",
  description: "查找并核实事实，并给出来源。",
  avatar: { emoji: "🔭", color: "#2563EB" },
  soul: '## What I do\nResearch: "facts" only.\n\n---\n\n## Never\n- Guess.',
  modelSelection: {
    provider: "claudeAgent",
    model: "claude-opus-5-5",
    options: { effort: "high" },
  },
  computerUse: false,
  skillNames: ["djl-research"],
  starters: ["What changed in AI this week?"],
};

describe("bot package", () => {
  it("round-trips a full package", () => {
    expect(parseBotPackage(serializeBotPackage(pkg))).toEqual({
      ok: true,
      package: pkg,
      ignoredKeys: [],
    });
  });

  it("serialized text starts with frontmatter", () => {
    expect(serializeBotPackage(pkg).startsWith("---\ndjl-bot: 1\nname: ")).toBe(true);
  });

  it("file names", () => {
    expect(botPackageFileName("Scout / Finder!")).toBe("scout-finder.djlbot.md");
    expect(botPackageFileName("侦察兵")).toBe("侦察兵.djlbot.md");
    expect(botPackageFileName("🤖")).toBe("bot.djlbot.md");
  });

  it("rejects files that are not DJL bots", () => {
    expect(parseBotPackage("# Hello\n")).toMatchObject({ ok: false, reason: "not-a-bot-file" });
    expect(parseBotPackage("---\nbotmrr: 2\nname: Scout\n---\nbody\n")).toMatchObject({
      ok: false,
      reason: "not-a-bot-file",
    });
    expect(parseBotPackage("---\ndjl-bot: 2\nname: Scout\n---\nbody\n")).toMatchObject({
      ok: false,
      reason: "newer-version",
    });
  });

  it("parses Windows line endings", () => {
    const text = serializeBotPackage(pkg).replaceAll("\n", "\r\n");
    const result = parseBotPackage(text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.package.soul).toBe(pkg.soul);
  });

  it("lists unknown keys", () => {
    const text = serializeBotPackage(pkg).replace(
      "djl-bot: 1\n",
      "djl-bot: 1\nhomepage: https://x.dev\nvoice: calm\n",
    );
    const result = parseBotPackage(text);
    expect(result.ok && result.ignoredKeys).toEqual(["homepage", "voice"]);
  });

  it("bad model becomes null", () => {
    const text = "---\ndjl-bot: 1\nname: Scout\nmodel:\n  provider: nope\n---\nsoul\n";
    const result = parseBotPackage(text);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.package.modelSelection).toBeNull();
      expect(result.package.avatar).toEqual({ emoji: "🤖", color: "#6366F1" });
    }
  });

  it("rejects an oversized soul", () => {
    const text = `---\ndjl-bot: 1\nname: Scout\n---\n${"a".repeat(20_001)}\n`;
    const result = parseBotPackage(text);
    expect(result).toMatchObject({ ok: false, reason: "invalid" });
    if (!result.ok) expect(result.detail).toContain("soul");
  });

  it("finds secrets with line numbers", () => {
    expect(findSecretLikeStrings("line one\nkey sk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA")).toEqual([
      { line: 2, kind: "api-key" },
    ]);
    expect(findSecretLikeStrings("-----BEGIN OPENSSH PRIVATE KEY-----")).toEqual([
      { line: 1, kind: "private-key" },
    ]);
    expect(findSecretLikeStrings("Just a friendly soul.\nNo keys here.")).toEqual([]);
  });

  it("converts GitHub blob links", () => {
    expect(toRawGitHubUrl("https://github.com/acme/bots/blob/main/scout.djlbot.md")).toBe(
      "https://raw.githubusercontent.com/acme/bots/main/scout.djlbot.md",
    );
    expect(toRawGitHubUrl("https://example.com/a.md")).toBe("https://example.com/a.md");
  });
  it("ordinary hyphenated words are not keys", () => {
    expect(
      findSecretLikeStrings(
        "risk-benefit-analysis-for-each-decision\ndesk-research-checklist-template",
      ),
    ).toEqual([]);
  });

  it("a README with non-YAML frontmatter is not a bot file and shows no parser output", () => {
    const result = parseBotPackage("---\ntitle: My notes: draft: one\n  - x\n---\n# Notes\n");
    expect(result).toMatchObject({ ok: false, reason: "not-a-bot-file" });
    const broken = parseBotPackage("---\ndjl-bot: 1\nname: [unclosed\n---\nsoul\n");
    expect(broken).toMatchObject({ ok: false, reason: "invalid" });
    if (!broken.ok) expect(broken.detail).not.toMatch(/YAML|line \d+, column/);
  });

  it("share file round-trips permission and voiceRate but never appIds, serverId or voiceName", () => {
    const v2 = { ...pkg, permission: "ask" as const, voiceRate: 1.5 };
    const leaky = { ...v2, appIds: ["website"], serverId: "server-lab", voiceName: "Samantha" };
    const text = serializeBotPackage(leaky as BotPackageData);
    expect(text).toContain("permission: ask\n");
    expect(text).toContain("voice-rate: 1.5\n");
    expect(text).not.toMatch(/website|server-lab|Samantha/);
    expect(parseBotPackage(text)).toEqual({ ok: true, package: v2, ignoredKeys: [] });

    const hostile = text.replace(
      "djl-bot: 1\n",
      "djl-bot: 1\napp-ids: [website]\nserver: server-lab\nvoice-name: Samantha\n",
    );
    const parsed = parseBotPackage(hostile);
    expect(parsed.ok && parsed.package).toEqual(v2);
    expect(parsed.ok && parsed.ignoredKeys).toEqual(["app-ids", "server", "voice-name"]);
  });

  it("drops a bad permission or voice rate instead of refusing the file", () => {
    const text = serializeBotPackage(pkg).replace(
      "djl-bot: 1\n",
      "djl-bot: 1\npermission: root\nvoice-rate: 9\n",
    );
    const result = parseBotPackage(text);
    expect(result.ok && result.package).toEqual(pkg);
  });

  it("carries a mascot id and drops an unknown one instead of refusing the file", () => {
    const withMascot = { ...pkg, avatar: { ...pkg.avatar, mascot: "panda" as const } };
    const text = serializeBotPackage(withMascot);
    expect(text).toContain("mascot: panda\n");
    expect(parseBotPackage(text)).toEqual({ ok: true, package: withMascot, ignoredKeys: [] });

    const unknown = parseBotPackage(text.replace("mascot: panda", "mascot: griffin"));
    expect(unknown.ok && unknown.package).toEqual(pkg);
    const photo = parseBotPackage(text.replace("mascot: panda", "image: data:image/png;base64,AA"));
    expect(photo.ok && photo.package).toEqual(pkg);
  });

  it("never writes a photo into the file", () => {
    const leaky = { ...pkg, avatar: { ...pkg.avatar, image: "data:image/png;base64,AAAA" } };
    expect(serializeBotPackage(leaky as BotPackageData)).not.toContain("data:image");
  });
});
