// FILE: useDefaultBotModelSelection.ts
// Purpose: The AI a new bot starts on: the person's default provider and its default model.
// Layer: Web bots hook

import { useMemo } from "react";

import { getCustomModelsByProvider, resolveAppModelSelection, useAppSettings } from "~/appSettings";
import { buildModelSelection } from "~/providerModelOptions";

import type { BotModelSelection } from "./botLogic";

export function useDefaultBotModelSelection(): BotModelSelection {
  const { settings } = useAppSettings();
  return useMemo(() => {
    const provider = settings.defaultProvider;
    const model = resolveAppModelSelection(provider, getCustomModelsByProvider(settings), null);
    return buildModelSelection(provider as never, model) as BotModelSelection;
  }, [settings]);
}
