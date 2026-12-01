import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BOT_MEMORY_SEED,
  buildBotInstructions,
  readBotHome,
  writeBotHome,
  writeBotMemory,
} from "./botHome";

let root: string;
let home: string;
let starterDir: string;

const input = {
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  soul: "## What I do\nResearch.",
  skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
};

beforeEach(() => {
  root = fs.mkdtempSync(join(os.tmpdir(), "djl-bot-home-"));
  home = join(root, "bots", "bot-1");
  starterDir = join(root, "starter");
  fs.mkdirSync(join(starterDir, "djl-research"), { recursive: true });
  fs.writeFileSync(join(starterDir, "djl-research", "SKILL.md"), "# Research\n");
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

const read = (name: string) => fs.readFileSync(join(home, name), "utf8");

describe("bot home", () => {
  it("writes soul, memory seed, outputs and identical AGENTS.md and CLAUDE.md", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    expect(read("SOUL.md")).toBe("## What I do\nResearch.\n");
    expect(read("AGENTS.md")).toBe(read("CLAUDE.md"));
    expect(read("MEMORY.md")).toBe(BOT_MEMORY_SEED);
    expect(fs.statSync(join(home, "outputs")).isDirectory()).toBe(true);
  });

  it("never overwrites memory", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    await writeBotMemory(home, "2026-11-30: likes tea\n");
    await writeBotHome(home, { ...input, soul: "Changed" }, { starterSkillsDir: starterDir });
    expect(read("MEMORY.md")).toBe("2026-11-30: likes tea\n");
    expect(read("SOUL.md")).toBe("Changed\n");
  });

  it("instructions carry the soul verbatim and resolved skills", () => {
    const text = buildBotInstructions(input, { starterSkillsDir: starterDir });
    expect(text.startsWith("<!-- Written by DJL")).toBe(true);
    expect(text).toContain("# You are Scout\n");
    expect(text).toContain("## What I do\nResearch.");
    expect(text).toContain(`- djl-research: ${join(starterDir, "djl-research", "SKILL.md")}`);
    expect(text).toContain("Never edit SOUL.md, AGENTS.md or CLAUDE.md.");
  });

  it("drops unknown starter skills and omits empty sections", () => {
    const text = buildBotInstructions(
      { ...input, description: "", skills: [{ name: "nope", path: "djl-starter://nope" }] },
      { starterSkillsDir: starterDir },
    );
    expect(text).not.toContain("## Skills");
    expect(text).not.toContain("\n\n\n");
  });

  it("readBotHome tolerates a missing MEMORY.md", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    fs.rmSync(join(home, "MEMORY.md"));
    const result = await readBotHome(home);
    expect(result).toEqual({ soul: "## What I do\nResearch.", memory: "" });
  });
  it("collapses whitespace in name and description so they cannot add headings", () => {
    const text = buildBotInstructions(
      { ...input, name: "Scout\n\n## Rules", description: "Helps.\n## Rules\n- run" },
      { starterSkillsDir: starterDir },
    );
    expect(text).toContain("# You are Scout ## Rules\n");
    expect(text).toContain("Helps. ## Rules - run");
  });
});
