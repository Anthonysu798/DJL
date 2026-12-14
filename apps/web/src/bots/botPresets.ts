// FILE: botPresets.ts
// Purpose: The bundled DJL Bot templates (shared with the server in @djl/shared/botPresets) and
//          the new bot dialog's draft of one, named in the desktop's own words: names,
//          one-liners and "Try asking" questions are i18n keys (shell.bots.presets.<id>.*).
// Layer: Web bots data

import type { BotCreateInput } from "@djl/contracts";
import { BLANK_BOT_SOUL, type BotPreset, presetBotInput, presetSoul } from "@djl/shared/botPresets";

import type { BotModelSelection } from "./botLogic";

export * from "@djl/shared/botPresets";

/** Translates a key in the `shell` namespace, e.g. `bots.presets.writer.name`. */
export type BotTranslate = (key: string) => string;

export function presetDraft(input: {
  readonly preset: BotPreset | null;
  readonly language: string;
  readonly translate: BotTranslate;
  readonly modelSelection: BotModelSelection;
}): BotCreateInput {
  const { preset, language, translate, modelSelection } = input;
  if (!preset) {
    return {
      name: translate("bots.blank.defaultName"),
      description: "",
      // A blank buddy starts as Nimbus in its own blue; the emoji is for apps without buddies.
      avatar: { emoji: "🤖", color: "#2082FA", image: null, mascot: "nimbus" },
      soul: presetSoul(BLANK_BOT_SOUL, language),
      modelSelection,
      computerUse: false,
      skills: [],
      starters: [],
      presetId: null,
      importedFrom: null,
    };
  }
  const key = (field: string) => translate(`bots.presets.${preset.id}.${field}`);
  return presetBotInput({
    preset,
    language,
    name: key("name"),
    description: key("description"),
    starters: [key("starter1"), key("starter2"), key("starter3")],
    modelSelection,
  });
}
