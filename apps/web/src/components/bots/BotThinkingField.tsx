// FILE: BotThinkingField.tsx
// Purpose: The "Thinking" control for a DJL Bot: the model's effort levels as a segmented
//          control, a switch for models that only turn thinking on or off, or nothing.
// Layer: UI component

import { type ProviderModelDescriptor } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { type BotModelSelection, botEffortPatch } from "~/bots/botLogic";
import { getComposerTraitSelection } from "~/components/chat/composerTraits";
import { SettingsSegmentedControl } from "~/components/settings/SettingControls";
import { Switch } from "~/components/ui/switch";
import { useProviderModelCatalog } from "~/hooks/useProviderModelCatalog";
import { resolveProviderDiscoveryCwd } from "~/lib/providerDiscovery";
import { serverConfigQueryOptions } from "~/lib/serverReactQuery";
import { buildNextProviderOptions } from "~/providerModelOptions";

/**
 * The provider's live description of the buddy's model. Models the app has no built-in entry for
 * (new Codex or Claude releases) only list their thinking levels here. Reads the same query the
 * AI picker already runs, so it costs no extra discovery.
 */
export function useBotRuntimeModel(value: BotModelSelection): ProviderModelDescriptor | undefined {
  const serverConfigQuery = useQuery(serverConfigQueryOptions());
  const modelHintByProvider = useMemo(
    () => ({ [value.provider]: value.model }),
    [value.model, value.provider],
  );
  return useProviderModelCatalog({
    selectedProvider: value.provider,
    discoveryEnabled: false,
    cwd: resolveProviderDiscoveryCwd({
      activeThreadWorktreePath: null,
      activeProjectCwd: null,
      serverCwd: serverConfigQuery.data?.cwd ?? null,
    }),
    modelHintByProvider,
  }).selectedRuntimeModel;
}

/** Whether this model has any thinking control to show. */
export function botHasThinkingControl(
  value: BotModelSelection,
  runtimeModel?: ProviderModelDescriptor,
): boolean {
  const options = "options" in value ? value.options : undefined;
  const selection = getComposerTraitSelection(
    value.provider,
    value.model,
    "",
    options,
    runtimeModel,
  );
  return selection.effortLevels.length > 0 || selection.thinkingEnabled !== null;
}

export function BotThinkingField(props: {
  readonly value: BotModelSelection;
  readonly runtimeModel?: ProviderModelDescriptor | undefined;
  readonly onChange: (next: BotModelSelection) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const options = "options" in value ? value.options : undefined;
  const selection = getComposerTraitSelection(
    value.provider,
    value.model,
    "",
    options,
    props.runtimeModel,
  );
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
