// FILE: useMachineSwitchFollower.ts
// Purpose: Wires the desktop's "backend URL changed" event to the in-place machine switch: the
//          socket, the stores and the cached queries move to the new machine without a reload.
// Layer: Machines runtime (mounted once, in the root route)

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { useGroupStore } from "~/multiAgents/groupStore";
import { useStore } from "~/store";
import { useThreadSelectionStore } from "~/threadSelectionStore";
import { useWorkspaceStore } from "~/workspaceStore";
import { retargetWsNativeApi } from "~/wsNativeApi";

import {
  canStayOnPathAfterMachineSwitch,
  followMachineEndpointChange,
  rememberedMachineRoute,
  getMachineSwitchState,
  rememberMachineRoute,
  subscribeMachineSwitch,
} from "./machineSwitch";
import { takeMachineSetupLanding } from "./machineSetupLanding";
import { getDesktopMachinesBridge } from "./useDesktopMachines";

function newMachineLoaded(): boolean {
  return useStore.getState().threadsHydrated && Boolean(useWorkspaceStore.getState().homeDir);
}

export function useMachineSwitchFollower(): void {
  const router = useRouter();
  const queryClient = useQueryClient();
  // The machine this window shows, so its open chat can be remembered when the window leaves.
  const shownMachineId = useRef<string | null>(null);

  useEffect(() => {
    const bridge = getDesktopMachinesBridge();
    if (!bridge?.onEndpointChanged) return;
    void bridge.getState().then(
      (current) => {
        shownMachineId.current ??= current.activeId;
      },
      () => undefined,
    );
    return bridge.onEndpointChanged((event) => {
      followMachineEndpointChange(event, {
        retarget: (newBackend) => retargetWsNativeApi({ newBackend }),
        leaveOldMachine: () => {
          const here = router.state.location;
          const leaving = shownMachineId.current;
          shownMachineId.current = event.activeId;
          // A new chat ("/") has nothing to come back to; neither has a page that stays.
          const openChat = here.pathname !== "/" && !canStayOnPathAfterMachineSwitch(here.pathname);
          if (leaving && leaving !== event.activeId && openChat) {
            rememberMachineRoute(leaving, here.href);
          }
          useStore.getState().beginMachineSwitch();
          // The paths name folders on the old machine; new chats wait for the new ones.
          useWorkspaceStore.getState().setServerWorkspacePaths({
            homeDir: null,
            chatWorkspaceRoot: null,
            studioWorkspaceRoot: null,
          });
          useGroupStore.getState().reset();
          useThreadSelectionStore.getState().clearSelection();
          if (takeMachineSetupLanding(event.activeId)) {
            // "Switch and sign in": the machine's AI accounts are the next step.
            void router.navigate({ to: "/settings", search: { section: "accounts" } });
          } else if (!canStayOnPathAfterMachineSwitch(here.pathname)) {
            // Back to the chat this window had open there, as a fresh window restores its last
            // chat; a chat that is gone there recovers the same way. Otherwise a new chat.
            const back = rememberedMachineRoute(event.activeId);
            if (back) router.history.replace(back);
            else void router.navigate({ to: "/", replace: true });
          }
          // Every cached answer came from the old machine. Active queries refetch at once, on
          // the new socket; the rest load fresh when next used.
          void queryClient.resetQueries();
        },
        isLoaded: newMachineLoaded,
        subscribeLoaded: (listener) => {
          const stopStore = useStore.subscribe(listener);
          const stopWorkspace = useWorkspaceStore.subscribe(listener);
          return () => {
            stopStore();
            stopWorkspace();
          };
        },
      });
    });
  }, [queryClient, router]);

  useEffect(() => {
    // Dims the old machine's sidebar until the new one is in (machine-switcher.css). Set
    // directly, not through state, so the root route does not re-render for it.
    const root = document.documentElement;
    const apply = () => {
      if (getMachineSwitchState().switching) root.dataset.machineSwitching = "true";
      else delete root.dataset.machineSwitching;
    };
    apply();
    const stop = subscribeMachineSwitch(apply);
    return () => {
      stop();
      delete root.dataset.machineSwitching;
    };
  }, []);
}
