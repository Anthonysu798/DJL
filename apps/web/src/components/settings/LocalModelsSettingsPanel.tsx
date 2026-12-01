import type {
  LocalModelInstallInput,
  LocalInstalledModel,
  LocalModelRuntime,
  LocalModelRuntimeStatus,
  LocalModelUseCase,
} from "@djl/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";

import { appHistory } from "~/appNavigation";
import { isElectron } from "~/env";
import {
  ChevronRightIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
  Trash2,
} from "~/lib/icons";
import { disclosureChevronClassName } from "~/lib/disclosureMotion";
import { SettingsLoadError, settingsLoadErrorDetail } from "./SettingsLoadError";
import { providerDiscoveryQueryKeys } from "~/lib/providerDiscoveryReactQuery";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import {
  readLocalModelsBrowserCache,
  writeLocalModelsBrowserCache,
} from "~/lib/localModelsBrowserCache";
import { readLocalModelUseCase, writeLocalModelUseCase } from "~/lib/localModelUseCaseStore";
import {
  SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME,
  SETTINGS_CARD_ROW_TITLE_CLASS_NAME,
  SETTINGS_EMPTY_STATE_CLASS_NAME,
  SETTINGS_INSET_LIST_CLASS_NAME,
} from "~/settingsPanelStyles";
import { Button } from "../ui/button";
import { DisclosureRegion } from "../ui/DisclosureRegion";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { toastManager } from "../ui/toast";
import { installProgressPercent, LocalModelCatalog, LocalModelSetupCard } from "./LocalModelHero";
import { LocalModelHarnessToggles } from "./LocalModelHarnessToggles";
import { SettingsListRow, SettingsSection, SettingsSelectPopup } from "./SettingsPanelPrimitives";

const LOCAL_MODELS_QUERY_KEY = ["local-models", "snapshot"] as const;
const LM_STUDIO_MANAGE_URL = "https://lmstudio.ai/docs/app/basics/download-model";
const LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS = 16_384;
function runtimeStatusDescription(status: LocalModelRuntimeStatus, t: TFunction): string {
  switch (status.state) {
    case "running":
      return t("localModels.connectedOn", { endpoint: status.endpoint.replace("http://", "") });
    case "stopped":
      return t("localModels.runtimeDetails.stopped", { runtime: status.name });
    case "not_installed":
      return t("localModels.runtimeDetails.notInstalled", { runtime: status.name });
    case "update_required":
      return t("localModels.runtimeDetails.updateRequired", { runtime: status.name });
    case "error":
      return status.detail ?? t("localModels.runtimeDetails.error", { runtime: status.name });
  }
}

function formatBytes(bytes: number, t: TFunction): string {
  if (bytes <= 0) return t("localModels.sizeUnavailable", { ns: "settings" });
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

function runtimeDisplayName(runtime: LocalModelRuntime): string {
  return runtime === "ollama" ? "Ollama" : "LM Studio";
}

export function localModelContextDiagnostics(model: LocalInstalledModel): {
  readonly loadedK: number;
  readonly maximumK: number;
  readonly requiredK: number;
  readonly tooSmallForTools: boolean;
} | null {
  if (
    model.runtime !== "lmstudio" ||
    model.loadedContextWindowTokens == null ||
    model.maxContextWindowTokens == null
  ) {
    return null;
  }
  return {
    loadedK: Math.round(model.loadedContextWindowTokens / 1_024),
    maximumK: Math.round(model.maxContextWindowTokens / 1_024),
    requiredK: Math.round(LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS / 1_024),
    tooSmallForTools:
      model.toolContextWindowReady === false &&
      model.maxContextWindowTokens >= LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS,
  };
}

function runtimeStateLabel(state: LocalModelRuntimeStatus["state"], t: TFunction): string {
  switch (state) {
    case "running":
      return t("localModels.runtimeStates.running", { ns: "settings" });
    case "stopped":
      return t("localModels.runtimeStates.stopped", { ns: "settings" });
    case "not_installed":
      return t("localModels.runtimeStates.notInstalled", { ns: "settings" });
    case "update_required":
      return t("localModels.runtimeStates.updateRequired", { ns: "settings" });
    case "error":
      return t("localModels.runtimeStates.error", { ns: "settings" });
  }
}

function RuntimeStatusBadge({ status }: { status: LocalModelRuntimeStatus }) {
  const { t } = useTranslation("settings");
  const tone =
    status.state === "running"
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : status.state === "error" || status.state === "update_required"
        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
        : "bg-muted text-muted-foreground";
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", tone)}>
      {runtimeStateLabel(status.state, t)}
    </span>
  );
}

