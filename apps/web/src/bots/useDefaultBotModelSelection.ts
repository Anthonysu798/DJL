// FILE: useDefaultBotModelSelection.ts
// Purpose: The AI a new bot starts on: the person's default provider and its default model.
// Layer: Web bots hook

import { useMemo } from "react";

import { getCustomModelsByProvider, resolveAppModelSelection, useAppSettings } from "~/appSettings";
import { useComposerDraftStore } from "~/composerDraftStore";
import { buildModelSelection } from "~/providerModelOptions";

import type { BotModelSelection } from "./botLogic";

export function useDefaultBotModelSelection(): BotModelSelection {
  const { settings } = useAppSettings();
  // The AI the person last picked in the composer, when there is one.
  const sticky = useComposerDraftStore((state) =>
    state.stickyActiveProvider
      ? (state.stickyModelSelectionByProvider[state.stickyActiveProvider] ?? null)
      : null,
  );
  return useMemo(() => {
    if (sticky && sticky.provider !== "group") return sticky as BotModelSelection;
    const provider = settings.defaultProvider;
    const model = resolveAppModelSelection(provider, getCustomModelsByProvider(settings), null);
    return buildModelSelection(provider as never, model) as BotModelSelection;
  }, [settings, sticky]);
}
