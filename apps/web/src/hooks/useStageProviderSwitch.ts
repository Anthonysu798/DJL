// FILE: useStageProviderSwitch.ts
// Purpose: Stages an in-thread provider switch from menus and mentions. Nothing reaches the
//          server here: the chat's next message carries the new model and performs the switch.
// Layer: Web hook
// Exports: useStageProviderSwitch

import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import {
  runtimeModeForProviderSwitch,
  type ModelSelection,
  type ProviderKind,
} from "@djl/contracts";
import { useComposerDraftStore } from "../composerDraftStore";
import { canSwitchThreadProvider, resolveThreadHandoffModelSelection } from "../lib/threadHandoff";
import { resolveProviderSendAvailabilityWithRefresh } from "../lib/providerAvailability";
import { useStore } from "../store";
import { type Thread } from "../types";
import { useProviderStatusesForLocalConfig } from "./useProviderStatusesForLocalConfig";
import { useRefreshProviderStatusesNow } from "./useProviderStatusRefresh";

type SwitchableThread = Pick<
  Thread,
  "id" | "projectId" | "messages" | "session" | "modelSelection" | "runtimeMode"
> & { readonly parentThreadId?: Thread["parentThreadId"] };

export function useStageProviderSwitch() {
  const navigate = useNavigate();
  const projects = useStore((store) => store.projects);
  const providerStatuses = useProviderStatusesForLocalConfig();
  const refreshProviderStatuses = useRefreshProviderStatusesNow();

  const stageProviderSwitch = useCallback(
    async (
      thread: SwitchableThread,
      targetProvider: ProviderKind,
      options?: { readonly modelSelection?: ModelSelection },
    ): Promise<void> => {
      if (options?.modelSelection && options.modelSelection.provider !== targetProvider) {
        throw new Error("The selected model does not belong to the chosen provider.");
      }
      if (!canSwitchThreadProvider({ thread })) {
        throw new Error("This chat cannot switch provider right now.");
      }
      const availability = await resolveProviderSendAvailabilityWithRefresh({
        provider: targetProvider,
        statuses: providerStatuses,
        refreshStatuses: () => refreshProviderStatuses({ silent: true }),
      });
      if (!availability.usable) {
        throw new Error(availability.unavailableReason);
      }
      const project = projects.find((entry) => entry.id === thread.projectId);
      const draftStore = useComposerDraftStore.getState();
      const modelSelection =
        options?.modelSelection ??
        resolveThreadHandoffModelSelection({
          sourceThread: thread,
          targetProvider,
          projectDefaultModelSelection: project?.defaultModelSelection,
          stickyModelSelectionByProvider: draftStore.stickyModelSelectionByProvider,
        });
      const currentRuntimeMode =
        draftStore.draftsByThreadId[thread.id]?.runtimeMode ?? thread.runtimeMode;
      draftStore.setModelSelection(thread.id, modelSelection);
      draftStore.setRuntimeMode(
        thread.id,
        runtimeModeForProviderSwitch(targetProvider, currentRuntimeMode),
      );
      await navigate({ to: "/$threadId", params: { threadId: thread.id } });
    },
    [navigate, projects, providerStatuses, refreshProviderStatuses],
  );

  /** "Keep <provider>": the composer goes back to the chat's own model and permission mode. */
  const cancelProviderSwitch = useCallback((thread: Pick<Thread, "id" | "modelSelection">) => {
    const draftStore = useComposerDraftStore.getState();
    draftStore.setModelSelection(thread.id, thread.modelSelection);
    draftStore.setRuntimeMode(thread.id, null);
  }, []);

  return { stageProviderSwitch, cancelProviderSwitch };
}
