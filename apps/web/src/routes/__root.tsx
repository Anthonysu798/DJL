import { useGroupGuestSync } from "../multiAgents/groupGuestSync";
import { useComputerEventBridge } from "../hooks/useComputerEventBridge";
import { useStartupSnapshot } from "../startup/useStartupSnapshot";
import { useStartupRouteReady } from "../startup/useStartupRouteReady";
import { getStartupSession } from "../startup/session";
import {
  PROVIDER_DISPLAY_NAMES,
  ThreadId,
  type OrchestrationEvent,
  type OrchestrationShellSnapshot,
  type OrchestrationShellStreamEvent,
  type OrchestrationThread,
  type ServerConfig,
  type ServerProviderStatus,
} from "@djl/contracts";
import { isThreadDetailEventForThread } from "@djl/shared/orchestrationThreadEvents";
import { defaultTerminalTitleForCliKind } from "@djl/shared/terminalThreads";
import {
  Outlet,
  DefaultGlobalNotFound,
  createRootRouteWithContext,
  type ErrorComponentProps,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { Throttler } from "@tanstack/react-pacer";
import { useTranslation } from "react-i18next";

import { APP_DISPLAY_NAME } from "../branding";
import { useDesktopReady } from "../hooks/useDesktopReady";
import { DesktopWindowControls } from "../components/DesktopWindowControls";
import { SETTINGS_TARGETS } from "../settingsNavigation";
import ShortcutsDialog from "../components/ShortcutsDialog";
import WhatsNewDialog from "../components/WhatsNewDialog";
import { useWhatsNew } from "../whatsNew/useWhatsNew";
import { WhatsNewPopoutCard } from "../whatsNew/WhatsNewPopoutCard";
import { shouldRenderTerminalWorkspace } from "../components/ChatView.logic";
import { Button, dialogActionButtonClassName } from "../components/ui/button";
import { CheckIcon, ChevronDownIcon, CircleAlertIcon, CopyIcon } from "../lib/icons";
import { AnchoredToastProvider, ToastProvider, toastManager } from "../components/ui/toast";
import { useGitProgressToastPreview } from "../components/useGitProgressToastPreview";
import { resolveAndPersistPreferredEditor } from "../editorPreferences";
import { useFeatureFlags } from "../featureFlags";
import { useFocusedChatContext } from "../focusedChatContext";
import { isTerminalFocused } from "../lib/terminalFocus";
import {
  serverConfigQueryOptions,
  serverQueryKeys,
  serverSettingsQueryOptions,
} from "../lib/serverReactQuery";
import { ensureNativeApi, readNativeApi } from "../nativeApi";
import {
  finalizePromotedDraftThreads,
  markPromotedDraftThreads,
  useComposerDraftStore,
} from "../composerDraftStore";
import { useStore } from "../store";
import { selectThreadTerminalState, useTerminalStateStore } from "../terminalStateStore";
import { terminalActivityFromEvent } from "../terminalActivity";
import {
  onServerConfigUpdated,
  onServerProviderStatusesUpdated,
  onServerSettingsUpdated,
  onServerWelcome,
} from "../wsNativeApi";
import { addWsTransportStateListener } from "../wsTransportEvents";
import { useMachineSwitchGeneration } from "../machines/machineSwitch";
import { useMachineSwitchFollower } from "../machines/useMachineSwitchFollower";
import { providerQueryKeys } from "../lib/providerReactQuery";
import { invalidateProjectFileQueriesForCwds, projectQueryKeys } from "../lib/projectReactQuery";
import { collectActiveTerminalThreadIds } from "../lib/terminalStateCleanup";
import { useProjectRunStore } from "../projectRunStore";
import { dockTerminalThreadId } from "../lib/dockTerminalScope";
import { TaskCompletionNotifications } from "../notifications/taskCompletion";
import { ServerCommandApprovalSurface } from "../components/servers/ServerCommandApprovalSurface";
import { useWorkspaceStore, workspaceThreadId } from "../workspaceStore";
import {
  subscribeRetainedThreadDetailIdChanges,
  useRetainedThreadDetailIds,
  isThreadDetailInUse,
  useRetainVisibleThreadDetails,
} from "../threadDetailSubscriptionRetention";
import { getThreadFromState } from "../threadDerivation";
import { useAppDensity } from "../hooks/useAppDensity";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePreloadSettingsRoute } from "../hooks/usePreloadSettingsRoute";
import { useSyncDesktopTopBarTrafficLightGutterZoom } from "../hooks/useDesktopTopBarGutter";
import { useTheme } from "../hooks/useTheme";
import { useNativeFontSmoothing } from "../hooks/useNativeFontSmoothing";
import { invalidateGitQueries, invalidateGitQueriesForCwds } from "../lib/gitReactQuery";
import { hasLiveThreadsWithMissingProjects } from "../lib/desktopProjectRecovery";
import { useDiffRouteSearch } from "../hooks/useDiffRouteSearch";
import { useProviderAuthRefreshOnFocus } from "../hooks/useProviderAuthRefreshOnFocus";
import { useProviderStatusRefresh } from "../hooks/useProviderStatusRefresh";
import { resolveSplitViewThreadIds, selectSplitView, useSplitViewStore } from "../splitViewStore";
import { providerModelDiscoveryInvalidationFingerprint } from "../lib/providerDiscoveryInvalidation";
import { providerDiscoveryQueryKeys } from "../lib/providerDiscoveryReactQuery";
import { useAppSettings } from "../appSettings";
import { LocalModelSetupCoordinator } from "../localModelSetupCoordinator";
import { MachineJobNotifications } from "../components/MachineJobNotifications";
import {
  didProviderUpdateSucceed,
  getVisibleProviderUpdateStatuses,
  isProviderUpdateActive,
  providerUpdateNotificationKey,
  PROVIDER_UPDATE_INITIAL_REFRESH_DELAY_MS,
  PROVIDER_UPDATE_REFRESH_INTERVAL_MS,
} from "../providerUpdates";
import {
  getGitInvalidationThreadIdForEvent,
  getProjectFileInvalidationThreadIdForEvent,
  getStudioOutputInvalidationThreadIdForEvent,
  resolveGitInvalidationCwdForThreadId,
  shouldInvalidateGitQueriesForEvent,
  shouldInvalidateProviderQueriesForEvent,
} from "./-rootEventInvalidation";

const SHELL_SNAPSHOT_BOOTSTRAP_FALLBACK_DELAY_MS = 1_500;
const THREAD_DETAIL_CATCHUP_INTERVAL_MS = 1_500;
const SHELL_DETAIL_GRACE_MS = 50;
const PENDING_SHELL_EVENT_BUFFER_LIMIT = 1_024;
const PENDING_THREAD_EVENT_BUFFER_LIMIT = 512;
const IMMEDIATE_ASSISTANT_FLUSH_ID_LIMIT = 512;
const seenProviderUpdateNotificationKeys = new Set<string>();

type ProviderUpdateToastId = ReturnType<typeof toastManager.add>;
type ActiveProviderUpdateToast =
  | { readonly kind: "prompt"; readonly key: string; readonly toastId: ProviderUpdateToastId }
  | { readonly kind: "update"; readonly key: string; readonly toastId: ProviderUpdateToastId };

function shellThreadHasStarted(thread: OrchestrationShellSnapshot["threads"][number]): boolean {
  return thread.latestTurn !== null || thread.session !== null;
}

function detailThreadHasStarted(thread: OrchestrationThread): boolean {
  return shellThreadHasStarted(thread) || thread.messages.length > 0;
}

function reconcilePromotedDraftsFromShellThreads(
  threads: ReadonlyArray<OrchestrationShellSnapshot["threads"][number]>,
): void {
  markPromotedDraftThreads(new Set(threads.map((thread) => thread.id)));
  finalizePromotedDraftThreads(
    new Set(threads.filter((thread) => shellThreadHasStarted(thread)).map((thread) => thread.id)),
  );
}

