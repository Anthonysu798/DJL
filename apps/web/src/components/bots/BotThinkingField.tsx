// FILE: BotThinkingField.tsx
// Purpose: The "Thinking" control for a DJL Bot: the model's effort levels as a segmented
//          control, a switch for models that only turn thinking on or off, or nothing.
// Layer: UI component

import { useTranslation } from "react-i18next";

import { type BotModelSelection, botEffortPatch } from "~/bots/botLogic";
import { getComposerTraitSelection } from "~/components/chat/composerTraits";
import { SettingsSegmentedControl } from "~/components/settings/SettingControls";
import { Switch } from "~/components/ui/switch";
import { buildNextProviderOptions } from "~/providerModelOptions";

/** Whether this model has any thinking control to show. */
export function botHasThinkingControl(value: BotModelSelection): boolean {
  const options = "options" in value ? value.options : undefined;
  const selection = getComposerTraitSelection(value.provider, value.model, "", options);
  return selection.effortLevels.length > 0 || selection.thinkingEnabled !== null;
}

export function BotThinkingField(props: {
  readonly value: BotModelSelection;
  readonly onChange: (next: BotModelSelection) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const options = "options" in value ? value.options : undefined;
  const selection = getComposerTraitSelection(value.provider, value.model, "", options);
  const withPatch = (patch: Record<string, unknown>) =>
    onChange({
      ...value,
      options: buildNextProviderOptions(value.provider, options, patch),
    } as BotModelSelection);

  if (selection.effortLevels.length > 0) {
    return (
      <SettingsSegmentedControl
        ariaLabel={t("bots.form.thinking")}
        value={selection.effort ?? selection.effortLevels[0]!.value}
        options={selection.effortLevels.map((level) => ({
          value: level.value,
          label: level.label,
        }))}
        onValueChange={(level) => withPatch(botEffortPatch(value.provider, level))}
      />
    );
  }
  if (selection.thinkingEnabled !== null) {
    return (
      <Switch
        aria-label={t("bots.form.thinking")}
        checked={selection.thinkingEnabled}
        onCheckedChange={(checked) => withPatch({ thinking: checked })}
      />
    );
  }
  return null;
}