type LocalModelAction =
  | { readonly type: "refresh" }
  | { readonly type: "install-runtime"; readonly runtime: LocalModelRuntime }
  | { readonly type: "start"; readonly runtime: LocalModelRuntime }
  | { readonly type: "install"; readonly input: LocalModelInstallInput }
  | { readonly type: "cancel"; readonly jobId: string }
  | {
      readonly type: "start-setup";
      readonly runtime?: LocalModelRuntime;
      readonly useCase?: LocalModelUseCase;
      readonly recommendationId?: string;
    }
  | { readonly type: "retry-setup"; readonly jobId: string }
  | { readonly type: "cancel-setup"; readonly jobId: string }
  | {
      readonly type: "rerun-capability";
      readonly runtime: LocalModelRuntime;
      readonly modelId: string;
    }
  | { readonly type: "remove"; readonly runtime: LocalModelRuntime; readonly modelId: string };

export function installedModelRemovalAction(
  model: LocalInstalledModel,
): Extract<LocalModelAction, { type: "remove" }> | null {
  return model.runtime === "ollama"
    ? { type: "remove", runtime: "ollama", modelId: model.modelId }
    : null;
}

export function LocalModelsSettingsPanel() {
  const { t } = useTranslation(["settings", "common"]);
  const queryClient = useQueryClient();
  const [customRuntime, setCustomRuntime] = useState<LocalModelRuntime>("ollama");
  const [customModelId, setCustomModelId] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [useCase, setUseCase] = useState<LocalModelUseCase>(readLocalModelUseCase);
  const inventoryFingerprint = useRef("");
  const cachedSnapshot = readLocalModelsBrowserCache();
  const snapshotQuery = useQuery({
    queryKey: LOCAL_MODELS_QUERY_KEY,
    queryFn: async () => {
      const snapshot = await ensureNativeApi().localModels.getSnapshot();
      writeLocalModelsBrowserCache(snapshot);
      return snapshot;
    },
    enabled: isElectron,
    initialData: cachedSnapshot?.data,
    ...(cachedSnapshot ? { initialDataUpdatedAt: cachedSnapshot.updatedAt } : {}),
    staleTime: 5_000,
  });

  const actionMutation = useMutation({
    mutationFn: async (action: LocalModelAction) => {
      const api = ensureNativeApi().localModels;
      switch (action.type) {
        case "refresh":
          return api.refresh();
        case "install-runtime":
          // DJL no longer installs runtimes; until this button becomes an install link, re-check.
          return api.refresh();
        case "start":
          return api.startRuntime({ runtime: action.runtime });
        case "install":
          return api.installModel(action.input);
        case "cancel":
          return api.cancelInstall({ jobId: action.jobId });
        case "start-setup":
          return api.startSetup({
            ...(action.runtime ? { runtime: action.runtime } : {}),
            ...(action.useCase ? { useCase: action.useCase } : {}),
            ...(action.recommendationId ? { recommendationId: action.recommendationId } : {}),
          });
        case "retry-setup":
          return api.retrySetup({ jobId: action.jobId });
        case "cancel-setup":
          return api.cancelSetup({ jobId: action.jobId });
        case "rerun-capability":
          return api.rerunCapabilityCheck({
            runtime: action.runtime,
            modelId: action.modelId,
          });
        case "remove":
          return action.runtime === "ollama"
            ? api.removeModel({ runtime: "ollama", modelId: action.modelId })
            : api.removeModel({ runtime: "lmstudio", modelId: action.modelId });
      }
    },
    onSuccess: async (_, action) => {
      await queryClient.invalidateQueries({ queryKey: LOCAL_MODELS_QUERY_KEY });
      if (action.type === "install") {
        toastManager.add({ type: "success", title: t("localModels.toasts.downloadStarted") });
      } else if (action.type === "install-runtime") {
        toastManager.add({
          type: "success",
          title: t("localModels.toasts.runtimeReady", {
            runtime: runtimeDisplayName(action.runtime),
          }),
        });
      } else if (action.type === "remove") {
        toastManager.add({ type: "success", title: t("localModels.toasts.removed") });
      }
    },
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: t("localModels.toasts.actionFailed"),
        description: t("localModels.toasts.actionFailedWithDetail", {
          detail: error instanceof Error ? error.message : t("localModels.toasts.runtimeRejected"),
        }),
      }),
  });

  useEffect(() => {
    if (!isElectron) return;
    return ensureNativeApi().localModels.onEvent((event) => {
      writeLocalModelsBrowserCache(event.snapshot);
      queryClient.setQueryData(LOCAL_MODELS_QUERY_KEY, event.snapshot);
    });
  }, [queryClient]);

  const snapshot = snapshotQuery.data;
  const pendingRemoval =
    actionMutation.isPending && actionMutation.variables?.type === "remove"
      ? actionMutation.variables
      : null;
  const runtimesById = useMemo(
    () => new Map(snapshot?.runtimes.map((runtime) => [runtime.runtime, runtime]) ?? []),
    [snapshot?.runtimes],
  );
  const currentInventoryFingerprint = useMemo(
    () =>
      snapshot?.installedModels
        .map(({ runtime, modelId }) => `${runtime}:${modelId}`)
        .toSorted()
        .join("|") ?? "",
    [snapshot?.installedModels],
  );

  useEffect(() => {
    if (
      inventoryFingerprint.current &&
      inventoryFingerprint.current !== currentInventoryFingerprint
    ) {
      void queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all });
    }
    inventoryFingerprint.current = currentInventoryFingerprint;
  }, [currentInventoryFingerprint, queryClient]);

  const localModelActions = {
    actionPending: actionMutation.isPending,
    onStartSetup: (recommendationId: string, setupUseCase?: LocalModelUseCase) =>
      actionMutation.mutate({
        type: "start-setup",
        recommendationId,
        ...(setupUseCase ? { useCase: setupUseCase } : {}),
      }),
    onRetrySetup: (jobId: string) => actionMutation.mutate({ type: "retry-setup", jobId }),
    onCancelSetup: (jobId: string) => actionMutation.mutate({ type: "cancel-setup", jobId }),
    onRuntimeAttention: () => setAdvancedOpen(true),
    // Leaves settings for the chat view. The router is built on this history (see main.tsx), so
    // pushing it navigates without needing a router context this panel does not always have.
    onStartChat: () => appHistory.push("/"),
  };

  const openExternal = async (url: string) => {
    try {
      await ensureNativeApi().shell.openExternal(url);
    } catch (error) {
      toastManager.add({
        type: "error",
        title: t("localModels.toasts.openLinkFailed"),
        description: error instanceof Error ? error.message : url,
      });
    }
  };

  const installCustomModel = () => {
    const modelId = customModelId.trim();
    if (!modelId) return;
    actionMutation.mutate({
      type: "install",
      input: { runtime: customRuntime, modelId } as LocalModelInstallInput,
    });
    setCustomModelId("");
  };

  if (!isElectron) {
    return (
      <div
        className={cn(SETTINGS_EMPTY_STATE_CLASS_NAME, "px-5 py-8 text-sm text-muted-foreground")}
      >
        {t("localModels.desktopOnly")}
      </div>
    );
  }

  if (snapshotQuery.isLoading) {
    return (
      <div
        className={cn(
          SETTINGS_EMPTY_STATE_CLASS_NAME,
          "flex items-center gap-2 px-5 py-8 text-sm text-muted-foreground",
        )}
      >
        <Loader2Icon className="size-4 animate-spin" />
        {t("localModels.checking")}
      </div>
    );
  }

  if (!snapshot || snapshotQuery.isError) {
    return (
      <SettingsLoadError
        className={SETTINGS_EMPTY_STATE_CLASS_NAME}
        summary={t("localModels.statusUnavailable")}
        detail={settingsLoadErrorDetail(
          snapshotQuery.error,
          t("localModelsStatusUnavailableDetail"),
        )}
        actionLabel={t("actions.retry", { ns: "common" })}
        onAction={() => void snapshotQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <LocalModelSetupCard
        snapshot={snapshot}
        useCase={useCase}
        onUseCaseChange={(next) => {
          setUseCase(next);
          writeLocalModelUseCase(next);
        }}
        {...localModelActions}
      />

      {snapshot.installJobs.length > 0 ? (
        <SettingsSection title={t("localModels.downloadsTitle")}>
          {snapshot.installJobs.map((job) => {
            const progress = installProgressPercent(job.downloadedBytes, job.totalBytes);
            const active = job.state === "queued" || job.state === "downloading";
            return (
              <div key={job.id} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className={cn(SETTINGS_CARD_ROW_TITLE_CLASS_NAME, "truncate")}>
                      {job.modelId}
                    </div>
                    <p className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
                      {job.message ?? job.state} · {runtimeDisplayName(job.runtime)}
                    </p>
                    {active ? (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full bg-primary transition-[width]",
                            progress === null && "w-1/3 animate-pulse",
                          )}
                          style={progress === null ? undefined : { width: `${progress}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                  {active ? (
                    job.runtime === "ollama" ? (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ type: "cancel", jobId: job.id })}
                      >
                        {t("actions.cancel", { ns: "common" })}
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => void openExternal(LM_STUDIO_MANAGE_URL)}
                      >
                        {t("localModels.manageLmStudio")}
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </SettingsSection>
      ) : null}

      {snapshot.installedModels.length > 0 ? (
        <SettingsSection title={t("localModels.installedModelsTitle")}>
          {snapshot.installedModels.map((model) => {
            const removalAction = installedModelRemovalAction(model);
            const contextDiagnostics = localModelContextDiagnostics(model);
            const canRemove =
              removalAction != null &&
              runtimesById.get(model.runtime)?.capabilities.canDeleteModels === true;
            const removing =
              pendingRemoval?.runtime === model.runtime && pendingRemoval.modelId === model.modelId;
            return (
              <SettingsListRow
                key={`${model.runtime}:${model.modelId}`}
                title={model.name}
                description={
                  <div className="space-y-0.5">
                    <div>
                      {[
                        runtimeDisplayName(model.runtime),
                        formatBytes(model.sizeBytes, t),
                        // Only present once a warm-up has actually timed this model on this machine.
                        ...(model.tokensPerSecond
                          ? [t("localModels.tokensPerSecond", { count: model.tokensPerSecond })]
                          : []),
                        ...(model.modelId === model.name ? [] : [model.modelId]),
                      ].join(" · ")}
                    </div>
                    {contextDiagnostics ? (
                      <div>
                        {t("localModels.contextLoaded", {
                          loaded: contextDiagnostics.loadedK,
                          maximum: contextDiagnostics.maximumK,
                        })}
                      </div>
                    ) : null}
                    {contextDiagnostics?.tooSmallForTools ? (
                      <div className="text-amber-700 dark:text-amber-400">
                        {t("localModels.contextTooSmallForTools", {
                          loaded: contextDiagnostics.loadedK,
                          required: contextDiagnostics.requiredK,
                        })}
                      </div>
                    ) : null}
                  </div>
                }
                actions={
                  <>
                    {model.capabilityProfile?.tier === "agentic" ? (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {t("localModels.agenticTools")}
                      </span>
                    ) : model.capabilityProfile?.tier === "assisted" ? (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {t("localModels.assistedTools")}
                      </span>
                    ) : model.supportsToolCalls === false ||
                      model.capabilityProfile?.tier === "chat-only" ? (
                      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                        {t("localModels.chatOnly")}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {t("localModels.installed")}
                      </span>
                    )}
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        actionMutation.mutate({
                          type: "rerun-capability",
                          runtime: model.runtime,
                          modelId: model.modelId,
                        })
                      }
                    >
                      <RefreshCwIcon className="size-3.5" />
                      {t("localModels.rerunCapabilityCheck")}
                    </Button>
                    {removalAction ? (
                      <Button
                        size="xs"
                        variant="destructive-outline"
                        aria-label={t("localModels.removeAriaLabel", { model: model.name })}
                        disabled={actionMutation.isPending || !canRemove}
                        onClick={async () => {
                          const confirmed = await ensureNativeApi().dialogs.confirm(
                            t("localModels.removeConfirmation", { model: model.name }),
                          );
                          if (confirmed) actionMutation.mutate(removalAction);
                        }}
                      >
                        {removing ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                        {removing
                          ? t("localModels.removing")
                          : canRemove
                            ? t("localModels.removeButton")
                            : t("localModels.startFirst", {
                                runtime: runtimeDisplayName(model.runtime),
                              })}
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={actionMutation.isPending}
                        onClick={() => void openExternal(LM_STUDIO_MANAGE_URL)}
                      >
                        {t("localModels.manageLmStudio")}
                      </Button>
                    )}
                  </>
                }
              />
            );
          })}
        </SettingsSection>
      ) : null}

      {snapshot.installedModels.some((model) => model.runtime === "ollama") ? (
        <LocalModelHarnessToggles />
      ) : null}

      <LocalModelCatalog snapshot={snapshot} useCase={useCase} {...localModelActions} />

      <Button
        variant="ghost"
        size="sm"
        className="px-1 text-muted-foreground"
        aria-expanded={advancedOpen}
        onClick={() => setAdvancedOpen((open) => !open)}
      >
        <ChevronRightIcon className={disclosureChevronClassName(advancedOpen)} />
        {t("localModels.advanced")}
      </Button>

      <DisclosureRegion open={advancedOpen}>
        <div className="space-y-6 pt-1">
          <SettingsSection title={t("localModels.runtimesTitle")}>
            {snapshot.runtimes.map((status) => {
              const runtimeInstall = snapshot.runtimeInstallJobs.find(
                ({ runtime }) => runtime === status.runtime,
              );
              const runtimeInstallActive =
                runtimeInstall &&
                runtimeInstall.state !== "completed" &&
                runtimeInstall.state !== "failed";
              const runtimeProgress = runtimeInstall
                ? installProgressPercent(runtimeInstall.downloadedBytes, runtimeInstall.totalBytes)
                : null;
              return (
                <SettingsListRow
                  key={status.runtime}
                  title={
                    <span className="flex items-center gap-2">
                      {status.name}
                      <RuntimeStatusBadge status={status} />
                    </span>
                  }
                  description={
                    <div>
                      <span>
                        {runtimeInstall?.state === "failed"
                          ? runtimeInstall.message
                          : runtimeInstall && runtimeInstallActive
                            ? runtimeInstall.message
                            : runtimeStatusDescription(status, t)}
                      </span>
                      {runtimeInstall && runtimeInstallActive ? (
                        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className={cn(
                              "block h-full rounded-full bg-primary transition-[width]",
                              runtimeProgress === null && "w-1/3 animate-pulse",
                            )}
                            style={
                              runtimeProgress === null
                                ? undefined
                                : { width: `${runtimeProgress}%` }
                            }
                          />
                        </span>
                      ) : null}
                    </div>
                  }
                  actions={
                    <>
                      {status.state === "not_installed" ? (
                        <Button
                          size="sm"
                          disabled={Boolean(runtimeInstallActive) || actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate({
                              type: "install-runtime",
                              runtime: status.runtime,
                            })
                          }
                        >
                          {runtimeInstallActive ? (
                            <Loader2Icon className="size-3.5 animate-spin" />
                          ) : null}
                          {runtimeInstallActive
                            ? runtimeProgress === null
                              ? t("localModels.installingRuntime", { runtime: status.name })
                              : t("localModels.installingRuntimeProgress", {
                                  runtime: status.name,
                                  progress: runtimeProgress,
                                })
                            : runtimeInstall?.state === "failed"
                              ? t("localModels.retryInstall")
                              : t("localModels.installRuntime", { runtime: status.name })}
                        </Button>
                      ) : status.capabilities.canStart ? (
                        <Button
                          size="sm"
                          disabled={actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate({ type: "start", runtime: status.runtime })
                          }
                        >
                          {t("localModels.startServer")}
                        </Button>
                      ) : status.state === "update_required" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openExternal(status.installerUrl)}
                        >
                          {t("localModels.updateRuntime")}
                          <ExternalLinkIcon className="size-3.5" />
                        </Button>
                      ) : null}
                    </>
                  }
                />
              );
            })}
            <SettingsListRow
              title={t("localModels.runtimeStatusTitle")}
              description={t("localModels.runtimeStatusDescription")}
              actions={
                <Button
                  size="sm"
                  variant="outline"
                  disabled={snapshotQuery.isFetching || actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ type: "refresh" })}
                >
                  <RefreshCwIcon
                    className={cn(
                      "size-3.5",
                      (snapshotQuery.isFetching || actionMutation.isPending) && "animate-spin",
                    )}
                  />
                  {t("actions.refresh", { ns: "common" })}
                </Button>
              }
            />
          </SettingsSection>

          <SettingsSection title={t("localModels.installAnotherTitle")}>
            <div className="px-4 py-3.5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select
                  value={customRuntime}
                  onValueChange={(value) => setCustomRuntime(value as LocalModelRuntime)}
                >
                  <SelectTrigger
                    size="sm"
                    className="sm:w-32"
                    aria-label={t("localModels.runtimeAriaLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SettingsSelectPopup>
                    <SelectItem value="ollama">Ollama</SelectItem>
                    <SelectItem value="lmstudio">LM Studio</SelectItem>
                  </SettingsSelectPopup>
                </Select>
                <Input
                  size="sm"
                  variant="soft"
                  value={customModelId}
                  onChange={(event) => setCustomModelId(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") installCustomModel();
                  }}
                  placeholder={
                    customRuntime === "ollama" ? "qwen3-coder:30b" : "publisher/model-name"
                  }
                  spellCheck={false}
                />
                <Button
                  size="sm"
                  disabled={
                    !customModelId.trim() ||
                    !runtimesById.get(customRuntime)?.capabilities.canInstallModels ||
                    actionMutation.isPending
                  }
                  onClick={installCustomModel}
                >
                  {t("localModels.installModel")}
                </Button>
              </div>
              <p className={cn(SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME, "mt-2")}>
                {t("localModels.installHint")}
              </p>
            </div>
          </SettingsSection>

          <div
            className={cn(
              SETTINGS_INSET_LIST_CLASS_NAME,
              "px-4 py-3 text-[11px] leading-relaxed text-muted-foreground",
            )}
          >
            {t("localModels.networkPrivacy")}
          </div>
        </div>
      </DisclosureRegion>
    </div>
  );
}