function reconcilePromotedDraftFromThreadDetail(thread: OrchestrationThread): void {
  markPromotedDraftThreads(new Set([thread.id]));
  if (detailThreadHasStarted(thread)) {
    finalizePromotedDraftThreads(new Set([thread.id]));
  }
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  component: RootRouteView,
  errorComponent: RootRouteErrorView,
  notFoundComponent: RootRouteNotFoundView,
  head: () => ({
    meta: [{ name: "title", content: APP_DISPLAY_NAME }],
  }),
});

function RootRouteView() {
  const { t } = useTranslation("shell");
  useAppTypography();
  useAppDensity();
  usePreloadSettingsRoute();
  useStartupSnapshot();
  useStartupRouteReady();
  useNativeFontSmoothing();
  useSyncDesktopTopBarTrafficLightGutterZoom();
  useTheme();
  useMachineSwitchFollower();
  // A machine switch remounts every route once the new machine is in, like a fresh window.
  const machineGeneration = useMachineSwitchGeneration();

  // Single mount point for the Windows caption buttons. The cluster is pinned to the
  // window's top-right corner (frameless Windows shell) and renders nothing on macOS,
  // Linux, or the web build, so it is safe to mount unconditionally here — including on
  // the pre-backend "connecting" screen, so the window stays closable before the
  // renderer connects. Top bars reserve space for it via
  // useDesktopTopBarWindowControlsGutterClassName().
  //
  // MUST render LAST: Electron builds the OS drag region by walking elements with
  // `-webkit-app-region` in DOM order, unioning `drag` rects and subtracting `no-drag`
  // rects in sequence. The route headers are full-width `drag-region`s that extend under
  // this cluster, so the cluster's `no-drag` rect has to be subtracted AFTER those drag
  // rects are added — otherwise the OS reclaims the corner as title-bar caption and
  // swallows the click as a window drag (the buttons render but do nothing). Rendering
  // it last in document order guarantees that subtraction wins. (z above dialogs/toasts
  // so it also stays clickable while a modal is open.)
  const desktopWindowControls = <DesktopWindowControls className="fixed top-0 right-0 z-[250]" />;

  if (!readNativeApi()) {
    return (
      <>
        <div className="flex h-screen flex-col bg-background text-foreground">
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-muted-foreground">
              {t("startup.connecting", { app: APP_DISPLAY_NAME })}
            </p>
          </div>
        </div>
        {desktopWindowControls}
      </>
    );
  }

  return (
    <>
      <ToastProvider position="top-center">
        <AnchoredToastProvider>
          <GitProgressToastPreviewDev />
          <EventRouter />
          <ProviderStatusRefreshCoordinator />
          <GlobalShortcutsDialog />
          <GroupGuestSync />
          <GlobalWhatsNewSurface />
          <TaskCompletionNotifications />
          <ServerCommandApprovalSurface />
          <ProviderUpdateNotifications />
          <LocalModelSetupCoordinator />
          <MachineJobNotifications />
          <DesktopProjectBootstrap />
          <Fragment key={machineGeneration}>
            <Outlet />
          </Fragment>
        </AnchoredToastProvider>
      </ToastProvider>
      {desktopWindowControls}
    </>
  );
}

function GitProgressToastPreviewDev() {
  const featureFlags = useFeatureFlags();
  const enabled = import.meta.env.DEV && featureFlags["pin-git-progress-toast-preview"];
  useGitProgressToastPreview(enabled);
  return null;
}

function ProviderStatusRefreshCoordinator() {
  const { settings } = useAppSettings();
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const providerUpdateChecksEnabled =
    serverSettingsQuery.data !== undefined && settings.enableProviderUpdateChecks;

  useProviderAuthRefreshOnFocus();
  // Provider latest-version checks are slow/network-backed, so keep this cadence
  // coarse while still honoring the automatic update-check setting.
  useProviderStatusRefresh({
    enabled: providerUpdateChecksEnabled,
    // The local backend already probes versions once command startup completes.
    ...(!window.desktopBridge ? { initialDelayMs: PROVIDER_UPDATE_INITIAL_REFRESH_DELAY_MS } : {}),
    intervalMs: PROVIDER_UPDATE_REFRESH_INTERVAL_MS,
  });

  return null;
}

