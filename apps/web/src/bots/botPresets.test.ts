import { BOT_BUDDIES, BOT_SOUL_MAX_CHARS, BotCreateInput } from "@djl/contracts";
import { Schema } from "effect";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import englishCatalog from "../i18n/locales/en.json";
import { BOT_LOCALES } from "./botPresetLocales.testkit";
import { BLANK_BOT_SOUL, BOT_PRESETS, presetDraft, presetRoutines, presetSoul } from "./botPresets";

const starterSkillIds = new Set(
  readdirSync(
    fileURLToPath(new URL("../../../../packages/starter-skills/skills", import.meta.url)),
  ),
);

const modelSelection = { provider: "codex" as const, model: "gpt-5.5" };

const translate = (key: string) => {
  const value = key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown>)?.[part],
      englishCatalog.shell,
    );
  return typeof value === "string" ? value : key;
};

describe("bot templates", () => {
  it("every preset skill is a bundled starter skill", () => {
    for (const preset of BOT_PRESETS) {
      for (const skill of preset.skills) expect(starterSkillIds, `${preset.id}`).toContain(skill);
    }
  });

  it("ids are unique, colors are hex and souls fit the limit", () => {
    expect(new Set(BOT_PRESETS.map((preset) => preset.id)).size).toBe(BOT_PRESETS.length);
    expect(BOT_PRESETS).toHaveLength(13);
    for (const preset of BOT_PRESETS) {
      expect(preset.color).toMatch(/^#[0-9A-F]{6}$/);
      expect(preset.emoji.length).toBeGreaterThan(0);
      for (const soul of [preset.soul.en, preset.soul["zh-Hans"]]) {
        expect(soul.length).toBeGreaterThan(0);
        expect(soul.length).toBeLessThanOrEqual(BOT_SOUL_MAX_CHARS);
      }
    }
  });

  it("only the computer helper turns computer use on", () => {
    expect(BOT_PRESETS.filter((preset) => preset.computerUse).map((preset) => preset.id)).toEqual([
      "computer",
    ]);
  });

  it("presetSoul picks the person's Chinese, or English told to reply in their language", () => {
    expect(presetSoul(BLANK_BOT_SOUL, "zh-Hant")).toBe(BLANK_BOT_SOUL["zh-Hant"]);
    expect(presetSoul(BLANK_BOT_SOUL, "zh-Hans")).toBe(BLANK_BOT_SOUL["zh-Hans"]);
    expect(presetSoul(BLANK_BOT_SOUL, "en-US")).toBe(BLANK_BOT_SOUL.en);
    expect(presetSoul(BLANK_BOT_SOUL, "ja")).toBe(
      `${BLANK_BOT_SOUL.en}\n\n## Language\nReply in Japanese.`,
    );
  });

  it("presetDraft builds a valid create input", () => {
    const researcher = BOT_PRESETS.find((preset) => preset.id === "researcher")!;
    const draft = presetDraft({ preset: researcher, language: "en", translate, modelSelection });
    expect(Schema.decodeUnknownSync(BotCreateInput)(draft).name).toBe("Researcher");
    expect(draft.skills[0]?.path).toBe("djl-starter://djl-research");
    expect(draft.starters).toHaveLength(3);
    expect(draft.presetId).toBe("researcher");
    const blank = presetDraft({ preset: null, language: "en", translate, modelSelection });
    expect(blank).toMatchObject({
      name: "My buddy",
      description: "",
      starters: [],
      presetId: null,
    });
  });

  it("Zapier stands in for Google Analytics, Gmail, Calendar, Shopify and WooCommerce", () => {
    for (const [id, service] of [
      ["seo", "Google Analytics"],
      ["sales", "Gmail"],
      ["money", "Shopify"],
    ] as const) {
      const preset = BOT_PRESETS.find((entry) => entry.id === id)!;
      expect(preset.plugins, id).toContain("zapier");
      for (const language of ["en", "zh-Hans", "zh-Hant"] as const) {
        expect(preset.soul[language], `${id} ${language}`).toContain("Zapier");
      }
      expect(preset.soul.en, id).toContain(service);
    }
  });

  it("the money bot knows a Stripe failed-payment webhook can start it, and never retries", () => {
    const money = BOT_PRESETS.find((entry) => entry.id === "money")!;
    for (const language of ["en", "zh-Hans", "zh-Hant"] as const) {
      expect(money.soul[language], language).toContain("payment_intent.payment_failed");
      expect(money.soul[language], language).toContain("Stripe");
    }
    expect(money.soul.en).toContain("Developers → Webhooks");
    expect(money.soul.en).toMatch(/alert/);
  });

  it("SEO hands its briefs to a writer bot, and growth may hand a post to a social media bot", () => {
    const routine = (presetId: string, routineId: string) =>
      BOT_PRESETS.find((entry) => entry.id === presetId)!.routines.find(
        (entry) => entry.id === routineId,
      )!;
    const briefs = routine("seo", "weeklyBriefs");
    const plan = routine("growth", "weeklyPlan");
    for (const language of ["en", "zh-Hans", "zh-Hant"] as const) {
      expect(briefs.prompt[language], language).toContain("djl_hand_off");
      expect(plan.prompt[language], language).toContain("djl_hand_off");
    }
    expect(briefs.prompt.en).toContain(
      "If you have a writer bot on your team, hand each brief to it",
    );
    expect(plan.prompt.en).toContain("Social media bot");
  });

  it("only the money and sales bots are limited to their own plugins", () => {
    for (const preset of BOT_PRESETS) {
      const draft = presetDraft({ preset, language: "en", translate, modelSelection });
      if (preset.id === "money" || preset.id === "sales") {
        expect(draft.appIds, preset.id).toEqual(preset.plugins);
      } else {
        expect(draft.appIds, preset.id).toBeUndefined();
      }
    }
  });

  it("every routine has a short name in every language", () => {
    for (const [locale, catalog] of BOT_LOCALES) {
      const presets = catalog.shell.bots.presets as Record<string, Record<string, unknown>>;
      for (const preset of BOT_PRESETS) {
        for (const routine of preset.routines) {
          const names = presets[preset.id]?.routineNames as Record<string, string> | undefined;
          const name = names?.[routine.id];
          expect(name, `${locale} ${preset.id}.${routine.id}`).toBeTruthy();
          expect(name!.length, `${locale} ${preset.id}.${routine.id}`).toBeLessThanOrEqual(60);
        }
      }
    }
  });

  it("Traditional Chinese gets its own souls and routine instructions", () => {
    // Characters that only exist in Simplified Chinese.
    const simplifiedOnly =
      /[这们为个说时会来对发后过还进问么东两买从关写办务动图实总数无点电确经给续网联让议记设读转软达选钱长间题风验页项顾预单]/;
    for (const preset of BOT_PRESETS) {
      const soul = presetSoul(preset.soul, "zh-Hant");
      expect(soul, preset.id).not.toBe(preset.soul["zh-Hans"]);
      expect(soul, preset.id).not.toMatch(simplifiedOnly);
      for (const routine of presetRoutines(preset, "zh-Hant")) {
        expect(routine.instruction, `${preset.id}.${routine.id}`).not.toMatch(simplifiedOnly);
      }
    }
    expect(presetSoul(BLANK_BOT_SOUL, "zh-TW")).toBe(BLANK_BOT_SOUL["zh-Hant"]);
    expect(presetSoul(BLANK_BOT_SOUL, "zh-Hans")).toBe(BLANK_BOT_SOUL["zh-Hans"]);
  });

  it("in other languages the bot is told to reply in that language", () => {
    const writer = BOT_PRESETS.find((preset) => preset.id === "writer")!;
    expect(presetSoul(writer.soul, "ja")).toMatch(/^## What I do[\s\S]*Reply in Japanese/);
    expect(presetSoul(writer.soul, "es-419")).toContain("Reply in Spanish");
    expect(presetSoul(writer.soul, "fr")).toContain("Reply in French");
    expect(presetSoul(writer.soul, "ko")).toContain("Reply in Korean");
    expect(presetSoul(writer.soul, "en")).not.toContain("Reply in");
  });

  it("every preset wears its own buddy, which its draft uses", () => {
    const mascots = BOT_PRESETS.map((preset) => preset.mascot);
    expect(new Set(mascots).size).toBe(BOT_PRESETS.length);
    for (const preset of BOT_PRESETS) {
      expect(BOT_BUDDIES).toContain(preset.mascot);
      const draft = presetDraft({ preset, language: "en", translate, modelSelection });
      expect(draft.avatar.mascot, preset.id).toBe(preset.mascot);
    }
  });

  it("every preset has English strings", () => {
    const presets = englishCatalog.shell.bots.presets as Record<string, Record<string, unknown>>;
    for (const preset of BOT_PRESETS) {
      for (const key of ["name", "description", "starter1", "starter2", "starter3"]) {
        expect(presets[preset.id]?.[key], `${preset.id}.${key}`).toBeTruthy();
      }
    }
  });
  it("every preset's draft is a valid create input", () => {
    for (const preset of BOT_PRESETS) {
      const draft = presetDraft({ preset, language: "en", translate, modelSelection });
      expect(() => Schema.decodeUnknownSync(BotCreateInput)(draft), preset.id).not.toThrow();
    }
  });
  it("every preset's draft passes the RPC client's payload check", () => {
    for (const preset of [null, ...BOT_PRESETS]) {
      const draft = presetDraft({ preset, language: "en", translate, modelSelection });
      // The draft is what callers send; only serverId's brand differs from the decoded type.
      expect(
        () => BotCreateInput.makeUnsafe(draft as typeof BotCreateInput.Type),
        preset?.id ?? "blank",
      ).not.toThrow();
    }
  });

  // DJL's own catalog, read from the server's source so a template never recommends a plugin
  // that the Plugins page cannot install.
  const catalogIds = new Set(
    [
      "../../../../apps/server/src/plugins/hostedPlugins.ts",
      "../../../../packages/contracts/src/builtInPlugins.ts",
    ].flatMap((path) =>
      [
        ...readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8").matchAll(
          /^ {2,4}id: "([a-z0-9-]+)"/gm,
        ),
      ].map((match) => match[1]),
    ),
  );

  it("every recommended plugin is in DJL's plugin catalog", () => {
    expect(catalogIds.size).toBeGreaterThan(50);
    for (const preset of BOT_PRESETS) {
      for (const plugin of preset.plugins) expect(catalogIds, preset.id).toContain(plugin);
    }
  });

  it("the money, SEO, growth, sales and analyst bots come with plugins and routines", () => {
    for (const id of ["seo", "growth", "sales", "money", "analyst"]) {
      const preset = BOT_PRESETS.find((candidate) => candidate.id === id)!;
      expect(preset.plugins.length, id).toBeGreaterThan(0);
      expect(preset.routines.length, id).toBeGreaterThan(0);
    }
  });

  it("every routine has an instruction in both languages and a label in every language", () => {
    for (const preset of BOT_PRESETS) {
      for (const routine of preset.routines) {
        expect(routine.prompt.en.length, routine.id).toBeGreaterThan(20);
        expect(routine.prompt["zh-Hans"].length, routine.id).toBeGreaterThan(5);
        for (const [locale, catalog] of BOT_LOCALES) {
          const label = (catalog.shell.bots.presets as Record<string, Record<string, unknown>>)[
            preset.id
          ]?.routines as Record<string, string> | undefined;
          expect(label?.[routine.id], `${locale} ${preset.id}.${routine.id}`).toBeTruthy();
        }
      }
    }
  });

  it("every new template is named in every language", () => {
    for (const [locale, catalog] of BOT_LOCALES) {
      const presets = catalog.shell.bots.presets as Record<string, Record<string, unknown>>;
      for (const id of ["seo", "growth", "sales", "money"]) {
        for (const key of ["name", "description", "starter1", "starter2", "starter3"]) {
          expect(presets[id]?.[key], `${locale} ${id}.${key}`).toBeTruthy();
        }
      }
    }
  });

  it("presetRoutines gives the routine in the person's language with its schedule", () => {
    const seo = BOT_PRESETS.find((preset) => preset.id === "seo")!;
    const [first] = presetRoutines(seo, "zh-Hans");
    expect(first?.instruction).toBe(seo.routines[0]!.prompt["zh-Hans"]);
    expect(first?.when).toEqual(seo.routines[0]!.when);
    expect(presetRoutines(seo, "fr")[0]?.instruction).toBe(
      `${seo.routines[0]!.prompt.en} Reply in French.`,
    );
    expect(presetRoutines(seo, "en")[0]?.instruction).toBe(seo.routines[0]!.prompt.en);
  });
});
