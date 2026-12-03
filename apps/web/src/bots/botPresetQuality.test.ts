// Quality rules every bot template must meet, so a prompt change can't quietly make a bot
// unsafe or let it promise what it can't do.
import { describe, expect, it } from "vitest";

import { BOT_PRESETS, presetRoutines, presetSoul } from "./botPresets";

const LANGUAGES = ["en", "zh-Hans", "zh-Hant"] as const;
const NEVER = { en: "## Never", "zh-Hans": "## 绝不", "zh-Hant": "## 絕不" } as const;
// A routine that drafts something for someone else must not send it.
const OUTWARD = /\bdraft/i;
// Plugins a routine may name; naming one means saying what happens when it isn't connected.
const PLUGIN_NAMES =
  /\b(Semrush|WordPress|Webflow|Zapier|Mailchimp|Klaviyo|Bitly|Apollo|Close|Cal\.com|Stripe|Square|PayPal|PostHog|Amplitude|Mixpanel)\b/;
const HOLD_BACK = /(don't send|don't publish|never send|ready to approve|ready for my yes)/i;
// Asking the owner for a business fact (the site, what they sell, who buys it)...
const ASKS_FOR_FACTS = {
  en: /ask (me )?once|ask me and stop/i,
  "zh-Hans": /问一次|先问我/,
  "zh-Hant": /問一次|先問我/,
} as const;
// ...comes only after reading the business profile in the bot's instructions (its heading there).
const BUSINESS_PROFILE = "Your owner's business";

describe("every bot template", () => {
  for (const preset of BOT_PRESETS) {
    describe(preset.id, () => {
      it("says what it must never do, in every language", () => {
        for (const language of LANGUAGES) {
          expect(preset.soul[language], language).toContain(NEVER[language]);
        }
      });

      it("keeps its soul and routines a readable length", () => {
        expect(presetSoul(preset.soul, "en").length).toBeLessThanOrEqual(1_200);
        for (const routine of presetRoutines(preset, "en")) {
          expect(routine.instruction.length, routine.id).toBeLessThanOrEqual(700);
        }
      });

      it("never sends what a routine drafts without a yes", () => {
        for (const routine of preset.routines) {
          if (OUTWARD.test(routine.prompt.en)) {
            expect(routine.prompt.en, routine.id).toMatch(HOLD_BACK);
          }
        }
      });

      it("says what to do when a plugin it uses isn't connected", () => {
        for (const routine of preset.routines) {
          if (PLUGIN_NAMES.test(routine.prompt.en)) {
            expect(routine.prompt.en, routine.id).toMatch(
              /(if (it's|they're|one is|none is|no .* is) connected|if .* connected|otherwise|without it|if it isn't)/i,
            );
          }
        }
      });

      it("reads the business profile before asking for business facts", () => {
        for (const language of LANGUAGES) {
          const texts = [
            preset.soul[language],
            ...preset.routines.map((routine) => routine.prompt[language]),
          ];
          for (const text of texts) {
            if (ASKS_FOR_FACTS[language].test(text)) {
              expect(text, language).toContain(BUSINESS_PROFILE);
            }
          }
        }
      });

      it("has the same routines in every language", () => {
        for (const routine of preset.routines) {
          for (const language of LANGUAGES) {
            expect(
              routine.prompt[language].trim().length,
              `${routine.id} ${language}`,
            ).toBeGreaterThan(20);
          }
        }
      });
    });
  }
});