function ProviderUpdateNotifications() {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { settings } = useAppSettings();
  const serverConfigQuery = useQuery(serverConfigQueryOptions());
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const providerUpdateServerSettings = useMemo(
    () =>
      serverSettingsQuery.data
        ? {
            ...serverSettingsQuery.data,
            enableProviderUpdateChecks: settings.enableProviderUpdateChecks,
          }
        : null,
    [serverSettingsQuery.data, settings.enableProviderUpdateChecks],
  );
  const [isUpdatingAll, setIsUpdatingAll] = useState(false);
  const activeToastRef = useRef<ActiveProviderUpdateToast | null>(null);
  const isUpdatingAllRef = useRef(false);
  const progressToastDismissedRef = useRef(false);
  const outdatedProviders = useMemo(
    () =>
      getVisibleProviderUpdateStatuses({
        providers: serverConfigQuery.data?.providers ?? [],
        hiddenProviders: settings.hiddenProviders,
        serverSettings: providerUpdateServerSettings,
        oneClickOnly: true,
      }),
    [providerUpdateServerSettings, serverConfigQuery.data?.providers, settings.hiddenProviders],
  );
  const oneClickProviders = useMemo(
    () => outdatedProviders.filter((provider) => !isProviderUpdateActive(provider)),
    [outdatedProviders],
  );
  const notificationKey = useMemo(
    () => providerUpdateNotificationKey(outdatedProviders),
    [outdatedProviders],
  );

  const updateAll = useCallback(
    async (providers: ReadonlyArray<ServerProviderStatus>) => {
      const activeNotificationKey = providerUpdateNotificationKey(providers);
      if (isUpdatingAllRef.current || providers.length === 0 || !activeNotificationKey) {
        return;
      }

      isUpdatingAllRef.current = true;
      progressToastDismissedRef.current = false;
      setIsUpdatingAll(true);
      const trackedToast = activeToastRef.current;
      const toastId =
        trackedToast?.toastId ??
        toastManager.add({
          type: "loading",
          title: t("providerUpdates.updating"),
          description:
            providers.length === 1
              ? t("providerUpdates.updatingNamed", {
                  provider: PROVIDER_DISPLAY_NAMES[providers[0]!.provider],
                })
              : t("providerUpdates.updatingCount", { count: providers.length }),
          timeout: 0,
        });
      activeToastRef.current = { kind: "update", key: activeNotificationKey, toastId };
      const dismissProgressToast = () => {
        progressToastDismissedRef.current = true;
        if (activeToastRef.current?.toastId === toastId) {
          activeToastRef.current = null;
        }
        toastManager.close(toastId);
      };

      toastManager.update(toastId, {
        type: "loading",
        title: t("providerUpdates.updating"),
        description:
          providers.length === 1
            ? t("providerUpdates.updatingNamed", {
                provider: PROVIDER_DISPLAY_NAMES[providers[0]!.provider],
              })
            : t("providerUpdates.updatingCount", { count: providers.length }),
        actionProps: undefined,
        data: {
          onClose: dismissProgressToast,
          providerUpdate: providers.map((entry) => entry.provider),
        },
        timeout: 0,
      });

      const failures: Array<{ provider: ServerProviderStatus; reason: string }> = [];

      try {
        const api = ensureNativeApi();
        for (const provider of providers) {
          try {
            const result = await api.server.updateProvider({ provider: provider.provider });
            const refreshed = result.providers.find(
              (entry) => entry.provider === provider.provider,
            );
            if (!didProviderUpdateSucceed(refreshed)) {
              failures.push({
                provider,
                reason:
                  refreshed?.updateState?.message ?? t("providerUpdates.errors.commandIncomplete"),
              });
            } else if (refreshed?.versionAdvisory?.status === "behind_latest") {
              failures.push({
                provider,
                reason: t("providerUpdates.errors.stillOutdated"),
              });
            }
          } catch (error) {
            failures.push({
              provider,
              reason:
                error instanceof Error ? error.message : t("providerUpdates.errors.requestFailed"),
            });
          }
        }
      } catch (error) {
        for (const provider of providers) {
          failures.push({
            provider,
            reason:
              error instanceof Error
                ? error.message
                : t("providerUpdates.errors.requestStartFailed"),
          });
        }
      } finally {
        // Refresh is best-effort UI sync; it must not keep the progress toast alive.
        await queryClient
          .invalidateQueries({ queryKey: serverQueryKeys.config() })
          .catch(() => undefined);
        isUpdatingAllRef.current = false;
        setIsUpdatingAll(false);
      }

      if (progressToastDismissedRef.current || activeToastRef.current?.toastId !== toastId) {
        return;
      }

      if (failures.length > 0) {
        activeToastRef.current = null;
        // Surface the exact manual commands so a user whose one-click update
        // failed (EACCES on global npm, PATH/package-manager mismatch, etc.) can
        // copy and run them in a terminal instead of being stuck.
        const manualCommands = Array.from(
          new Set(
            failures
              .map(({ provider }) => provider.versionAdvisory?.updateCommand)
              .filter(
                (command): command is string =>
                  typeof command === "string" && command.trim().length > 0,
              ),
          ),
        );
        const failureLines = failures
          .map(({ provider, reason }) => `${PROVIDER_DISPLAY_NAMES[provider.provider]}: ${reason}`)
          .join("\n");
        toastManager.update(toastId, {
          type: "error",
          title:
            failures.length === providers.length
              ? t("providerUpdates.failedAll")
              : t("providerUpdates.failedSome"),
          description:
            manualCommands.length > 0
              ? `${failureLines}\n\n${t("providerUpdates.manualCommands", { count: manualCommands.length })}`
              : failureLines,
          data: {
            onClose: dismissProgressToast,
            providerUpdate: providers.map((entry) => entry.provider),
            ...(manualCommands.length > 0 ? { copyText: manualCommands.join("\n") } : {}),
          },
          timeout: 0,
        });
        return;
      }

      activeToastRef.current = null;
      toastManager.update(toastId, {
        type: "success",
        title:
          providers.length === 1
            ? t("providerUpdates.updatedNamed", {
                provider: PROVIDER_DISPLAY_NAMES[providers[0]!.provider],
              })
            : t("providerUpdates.updatedCount", { count: providers.length }),
        description: t("providerUpdates.refreshedDescription"),
        data: {
          onClose: dismissProgressToast,
          providerUpdate: providers.map((entry) => entry.provider),
        },
        timeout: 6000,
      });
    },
    [queryClient, t],
  );

  useEffect(() => {
    const activeToast = activeToastRef.current;
    if (activeToast?.kind === "prompt" && activeToast.key !== notificationKey) {
      toastManager.close(activeToast.toastId);
      activeToastRef.current = null;
    }

    if (
      outdatedProviders.length === 0 ||
      oneClickProviders.length === 0 ||
      !notificationKey ||
      isUpdatingAll ||
      activeToastRef.current ||
      seenProviderUpdateNotificationKeys.has(notificationKey)
    ) {
      return;
    }

    // Key the prompt by the complete provider/version set so a partial refresh
    // cannot stack a second "Update all" prompt on top of the first one.
    seenProviderUpdateNotificationKeys.add(notificationKey);

    const firstProvider = outdatedProviders[0]!;
    const additionalCount = outdatedProviders.length - 1;
    const providerName = PROVIDER_DISPLAY_NAMES[firstProvider.provider];
    const title =
      outdatedProviders.length === 1
        ? t("providerUpdates.availableNamed", { provider: providerName })
        : t("providerUpdates.availableCount", { count: outdatedProviders.length });
    // One update: show the version change itself, which reads the same in every language.
    const advisory = firstProvider.versionAdvisory;
    const description =
      outdatedProviders.length === 1
        ? advisory?.currentVersion && advisory.latestVersion
          ? `${advisory.currentVersion} → ${advisory.latestVersion}`
          : t("providerUpdates.availableNamedDescription", { provider: providerName })
        : t("providerUpdates.availableAdditional", {
            provider: providerName,
            count: additionalCount,
          });

    let toastId!: ProviderUpdateToastId;
    const closeTrackedPrompt = () => {
      if (activeToastRef.current?.toastId === toastId) {
        activeToastRef.current = null;
      }
      toastManager.close(toastId);
    };
    toastId = toastManager.add({
      type: "warning",
      title,
      description,
      timeout: 0,
      actionProps: {
        children: t("providerUpdates.review"),
        onClick: () => {
          if (activeToastRef.current?.toastId === toastId) {
            toastManager.close(toastId);
            activeToastRef.current = null;
          }
          void navigate({
            to: "/settings",
            search: { section: "accounts", target: SETTINGS_TARGETS.providerUpdates },
          });
        },
      },
      data: {
        providerUpdate: outdatedProviders.map((entry) => entry.provider),
        onClose: closeTrackedPrompt,
        secondaryActionProps: {
          children:
            oneClickProviders.length === 1
              ? t("sidebar.updateButton.action")
              : t("providerUpdates.updateAll"),
          onClick: () => {
            void updateAll(oneClickProviders);
          },
        },
      },
    });
    activeToastRef.current = { kind: "prompt", key: notificationKey, toastId };
  }, [
    isUpdatingAll,
    navigate,
    notificationKey,
    oneClickProviders,
    outdatedProviders,
    t,
    updateAll,
  ]);

  return null;
}

/** Keeps invited guests' connections open from app start, whatever screen is showing. */
function GroupGuestSync() {
  useGroupGuestSync();
  return null;
}

function GlobalShortcutsDialog() {
  const [open, setOpen] = useState(false);
  const { focusedThreadId, activeProject } = useFocusedChatContext();
  const serverConfigQuery = useQuery(serverConfigQueryOptions());
  const keybindings = serverConfigQuery.data?.keybindings ?? [];
  const platform = typeof navigator === "undefined" ? "" : navigator.platform;
  const activeThreadTerminalState = useTerminalStateStore((state) =>
    focusedThreadId
      ? selectThreadTerminalState(state.terminalStateByThreadId, focusedThreadId)
      : null,
  );
  const terminalOpen = activeThreadTerminalState?.terminalOpen ?? false;
  const terminalWorkspaceOpen = shouldRenderTerminalWorkspace({
    presentationMode: activeThreadTerminalState?.presentationMode ?? "drawer",
    terminalOpen,
  });

  useEffect(() => {
    const onMenuAction = window.desktopBridge?.onMenuAction;
    if (typeof onMenuAction !== "function") {
      return;
    }

    const unsubscribe = onMenuAction(
      (action) => {
        if (action === "show-shortcuts") {
          setOpen(true);
        }
      },
      ["show-shortcuts"],
    );

    return () => {
      unsubscribe?.();
    };
  }, []);

  return (
    <ShortcutsDialog
      open={open}
      onOpenChange={setOpen}
      keybindings={keybindings}
      projectScripts={activeProject?.kind === "project" ? activeProject.scripts : []}
      platform={platform}
      context={{
        terminalFocus: isTerminalFocused(),
        terminalOpen,
        terminalWorkspaceOpen,
      }}
    />
  );
}

function GlobalWhatsNewSurface() {
  // Single mount point per app session. The hook owns the "popout visible" and
  // "dialog open" booleans and the seen-marker persistence; this component is
  // just the plumbing that renders them together so they share one entry.
  const {
    currentEntry,
    allEntries,
    currentVersion,
    isPopoutVisible,
    isDialogOpen,
    openDialog,
    dismissPopout,
    onDialogOpenChange,
  } = useWhatsNew();

  if (!currentEntry) {
    // Silent-bootstrap or noop — nothing to render on either surface.
    return null;
  }

  return (
    <>
      {isPopoutVisible && (
        <WhatsNewPopoutCard
          entry={currentEntry}
          currentVersion={currentVersion}
          onOpen={openDialog}
          onDismiss={dismissPopout}
        />
      )}
      <WhatsNewDialog
        open={isDialogOpen}
        onOpenChange={onDialogOpenChange}
        currentEntry={currentEntry}
        allEntries={allEntries}
        currentVersion={currentVersion}
      />
    </>
  );
}

function RootRouteNotFoundView() {
  useDesktopReady();
  useEffect(() => {
    getStartupSession()?.finishPreview();
  }, []);
  return <DefaultGlobalNotFound />;
}

function RootRouteErrorView({ error, reset }: ErrorComponentProps) {
  useDesktopReady();
  useEffect(() => {
    const startup = getStartupSession();
    if (startup?.previewActive && !startup.navigationTarget) startup.setStatus("runtime-error");
    else startup?.finishPreview();
  }, []);
  const { t } = useTranslation("shell");
  const details = errorDetails(error, t("error.noDetails"));

  const [copied, setCopied] = useState(false);
  // The error's own first line, shown up front so the cause is readable without opening details.
  const message = (error instanceof Error ? error.message : details).split("\n")[0]?.trim() ?? "";

  return (
    <main className="flex min-h-[100dvh] items-center bg-background px-6 py-12 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-[34rem]">
        {/* A solid red disc with a white mark: the alert-circle outline filled in the error tone. */}
        <CircleAlertIcon
          aria-hidden
          className="size-11 fill-destructive text-white [&>path:first-child]:stroke-destructive"
          strokeWidth={2}
        />
        <h1 className="mt-8 text-[26px] font-semibold tracking-tight text-balance">
          {t("error.title")}
        </h1>
        <p className="mt-2 max-w-[48ch] text-[15px] leading-relaxed text-muted-foreground">
          {t("error.summary")}
        </p>

        {message ? (
          <p className="mt-6 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 font-mono text-[12px] leading-relaxed break-words text-foreground/85">
            {message}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button className={dialogActionButtonClassName} onClick={() => reset()}>
            {t("error.tryAgain")}
          </Button>
          <Button
            variant="ghost"
            className={dialogActionButtonClassName}
            onClick={() => window.location.reload()}
          >
            {t("error.reload")}
          </Button>
        </div>

        <details className="group mt-8 border-t border-border pt-4">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <ChevronDownIcon className="size-3.5 -rotate-90 transition-transform duration-200 group-open:rotate-0 motion-reduce:transition-none" />
            <span className="group-open:hidden">{t("error.showDetails")}</span>
            <span className="hidden group-open:inline">{t("error.hideDetails")}</span>
          </summary>
          <div className="relative mt-3">
            <pre className="max-h-64 overflow-auto rounded-lg border border-border bg-muted/40 py-3 pr-20 pl-3.5 font-mono text-[11.5px] leading-relaxed text-foreground/80">
              {details}
            </pre>
            <Button
              size="xs"
              variant="outline"
              className="absolute top-2 right-2"
              onClick={() => {
                void navigator.clipboard?.writeText(details).then(() => setCopied(true));
              }}
            >
              {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
              {t("actions.copy", { ns: "common" })}
            </Button>
          </div>
        </details>
      </div>
    </main>
  );
}

function errorDetails(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error, null, 2);
  } catch {
    return fallback;
  }
}

function coalesceOrchestrationUiEvents(
  events: ReadonlyArray<OrchestrationEvent>,
): OrchestrationEvent[] {
  if (events.length < 2) {
    return [...events];
  }

  const coalesced: OrchestrationEvent[] = [];
  for (const event of events) {
    const previous = coalesced.at(-1);
    if (
      previous?.type === "thread.message-sent" &&
      event.type === "thread.message-sent" &&
      previous.payload.threadId === event.payload.threadId &&
      previous.payload.messageId === event.payload.messageId
    ) {
      coalesced[coalesced.length - 1] = {
        ...event,
        payload: {
          ...event.payload,
          attachments: event.payload.attachments ?? previous.payload.attachments,
          createdAt: previous.payload.createdAt,
          text:
            !event.payload.streaming && event.payload.text.length > 0
              ? event.payload.text
              : previous.payload.text + event.payload.text,
        },
      };
      continue;
    }

    coalesced.push(event);
  }

  return coalesced;
}

function appendBounded<T>(items: T[], item: T, limit: number): void {
  const normalizedLimit = Math.max(1, Math.floor(limit));
  if (items.length >= normalizedLimit) {
    items.splice(0, items.length - normalizedLimit + 1);
  }
  items.push(item);
}

function addBoundedSetValue<T>(set: Set<T>, value: T, limit: number): void {
  const normalizedLimit = Math.max(1, Math.floor(limit));
  if (set.has(value)) {
    set.delete(value);
  }
  while (set.size >= normalizedLimit) {
    const oldestValue = set.values().next().value as T | undefined;
    if (oldestValue === undefined) {
      break;
    }
    set.delete(oldestValue);
  }
  set.add(value);
}

function shouldFlushDomainEventImmediately(
  event: OrchestrationEvent,
  immediatelyFlushedAssistantMessageIds: Set<string>,
): boolean {
  if (event.type !== "thread.message-sent" || event.payload.role !== "assistant") {
    return false;
  }

  if (!event.payload.streaming) {
    immediatelyFlushedAssistantMessageIds.delete(event.payload.messageId);
    return false;
  }

  if (immediatelyFlushedAssistantMessageIds.has(event.payload.messageId)) {
    return false;
  }

  addBoundedSetValue(
    immediatelyFlushedAssistantMessageIds,
    event.payload.messageId,
    IMMEDIATE_ASSISTANT_FLUSH_ID_LIMIT,
  );
  return true;
}

function shouldPollThreadDetailCatchup(threadId: ThreadId): boolean {
  const thread = getThreadFromState(useStore.getState(), threadId);
  return (
    thread?.session?.orchestrationStatus === "running" || thread?.latestTurn?.state === "running"
  );
}

function EventRouter() {
  useComputerEventBridge();
  const { t } = useTranslation("shell");
  const syncServerShellSnapshot = useStore((store) => store.syncServerShellSnapshot);
  const syncServerThreadDetailHotPath = useStore((store) => store.syncServerThreadDetailHotPath);
  const applyShellEvent = useStore((store) => store.applyShellEvent);
  const applyOrchestrationEventsHotPath = useStore(
    (store) => store.applyOrchestrationEventsHotPath,
  );
  const setProjectExpanded = useStore((store) => store.setProjectExpanded);
  const removeOrphanedTerminalStates = useTerminalStateStore(
    (store) => store.removeOrphanedTerminalStates,
  );
  const setServerWorkspacePaths = useWorkspaceStore((store) => store.setServerWorkspacePaths);
  const workspacePages = useWorkspaceStore((store) => store.workspacePages);
  const serverThreads = useStore((store) => store.threads);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const routeThreadId = useParams({
    strict: false,
    select: (params) => (params.threadId ? ThreadId.makeUnsafe(params.threadId) : null),
  });
  const routeSearch = useDiffRouteSearch();
  const activeSplitView = useSplitViewStore(selectSplitView(routeSearch.splitViewId ?? null));
  const visibleThreadIds = useMemo(() => {
    if (activeSplitView) {
      return resolveSplitViewThreadIds(activeSplitView);
    }
    return routeThreadId ? [routeThreadId] : [];
  }, [activeSplitView, routeThreadId]);
  useRetainVisibleThreadDetails(visibleThreadIds);
  const retainedThreadIds = useRetainedThreadDetailIds();
  const serverThreadIds = useMemo(
    () => new Set(serverThreads.map((thread) => thread.id)),
    [serverThreads],
  );
  const subscribedThreadIds = useMemo(() => {
    const nextThreadIds = new Set<ThreadId>();
    for (const threadId of visibleThreadIds) {
      // Visible draft routes need a detail subscription before their shell row exists.
      // Otherwise fast provider responses can complete before the promoted thread is
      // known to the shell list, leaving the chat detail stuck on its optimistic state.
      nextThreadIds.add(threadId);
    }
    for (const threadId of retainedThreadIds) {
      // An open group page shows its chat outside the thread route. It must stay live even when
      // the thread list missed the update that announced the chat.
      if (serverThreadIds.has(threadId) || isThreadDetailInUse(threadId)) {
        nextThreadIds.add(threadId);
      }
    }
    return [...nextThreadIds];
  }, [retainedThreadIds, serverThreadIds, visibleThreadIds]);
  const workspacePagesRef = useRef(workspacePages);
  const pathnameRef = useRef(pathname);
  const handledBootstrapThreadIdRef = useRef<string | null>(null);
  const routeVisibleThreadIdsRef = useRef(visibleThreadIds);
  const visibleThreadIdsRef = useRef(subscribedThreadIds);
  const reconcileThreadSubscriptionsRef = useRef<
    ((threadIds: readonly ThreadId[]) => Promise<void>) | null
  >(null);

  workspacePagesRef.current = workspacePages;
  pathnameRef.current = pathname;
  routeVisibleThreadIdsRef.current = visibleThreadIds;
  visibleThreadIdsRef.current = subscribedThreadIds;

  useEffect(() => {
    const api = readNativeApi();
    if (!api) return;
    let disposed = false;
    let needsProviderInvalidation = false;
    let needsBroadGitInvalidation = false;
    let pendingGitInvalidationThreadIds = new Set<ThreadId>();
    let pendingProjectFileInvalidationThreadIds = new Set<ThreadId>();
    let pendingStudioOutputInvalidationThreadIds = new Set<ThreadId>();
    let pendingDomainEvents: OrchestrationEvent[] = [];
    const immediatelyFlushedAssistantMessageIds = new Set<string>();
    let providerDiscoveryInvalidationFingerprint: string | null = null;
    let shellSnapshotSequence = -1;
    let pendingShellEvents: OrchestrationShellStreamEvent[] = [];
    const subscribedThreadIds = new Set<ThreadId>();
    const threadSnapshotSequenceById = new Map<ThreadId, number>();
    const pendingThreadEventsById = new Map<ThreadId, OrchestrationEvent[]>();
    const threadSnapshotRequestInFlight = new Set<ThreadId>();
    const threadReplayRequestInFlight = new Map<ThreadId, symbol>();
    const liveSinceCatchup = new Set<ThreadId>();
    const pendingReplayTargets = new Map<ThreadId, number>();
    let shellReplayTimer: number | undefined;
    let reconcileThreadSubscriptionsChain = Promise.resolve();

    const beginThreadSubscription = (threadId: ThreadId) => {
      threadSnapshotSequenceById.delete(threadId);
      pendingThreadEventsById.set(threadId, []);
      threadSnapshotRequestInFlight.delete(threadId);
    };

    // Draft routes can subscribe before the server thread exists. Once the shell
    // row appears, explicitly request the first thread snapshot so buffered detail
    // events can flush instead of waiting forever.
    const requestThreadSnapshot = async (threadId: ThreadId) => {
      if (threadSnapshotSequenceById.has(threadId) || threadSnapshotRequestInFlight.has(threadId)) {
        return;
      }
      threadSnapshotRequestInFlight.add(threadId);
      try {
        await api.orchestration.subscribeThread({ threadId });
      } catch {
        // Keep the pending buffer intact and retry on the next shell/detail update.
      } finally {
        threadSnapshotRequestInFlight.delete(threadId);
      }
    };

    const flushThreadBuffer = (threadId: ThreadId, snapshotSequence: number) => {
      const pendingEvents = pendingThreadEventsById.get(threadId) ?? [];
      pendingThreadEventsById.delete(threadId);
      let latestThreadSequence = threadSnapshotSequenceById.get(threadId) ?? snapshotSequence;
      for (const event of pendingEvents.toSorted((left, right) => left.sequence - right.sequence)) {
        if (event.sequence > latestThreadSequence) {
          latestThreadSequence = event.sequence;
          threadSnapshotSequenceById.set(threadId, latestThreadSequence);
          queueDomainEvent(event);
        }
      }
    };

    const flushShellBuffer = (snapshotSequence: number) => {
      const nextPending = pendingShellEvents
        .filter((event) => event.sequence > snapshotSequence)
        .toSorted((left, right) => left.sequence - right.sequence);
      pendingShellEvents = [];
      for (const event of nextPending) {
        shellSnapshotSequence = Math.max(shellSnapshotSequence, event.sequence);
        applyShellEvent(event);
      }
    };

    let catchupTimer: number | undefined;
    const updateCatchupTimer = () => {
      const needsCatchup =
        !disposed && [...subscribedThreadIds].some(shouldPollThreadDetailCatchup);
      if (needsCatchup && catchupTimer === undefined) {
        catchupTimer = window.setInterval(() => {
          for (const threadId of subscribedThreadIds) {
            if (!shouldPollThreadDetailCatchup(threadId)) continue;
            if (!threadSnapshotSequenceById.has(threadId)) void requestThreadSnapshot(threadId);
            else if (!liveSinceCatchup.has(threadId))
              void replayThreadEvents(threadId).catch(() => undefined);
          }
          liveSinceCatchup.clear();
        }, THREAD_DETAIL_CATCHUP_INTERVAL_MS);
      } else if (!needsCatchup && catchupTimer !== undefined) {
        window.clearInterval(catchupTimer);
        catchupTimer = undefined;
      }
    };

    const reconcileThreadSubscriptions = async (threadIds: readonly ThreadId[]) => {
      const nextThreadIds = new Set(threadIds);
      const removals = [...subscribedThreadIds].filter((threadId) => !nextThreadIds.has(threadId));
      const additions = [...nextThreadIds].filter((threadId) => !subscribedThreadIds.has(threadId));

      // Start new detail snapshots first so route changes can paint from the hot thread cache.
      for (const threadId of additions) {
        beginThreadSubscription(threadId);
        subscribedThreadIds.add(threadId);
      }
      await Promise.all(
        additions.map((threadId) =>
          api.orchestration.subscribeThread({ threadId }).catch(() => undefined),
        ),
      );

      for (const threadId of removals) {
        threadSnapshotSequenceById.delete(threadId);
        pendingThreadEventsById.delete(threadId);
        threadSnapshotRequestInFlight.delete(threadId);
        threadReplayRequestInFlight.delete(threadId);
        liveSinceCatchup.delete(threadId);
        pendingReplayTargets.delete(threadId);
        subscribedThreadIds.delete(threadId);
      }
      updateCatchupTimer();
      await Promise.all(
        removals.map((threadId) =>
          api.orchestration.unsubscribeThread({ threadId }).catch(() => undefined),
        ),
      );
    };

    const enqueueThreadSubscriptionReconcile = (threadIds: readonly ThreadId[]) => {
      const nextThreadIds = [...threadIds];
      reconcileThreadSubscriptionsChain = reconcileThreadSubscriptionsChain
        .catch(() => undefined)
        .then(() => reconcileThreadSubscriptions(nextThreadIds));
      return reconcileThreadSubscriptionsChain;
    };

    const unsubscribeRetainedThreadIdChanges = subscribeRetainedThreadDetailIdChanges(
      (nextRetainedThreadIds) => {
        const nextThreadIds = new Set(routeVisibleThreadIdsRef.current);
        for (const threadId of nextRetainedThreadIds) {
          nextThreadIds.add(threadId);
        }
        void enqueueThreadSubscriptionReconcile([...nextThreadIds]);
      },
    );

    const shouldApplyBootstrapShellSnapshot = (snapshot: OrchestrationShellSnapshot) => {
      if (disposed) {
        return false;
      }
      const currentState = useStore.getState();
      if (!currentState.threadsHydrated) {
        return true;
      }
      // Desktop can briefly hydrate from an empty startup stream before the
      // projection reader is fully ready. Let the later non-empty shell query win.
      return (
        (currentState.projects.length === 0 && snapshot.projects.length > 0) ||
        (currentState.threads.length === 0 && snapshot.threads.length > 0)
      );
    };

    const loadShellSnapshotOnce = async (force = false) => {
      const snapshot = await api.orchestration.getShellSnapshot();
      if (!force && !shouldApplyBootstrapShellSnapshot(snapshot)) {
        return;
      }
      shellSnapshotSequence = snapshot.snapshotSequence;
      syncServerShellSnapshot(snapshot);
      reconcilePromotedDraftsFromShellThreads(snapshot.threads);
      removeOrphanedTerminalsForCurrentState();
      flushShellBuffer(snapshot.snapshotSequence);
    };

    const ensureScopedSubscriptions = async () => {
      shellSnapshotSequence = -1;
      pendingShellEvents = [];
      subscribedThreadIds.clear();
      threadSnapshotSequenceById.clear();
      pendingThreadEventsById.clear();
      threadReplayRequestInFlight.clear();
      liveSinceCatchup.clear();
      pendingReplayTargets.clear();
      await api.orchestration
        .subscribeShell()
        .catch(() => loadShellSnapshotOnce().catch(() => undefined));
      await enqueueThreadSubscriptionReconcile(visibleThreadIdsRef.current);
    };

    const removeOrphanedTerminalsForCurrentState = () => {
      const draftThreadIds = Object.keys(
        useComposerDraftStore.getState().draftThreadsByThreadId,
      ) as ThreadId[];
      const activeThreadIds = collectActiveTerminalThreadIds({
        snapshotThreads: useStore.getState().threads.map((thread) => ({
          id: thread.id,
          deletedAt: null,
          archivedAt: thread.archivedAt ?? null,
        })),
        draftThreadIds,
        retainedThreadIds: workspacePagesRef.current.map((workspace) =>
          workspaceThreadId(workspace.id),
        ),
      });
      // Right-dock terminals live under a synthetic scope derived from each active
      // thread; retain those scopes so docked terminals are not pruned mid-session.
      // Snapshot first: we mutate the set while iterating its prior membership.
      for (const activeThreadId of Array.from(activeThreadIds)) {
        activeThreadIds.add(dockTerminalThreadId(activeThreadId));
      }
      removeOrphanedTerminalStates(activeThreadIds);
    };

    const flushPendingDomainEvents = () => {
      if (pendingDomainEvents.length > 0) {
        applyOrchestrationEventsHotPath(coalesceOrchestrationUiEvents(pendingDomainEvents));
        pendingDomainEvents = [];
      }
      if (needsProviderInvalidation) {
        needsProviderInvalidation = false;
        pendingProjectFileInvalidationThreadIds = new Set();
        void queryClient.invalidateQueries({ queryKey: providerQueryKeys.all });
        // Invalidate workspace entry queries so the @-mention file picker
        // reflects files created, deleted, or restored during this turn.
        void queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
      } else if (pendingProjectFileInvalidationThreadIds.size > 0) {
        // Mid-turn file-change activities: refresh the editor file tree and
        // open file preview for just the affected workspaces.
        const currentState = useStore.getState();
        const fileChangeCwds = new Set<string>();
        for (const threadId of pendingProjectFileInvalidationThreadIds) {
          const cwd = resolveGitInvalidationCwdForThreadId(currentState, threadId);
          if (cwd) {
            fileChangeCwds.add(cwd);
          }
        }
        pendingProjectFileInvalidationThreadIds = new Set();
        if (fileChangeCwds.size > 0) {
          void invalidateProjectFileQueriesForCwds(queryClient, fileChangeCwds);
        } else {
          void queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
        }
      }
      if (pendingStudioOutputInvalidationThreadIds.size > 0) {
        // File-change activities cover non-Git Studio chats; finalized checkpoints cover Git.
        for (const threadId of pendingStudioOutputInvalidationThreadIds) {
          void queryClient.invalidateQueries({
            queryKey: serverQueryKeys.studioThreadOutputs(threadId),
          });
        }
        pendingStudioOutputInvalidationThreadIds = new Set();
      }
      if (needsBroadGitInvalidation) {
        needsBroadGitInvalidation = false;
        pendingGitInvalidationThreadIds = new Set();
        void invalidateGitQueries(queryClient);
      } else if (pendingGitInvalidationThreadIds.size > 0) {
        const currentState = useStore.getState();
        const scopedCwds = new Set<string>();
        let hasUnresolvedThread = false;
        for (const threadId of pendingGitInvalidationThreadIds) {
          const cwd = resolveGitInvalidationCwdForThreadId(currentState, threadId);
          if (cwd) {
            scopedCwds.add(cwd);
          } else {
            hasUnresolvedThread = true;
          }
        }
        pendingGitInvalidationThreadIds = new Set();
        if (hasUnresolvedThread || scopedCwds.size === 0) {
          void invalidateGitQueries(queryClient);
        } else {
          void invalidateGitQueriesForCwds(queryClient, scopedCwds);
        }
      }
    };

    const queueDomainEvent = (event: OrchestrationEvent) => {
      pendingDomainEvents.push(event);
      if (shouldInvalidateProviderQueriesForEvent(event)) {
        needsProviderInvalidation = true;
      }
      const projectFileThreadId = getProjectFileInvalidationThreadIdForEvent(event);
      if (projectFileThreadId) {
        pendingProjectFileInvalidationThreadIds.add(projectFileThreadId);
      }
      const studioOutputThreadId = getStudioOutputInvalidationThreadIdForEvent(event);
      if (studioOutputThreadId) {
        pendingStudioOutputInvalidationThreadIds.add(studioOutputThreadId);
      }
      if (shouldInvalidateGitQueriesForEvent(event)) {
        const threadId = getGitInvalidationThreadIdForEvent(event);
        if (threadId) {
          pendingGitInvalidationThreadIds.add(threadId);
        } else {
          needsBroadGitInvalidation = true;
        }
      }
      if (shouldFlushDomainEventImmediately(event, immediatelyFlushedAssistantMessageIds)) {
        domainEventFlushThrottler.cancel();
        flushPendingDomainEvents();
        return;
      }
      domainEventFlushThrottler.maybeExecute();
    };

    const replayThreadEvents = async (
      threadId: ThreadId,
      targetSequence?: number,
    ): Promise<void> => {
      if (disposed || threadReplayRequestInFlight.has(threadId)) {
        return;
      }
      const fromSequence = threadSnapshotSequenceById.get(threadId);
      if (
        fromSequence === undefined ||
        (targetSequence !== undefined && fromSequence >= targetSequence)
      ) {
        return;
      }
      const request = Symbol();
      threadReplayRequestInFlight.set(threadId, request);
      try {
        const replayedEvents = await api.orchestration.replayEvents(fromSequence, threadId);
        if (disposed || threadReplayRequestInFlight.get(threadId) !== request) return;
        for (const event of replayedEvents
          .filter((candidate) => isThreadDetailEventForThread(candidate, threadId))
          .filter(
            (candidate) => targetSequence === undefined || candidate.sequence <= targetSequence,
          )
          .toSorted((left, right) => left.sequence - right.sequence)) {
          const latestThreadSequence = threadSnapshotSequenceById.get(threadId) ?? fromSequence;
          if (event.sequence <= latestThreadSequence) {
            continue;
          }
          threadSnapshotSequenceById.set(threadId, event.sequence);
          queueDomainEvent(event);
        }
      } finally {
        if (threadReplayRequestInFlight.get(threadId) === request) {
          threadReplayRequestInFlight.delete(threadId);
          if (pendingReplayTargets.has(threadId)) scheduleShellReplay();
        }
      }
    };

    // A shell update and its detail event travel on separate streams. Give the
    // normal delivery a chance to advance its cursor before reading SQLite.
    const scheduleShellReplay = () => {
      if (disposed || shellReplayTimer !== undefined) return;
      shellReplayTimer = window.setTimeout(() => {
        shellReplayTimer = undefined;
        for (const [id, target] of pendingReplayTargets) {
          if (threadReplayRequestInFlight.has(id)) continue;
          pendingReplayTargets.delete(id);
          if (subscribedThreadIds.has(id))
            void replayThreadEvents(id, target).catch(() => undefined);
        }
      }, SHELL_DETAIL_GRACE_MS);
    };

    const domainEventFlushThrottler = new Throttler(
      () => {
        flushPendingDomainEvents();
      },
      {
        wait: 100,
        leading: false,
        trailing: true,
      },
    );

    reconcileThreadSubscriptionsRef.current = (threadIds) =>
      enqueueThreadSubscriptionReconcile(threadIds);

    const unsubShellEvent = api.orchestration.onShellEvent((item) => {
      if (item.kind === "snapshot") {
        shellSnapshotSequence = item.snapshot.snapshotSequence;
        syncServerShellSnapshot(item.snapshot);
        reconcilePromotedDraftsFromShellThreads(item.snapshot.threads);
        removeOrphanedTerminalsForCurrentState();
        flushShellBuffer(item.snapshot.snapshotSequence);
        return;
      }

      if (shellSnapshotSequence < 0) {
        appendBounded(pendingShellEvents, item, PENDING_SHELL_EVENT_BUFFER_LIMIT);
        return;
      }
      if (item.sequence <= shellSnapshotSequence) {
        return;
      }
      shellSnapshotSequence = item.sequence;
      applyShellEvent(item);
      if (item.kind === "thread-upserted") {
        reconcilePromotedDraftsFromShellThreads([item.thread]);
      }
      if (
        item.kind === "thread-upserted" &&
        subscribedThreadIds.has(item.thread.id) &&
        !threadSnapshotSequenceById.has(item.thread.id)
      ) {
        void requestThreadSnapshot(item.thread.id);
      }
      if (item.kind === "thread-upserted" && subscribedThreadIds.has(item.thread.id)) {
        const cursor = threadSnapshotSequenceById.get(item.thread.id);
        if (cursor !== undefined && cursor < item.sequence) {
          pendingReplayTargets.set(
            item.thread.id,
            Math.max(item.sequence, pendingReplayTargets.get(item.thread.id) ?? 0),
          );
          scheduleShellReplay();
        }
      }
    });
    const unsubThreadEvent = api.orchestration.onThreadEvent((item) => {
      if (item.kind === "snapshot") {
        const threadId = item.snapshot.thread.id;
        threadSnapshotSequenceById.set(threadId, item.snapshot.snapshotSequence);
        threadSnapshotRequestInFlight.delete(threadId);
        syncServerThreadDetailHotPath(item.snapshot.thread);
        reconcilePromotedDraftFromThreadDetail(item.snapshot.thread);
        flushThreadBuffer(threadId, item.snapshot.snapshotSequence);
        return;
      }

      const threadId = ThreadId.makeUnsafe(String(item.event.aggregateId));
      const latestThreadSequence = threadSnapshotSequenceById.get(threadId);
      if (latestThreadSequence === undefined) {
        const pendingThreadEvents = pendingThreadEventsById.get(threadId) ?? [];
        appendBounded(pendingThreadEvents, item.event, PENDING_THREAD_EVENT_BUFFER_LIMIT);
        pendingThreadEventsById.set(threadId, pendingThreadEvents);
        if (subscribedThreadIds.has(threadId)) {
          void requestThreadSnapshot(threadId);
        }
        return;
      }
      if (item.event.sequence <= latestThreadSequence) {
        return;
      }
      liveSinceCatchup.add(threadId);
      threadSnapshotSequenceById.set(threadId, item.event.sequence);
      queueDomainEvent(item.event);
    });
    const unsubTerminalEvent = api.terminal.onEvent((event) => {
      const terminalThreadId = ThreadId.makeUnsafe(event.threadId);
      if (event.type === "activity") {
        const terminalStore = useTerminalStateStore.getState();
        const currentCliKind =
          selectThreadTerminalState(terminalStore.terminalStateByThreadId, terminalThreadId)
            .terminalCliKindsById[event.terminalId] ?? null;
        if (event.cliKind || currentCliKind !== null) {
          terminalStore.setTerminalMetadata(terminalThreadId, event.terminalId, {
            cliKind: event.cliKind,
            label: event.cliKind
              ? defaultTerminalTitleForCliKind(event.cliKind)
              : t("terminal.title"),
          });
        }
      }
      const activity = terminalActivityFromEvent(event);
      if (activity === null) {
        return;
      }
      useTerminalStateStore.getState().setTerminalActivity(terminalThreadId, event.terminalId, {
        hasRunningSubprocess: activity.hasRunningSubprocess,
        agentState: activity.agentState,
      });
    });
    // Dev servers are first-class server processes; mirror their lifecycle into the
    // client store so the sidebar indicator survives reconnects and stays consistent
    // across tabs without owning any thread/terminal state.
    const invalidateLocalServers = () => {
      void queryClient.invalidateQueries({ queryKey: serverQueryKeys.localServers() });
    };
    const unsubDevServerEvent = api.projects.onDevServerEvent((event) => {
      const store = useProjectRunStore.getState();
      if (event.type === "snapshot") {
        store.replaceAll(event.servers);
      } else if (event.type === "upserted") {
        store.upsertRun(event.server);
      } else {
        store.removeRun(event.projectId);
      }
      invalidateLocalServers();
    });
    // The channel's initial snapshot may have arrived before this listener was
    // registered, so seed from the authoritative registry on mount.
    void api.projects
      .listDevServers()
      .then(({ servers }) => {
        if (disposed) {
          return;
        }
        useProjectRunStore.getState().replaceAll(servers);
        invalidateLocalServers();
      })
      .catch(() => undefined);
    const unsubWelcome = onServerWelcome((payload) => {
      void (async () => {
        setServerWorkspacePaths({
          homeDir: payload.homeDir,
          chatWorkspaceRoot: payload.chatWorkspaceRoot,
          studioWorkspaceRoot: payload.studioWorkspaceRoot,
        });
        await ensureScopedSubscriptions();
        if (disposed) {
          return;
        }
        await loadShellSnapshotOnce();

        if (!payload.bootstrapProjectId || !payload.bootstrapThreadId) {
          return;
        }
        setProjectExpanded(payload.bootstrapProjectId, true);

        if (pathnameRef.current !== "/") {
          return;
        }
        if (handledBootstrapThreadIdRef.current === payload.bootstrapThreadId) {
          return;
        }
        await navigate({
          to: "/$threadId",
          params: { threadId: payload.bootstrapThreadId },
          replace: true,
        });
        handledBootstrapThreadIdRef.current = payload.bootstrapThreadId;
      })().catch(() => undefined);
    });
    const unsubTransportState = addWsTransportStateListener(
      (state) => {
        if (state !== "open") return;
        void (async () => {
          // Queries can exhaust their bounded retries while the packaged backend
          // is still starting. Revalidate them as soon as the socket is usable
          // instead of relying on a later tab/window focus change.
          void queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all });
          await ensureScopedSubscriptions();
          if (disposed) return;
          await loadShellSnapshotOnce(true);
        })().catch(() => undefined);
      },
      { replayCurrent: true },
    );
    // onServerConfigUpdated replays the latest cached value synchronously
    // during subscribe. Skip the toast for that replay so effect re-runs
    // don't produce duplicate toasts.
    let subscribed = false;
    const unsubServerConfigUpdated = onServerConfigUpdated((payload) => {
      void queryClient.invalidateQueries({ queryKey: serverQueryKeys.config() });
      if (!subscribed) return;
      const issue = payload.issues.find((entry) => entry.kind.startsWith("keybindings."));
      if (!issue) {
        return;
      }

      toastManager.add({
        type: "warning",
        title: t("keybindings.invalid"),
        description: issue.message,
        actionProps: {
          children: t("keybindings.openFile"),
          onClick: () => {
            void queryClient
              .ensureQueryData(serverConfigQueryOptions())
              .then((config) => {
                const editor = resolveAndPersistPreferredEditor(config.availableEditors);
                if (!editor) {
                  throw new Error("No available editors found.");
                }
                return api.shell.openInEditor(config.keybindingsConfigPath, editor);
              })
              .catch((error) => {
                toastManager.add({
                  type: "error",
                  title: t("keybindings.openFailed"),
                  description:
                    error instanceof Error ? error.message : t("keybindings.openFailedFallback"),
                });
              });
          },
        },
      });
    });
    const unsubProviderStatusesUpdated = onServerProviderStatusesUpdated((payload) => {
      const nextProviderDiscoveryFingerprint = providerModelDiscoveryInvalidationFingerprint(
        payload.providers,
      );
      const currentConfig = queryClient.getQueryData<ServerConfig>(serverQueryKeys.config());
      const previousProviderDiscoveryFingerprint =
        providerDiscoveryInvalidationFingerprint ??
        (currentConfig
          ? providerModelDiscoveryInvalidationFingerprint(currentConfig.providers)
          : null);
      const shouldInvalidateProviderDiscovery =
        previousProviderDiscoveryFingerprint !== null &&
        previousProviderDiscoveryFingerprint !== nextProviderDiscoveryFingerprint;
      providerDiscoveryInvalidationFingerprint = nextProviderDiscoveryFingerprint;

      if (!currentConfig) {
        void queryClient.fetchQuery(serverConfigQueryOptions()).catch(() => undefined);
        return;
      }
      queryClient.setQueryData(serverQueryKeys.config(), {
        ...currentConfig,
        providers: payload.providers,
      });
      if (shouldInvalidateProviderDiscovery) {
        // Model and agent discovery can depend on auth, availability, and installed versions,
        // but not on every provider-status timestamp replay.
        void queryClient.invalidateQueries({
          queryKey: ["provider-discovery", "models", "kilo"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["provider-discovery", "models", "opencode"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["provider-discovery", "models", "cursor"],
        });
        void queryClient.invalidateQueries({
          queryKey: providerDiscoveryQueryKeys.agentsForProvider("kilo"),
        });
        void queryClient.invalidateQueries({
          queryKey: providerDiscoveryQueryKeys.agentsForProvider("opencode"),
        });
      }
    });
    const unsubServerSettingsUpdated = onServerSettingsUpdated((payload) => {
      queryClient.setQueryData(serverQueryKeys.settings(), payload.settings);
      void queryClient.invalidateQueries({
        queryKey: serverSettingsQueryOptions().queryKey,
      });
    });
    subscribed = true;
    void ensureScopedSubscriptions();
    // The shell stream normally delivers the sidebar snapshot. If it fails before
    // the first event, use the same lightweight query instead of the full history.
    const shellBootstrapFallbackTimer = window.setTimeout(() => {
      void loadShellSnapshotOnce().catch(() => undefined);
    }, SHELL_SNAPSHOT_BOOTSTRAP_FALLBACK_DELAY_MS);
    let remoteShellRefreshInFlight: Promise<void> | null = null;
    const unsubscribeRemoteGatewayState = window.desktopBridge?.remote?.onState(() => {
      if (remoteShellRefreshInFlight) {
        return;
      }
      remoteShellRefreshInFlight = loadShellSnapshotOnce(true)
        .catch(() => undefined)
        .finally(() => {
          remoteShellRefreshInFlight = null;
        });
    });
    const unsubscribeCatchupState = useStore.subscribe((state, previous) => {
      if (
        state.threadSessionById !== previous.threadSessionById ||
        state.threadTurnStateById !== previous.threadTurnStateById
      )
        updateCatchupTimer();
    });
    updateCatchupTimer();

    return () => {
      flushPendingDomainEvents();
      disposed = true;
      window.clearTimeout(shellBootstrapFallbackTimer);
      unsubscribeCatchupState();
      window.clearInterval(catchupTimer);
      window.clearTimeout(shellReplayTimer);
      needsProviderInvalidation = false;
      needsBroadGitInvalidation = false;
      pendingGitInvalidationThreadIds = new Set();
      pendingStudioOutputInvalidationThreadIds = new Set();
      domainEventFlushThrottler.cancel();
      reconcileThreadSubscriptionsRef.current = null;
      void api.orchestration.unsubscribeShell().catch(() => undefined);
      void Promise.all(
        [...subscribedThreadIds].map((threadId) =>
          api.orchestration.unsubscribeThread({ threadId }).catch(() => undefined),
        ),
      );
      unsubscribeRetainedThreadIdChanges();
      unsubShellEvent();
      unsubThreadEvent();
      unsubTerminalEvent();
      unsubDevServerEvent();
      unsubWelcome();
      unsubTransportState();
      unsubServerConfigUpdated();
      unsubProviderStatusesUpdated();
      unsubServerSettingsUpdated();
      unsubscribeRemoteGatewayState?.();
    };
  }, [
    applyOrchestrationEventsHotPath,
    applyShellEvent,
    navigate,
    queryClient,
    removeOrphanedTerminalStates,
    setProjectExpanded,
    setServerWorkspacePaths,
    syncServerShellSnapshot,
    syncServerThreadDetailHotPath,
    t,
  ]);

  useLayoutEffect(() => {
    const reconcile = reconcileThreadSubscriptionsRef.current;
    if (!reconcile) {
      return;
    }
    void reconcile(subscribedThreadIds);
  }, [subscribedThreadIds]);

  return null;
}

function DesktopProjectBootstrap() {
  const syncServerReadModel = useStore((store) => store.syncServerReadModel);
  const projects = useStore((store) => store.projects);
  const threads = useStore((store) => store.threads);
  const threadsHydrated = useStore((store) => store.threadsHydrated);
  const attemptedRecoveryRef = useRef(false);

  useEffect(() => {
    const api = readNativeApi();
    if (!api || attemptedRecoveryRef.current || !threadsHydrated) {
      return;
    }

    const projectIds = new Set(projects.map((project) => project.id));
    const hasThreadWithoutProject = threads.some((thread) => !projectIds.has(thread.projectId));
    if (projects.length > 0 && !hasThreadWithoutProject) {
      return;
    }

    attemptedRecoveryRef.current = true;

    // Shell subscriptions should normally hydrate the sidebar. If project rows
    // are missing while live threads exist, repair before accepting the snapshot.
    void api.orchestration
      .getShellSnapshot()
      .then((snapshot) => {
        const needsRepair =
          (snapshot.projects.length === 0 && snapshot.threads.length === 0) ||
          hasLiveThreadsWithMissingProjects(snapshot);
        if (!needsRepair) {
          useStore.getState().syncServerShellSnapshot(snapshot);
          return snapshot;
        }
        return api.orchestration.repairState().then((repairedSnapshot) => {
          syncServerReadModel(repairedSnapshot);
          return repairedSnapshot;
        });
      })
      .catch(() => {
        attemptedRecoveryRef.current = false;
      });
  }, [projects, syncServerReadModel, threads, threadsHydrated]);

  // Desktop hydration normally runs through EventRouter project + orchestration sync.
  return null;
}
