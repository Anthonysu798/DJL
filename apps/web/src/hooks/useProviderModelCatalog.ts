// FILE: useProviderModelCatalog.ts
// Purpose: Shared provider→model option catalog (static + custom + runtime-discovered)
//          for composer-like surfaces outside ChatView, e.g. the kanban new-task dialog.
// Layer: Web hooks
// Exports: useProviderModelCatalog, ProviderModelCatalog

import type {
  ProviderAgentDescriptor,
  ProviderKind,
  ProviderModelDescriptor,
} from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { getAppModelOptions, getCustomModelsByProvider, useAppSettings } from "../appSettings";
import { resolveRuntimeModelDescriptor } from "../components/chat/runtimeModelCapabilities";
import { mergeCursorModelVariantsWithBaseControls } from "../cursorModelVariants";
import { useFeatureFlags } from "../featureFlags";
import {
  providerAgentsQueryOptions,
  providerModelsQueryOptions,
} from "../lib/providerDiscoveryReactQuery";
import { mergeDynamicModelOptions, type ProviderModelOption } from "../providerModelOptions";

export interface ProviderModelCatalog {
  modelOptionsByProvider: Record<
    ProviderKind,
    ReadonlyArray<ProviderModelOption & { isCustom?: boolean }>
  >;
  /** Providers whose runtime model discovery is still pending (no usable list yet). */
  loadingModelProviders: Partial<Record<ProviderKind, boolean>>;
  /**
   * Runtime-discovered model descriptors per provider. Composer-style trait
   * controls (effort, fast mode, thinking, context window) are sourced from
   * these for cursor/codex/etc., so any surface that wants the effort picker
   * must feed them through (see {@link selectedRuntimeModel}).
   */
  runtimeModelsByProvider: Record<ProviderKind, ReadonlyArray<ProviderModelDescriptor>>;
  /** The runtime descriptor matching `selectedProvider` + its selected-model hint. */
  selectedRuntimeModel: ProviderModelDescriptor | undefined;
  /** Runtime-discovered agents/modes for the selected provider (kilo/opencode/claude/codex). */
  selectedRuntimeAgents: ReadonlyArray<ProviderAgentDescriptor>;
}

const EMPTY_PROVIDER_AGENTS: ReadonlyArray<ProviderAgentDescriptor> = [];

export function useProviderModelCatalog(input: {
  selectedProvider: ProviderKind;
  /**
   * Enables discovery for the on-demand providers (cursor/grok/droid/kilo/opencode/pi)
   * even when they are not selected — pass the picker's open state so their lists
   * are warm by the time the user browses them.
   */
  discoveryEnabled: boolean;
  /** Effective cwd for providers whose model catalog can be extended by project resources. */
  cwd?: string | null;
  /** Per-provider selected-model hints so an unknown selection still lists itself. */
  modelHintByProvider?: Partial<Record<ProviderKind, string | null>>;
}): ProviderModelCatalog {
  const { selectedProvider, discoveryEnabled, modelHintByProvider } = input;
  const discoveryCwd = input.cwd ?? null;
  const { settings } = useAppSettings();
  const featureFlags = useFeatureFlags();
  const showExpandedCursorModelVariants = featureFlags["show-expanded-cursor-model-variants"];
  const customModelsByProvider = useMemo(() => getCustomModelsByProvider(settings), [settings]);

  const claudeDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "claudeAgent",
      binaryPath: settings.claudeBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "claudeAgent" || discoveryEnabled,
    }),
  );
  const codexDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "codex",
      binaryPath: settings.codexBinaryPath || null,
      homePath: settings.codexHomePath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "codex" || discoveryEnabled,
    }),
  );
  const cursorDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "cursor",
      cwd: discoveryCwd,
      binaryPath: settings.cursorBinaryPath || null,
      apiEndpoint: settings.cursorApiEndpoint || null,
      enabled: selectedProvider === "cursor" || discoveryEnabled,
    }),
  );
  const geminiModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "gemini",
      binaryPath: settings.geminiBinaryPath || null,
      enabled: false,
    }),
  );
  const grokDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "grok",
      binaryPath: settings.grokBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "grok" || discoveryEnabled,
    }),
  );
  const kimiDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "kimi",
      binaryPath: settings.kimiBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "kimi" || discoveryEnabled,
    }),
  );
  const iflowDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "iflow",
      binaryPath: settings.iflowBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "iflow" || discoveryEnabled,
    }),
  );
  const qwenDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "qwen",
      binaryPath: settings.qwenBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "qwen" || discoveryEnabled,
    }),
  );
  const copilotDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "copilot",
      binaryPath: settings.copilotBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "copilot" || discoveryEnabled,
    }),
  );
  const codebuddyDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "codebuddy",
      binaryPath: settings.codebuddyBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "codebuddy" || discoveryEnabled,
    }),
  );
  const museDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "muse",
      binaryPath: settings.museBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "muse" || discoveryEnabled,
    }),
  );
  const droidDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "droid",
      binaryPath: settings.droidBinaryPath || null,
      cwd: discoveryCwd,
      enabled: false,
    }),
  );
  const openCodeDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "opencode",
      binaryPath: settings.openCodeBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "opencode" || discoveryEnabled,
    }),
  );
  const kiloDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "kilo",
      binaryPath: settings.kiloBinaryPath || null,
      cwd: discoveryCwd,
      enabled: false,
    }),
  );
  const piDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "pi",
      binaryPath: settings.piBinaryPath || null,
      agentDir: settings.piAgentDir || null,
      cwd: discoveryCwd,
      enabled: false,
    }),
  );
  const djlCloudDynamicModelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: "djlCloud",
      cwd: discoveryCwd,
      enabled: selectedProvider === "djlCloud" || discoveryEnabled,
    }),
  );

  // Agent/mode discovery (kilo/opencode "Mode"/"Agent" picker, claude/codex subagents).
  const claudeDynamicAgentsQuery = useQuery(
    providerAgentsQueryOptions({ provider: "claudeAgent", enabled: false }),
  );
  const codexDynamicAgentsQuery = useQuery(
    providerAgentsQueryOptions({ provider: "codex", enabled: false }),
  );
  const openCodeDynamicAgentsQuery = useQuery(
    providerAgentsQueryOptions({
      provider: "opencode",
      binaryPath: settings.openCodeBinaryPath || null,
      cwd: discoveryCwd,
      enabled: selectedProvider === "opencode" || discoveryEnabled,
    }),
  );
  const kiloDynamicAgentsQuery = useQuery(
    providerAgentsQueryOptions({
      provider: "kilo",
      binaryPath: settings.kiloBinaryPath || null,
      cwd: discoveryCwd,
      enabled: false,
    }),
  );

  const cursorRuntimeModels = useMemo(
    () =>
      showExpandedCursorModelVariants
        ? (cursorDynamicModelsQuery.data?.models ?? [])
        : mergeCursorModelVariantsWithBaseControls(cursorDynamicModelsQuery.data?.models ?? []),
    [cursorDynamicModelsQuery.data?.models, showExpandedCursorModelVariants],
  );

  const cursorModelDiscoveryEnabled = selectedProvider === "cursor" || discoveryEnabled;
  const hasResolvedCursorModelDiscovery =
    (cursorDynamicModelsQuery.data?.source === "cursor.cli" ||
      cursorDynamicModelsQuery.data?.source === "cursor.acp") &&
    (cursorDynamicModelsQuery.data.models.length ?? 0) > 0;
  const cursorModelDiscoveryPending =
    cursorModelDiscoveryEnabled &&
    !hasResolvedCursorModelDiscovery &&
    (cursorDynamicModelsQuery.isLoading || cursorDynamicModelsQuery.isFetching);
  const droidModelDiscoveryEnabled = selectedProvider === "droid" || discoveryEnabled;
  const hasResolvedDroidModelDiscovery =
    droidDynamicModelsQuery.data?.source === "droid-acp" &&
    (droidDynamicModelsQuery.data.models.length ?? 0) > 0;
  const droidModelDiscoveryPending =
    droidModelDiscoveryEnabled &&
    !hasResolvedDroidModelDiscovery &&
    (droidDynamicModelsQuery.isLoading || droidDynamicModelsQuery.isFetching);
  const kiloModelDiscoveryEnabled = selectedProvider === "kilo" || discoveryEnabled;
  const hasResolvedKiloModelDiscovery =
    (kiloDynamicModelsQuery.data?.source === "kilo-cli" ||
      kiloDynamicModelsQuery.data?.source === "kilo") &&
    (kiloDynamicModelsQuery.data.models.length ?? 0) > 0;
  const kiloModelDiscoveryPending =
    kiloModelDiscoveryEnabled &&
    !hasResolvedKiloModelDiscovery &&
    (kiloDynamicModelsQuery.isLoading || kiloDynamicModelsQuery.isFetching);
  const openCodeModelDiscoveryEnabled = selectedProvider === "opencode" || discoveryEnabled;
  const hasResolvedOpenCodeModelDiscovery =
    (openCodeDynamicModelsQuery.data?.source === "opencode-cli" ||
      openCodeDynamicModelsQuery.data?.source === "opencode") &&
    (openCodeDynamicModelsQuery.data.models.length ?? 0) > 0;
  const openCodeModelDiscoveryPending =
    openCodeModelDiscoveryEnabled &&
    !hasResolvedOpenCodeModelDiscovery &&
    (openCodeDynamicModelsQuery.isLoading || openCodeDynamicModelsQuery.isFetching);
  const piModelDiscoveryEnabled = selectedProvider === "pi" || discoveryEnabled;
  const hasResolvedPiModelDiscovery =
    piDynamicModelsQuery.data?.source?.startsWith("pi.sdk") === true &&
    (piDynamicModelsQuery.data.models.length ?? 0) > 0;
  const piModelDiscoveryPending =
    piModelDiscoveryEnabled &&
    !hasResolvedPiModelDiscovery &&
    (piDynamicModelsQuery.isLoading || piDynamicModelsQuery.isFetching);

  const modelOptionsByProvider = useMemo(() => {
    const staticOptions: Record<ProviderKind, ReturnType<typeof getAppModelOptions>> = {
      codex: getAppModelOptions("codex", customModelsByProvider.codex, modelHintByProvider?.codex),
      claudeAgent: getAppModelOptions(
        "claudeAgent",
        customModelsByProvider.claudeAgent,
        modelHintByProvider?.claudeAgent,
      ),
      cursor: getAppModelOptions(
        "cursor",
        customModelsByProvider.cursor,
        modelHintByProvider?.cursor,
      ),
      gemini: getAppModelOptions(
        "gemini",
        customModelsByProvider.gemini,
        modelHintByProvider?.gemini,
      ),
      grok: getAppModelOptions("grok", customModelsByProvider.grok, modelHintByProvider?.grok),
      kimi: getAppModelOptions("kimi", customModelsByProvider.kimi, modelHintByProvider?.kimi),
      iflow: getAppModelOptions("iflow", customModelsByProvider.iflow, modelHintByProvider?.iflow),
      qwen: getAppModelOptions("qwen", customModelsByProvider.qwen, modelHintByProvider?.qwen),
      copilot: getAppModelOptions(
        "copilot",
        customModelsByProvider.copilot,
        modelHintByProvider?.copilot,
      ),
      codebuddy: getAppModelOptions(
        "codebuddy",
        customModelsByProvider.codebuddy,
        modelHintByProvider?.codebuddy,
      ),
      doubao: getAppModelOptions(
        "doubao",
        customModelsByProvider.doubao,
        modelHintByProvider?.doubao,
      ),
      deepseek: getAppModelOptions(
        "deepseek",
        customModelsByProvider.deepseek,
        modelHintByProvider?.deepseek,
      ),
      droid: getAppModelOptions("droid", customModelsByProvider.droid, modelHintByProvider?.droid),
      kilo: getAppModelOptions("kilo", customModelsByProvider.kilo, modelHintByProvider?.kilo),
      opencode: [],
      pi: getAppModelOptions("pi", customModelsByProvider.pi, modelHintByProvider?.pi),
      muse: getAppModelOptions("muse", customModelsByProvider.muse, modelHintByProvider?.muse),
      djlCloud: getAppModelOptions(
        "djlCloud",
        customModelsByProvider.djlCloud,
        modelHintByProvider?.djlCloud,
      ),
      localChat: [],
      group: [],
    };
    const result: Record<
      ProviderKind,
      ReadonlyArray<ProviderModelOption & { isCustom?: boolean }>
    > = { ...staticOptions };

    const dynamicSources: Record<ProviderKind, typeof claudeDynamicModelsQuery.data> = {
      claudeAgent: claudeDynamicModelsQuery.data,
      codex: codexDynamicModelsQuery.data,
      cursor:
        cursorDynamicModelsQuery.data === undefined
          ? undefined
          : { ...cursorDynamicModelsQuery.data, models: cursorRuntimeModels },
      gemini: geminiModelsQuery.data,
      grok: grokDynamicModelsQuery.data,
      kimi: kimiDynamicModelsQuery.data,
      iflow: iflowDynamicModelsQuery.data,
      qwen: qwenDynamicModelsQuery.data,
      copilot: copilotDynamicModelsQuery.data,
      codebuddy: codebuddyDynamicModelsQuery.data,
      // Doubao and DeepSeek serve a fixed model list, so there is nothing to discover.
      doubao: undefined,
      deepseek: undefined,
      droid: droidDynamicModelsQuery.data,
      kilo: kiloDynamicModelsQuery.data,
      opencode: openCodeDynamicModelsQuery.data,
      pi: piDynamicModelsQuery.data,
      muse: museDynamicModelsQuery.data,
      djlCloud: djlCloudDynamicModelsQuery.data,
      localChat: undefined,
      group: undefined,
    };

    for (const provider of [
      "claudeAgent",
      "codex",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "iflow",
      "qwen",
      "copilot",
      "codebuddy",
      "droid",
      "kilo",
      "opencode",
      "pi",
      "muse",
      "djlCloud",
    ] as const) {
      const dynamicModels = dynamicSources[provider]?.models;
      if (dynamicModels && dynamicModels.length > 0) {
        result[provider] =
          provider === "opencode"
            ? mergeDynamicModelOptions({ provider, staticOptions: [], dynamicModels })
            : mergeDynamicModelOptions({
                provider,
                staticOptions: staticOptions[provider],
                dynamicModels,
              });
      }
    }

    return result;
  }, [
    claudeDynamicModelsQuery.data,
    codexDynamicModelsQuery.data,
    cursorDynamicModelsQuery.data,
    cursorRuntimeModels,
    customModelsByProvider,
    droidDynamicModelsQuery.data,
    geminiModelsQuery.data,
    grokDynamicModelsQuery.data,
    kimiDynamicModelsQuery.data,
    iflowDynamicModelsQuery.data,
    qwenDynamicModelsQuery.data,
    copilotDynamicModelsQuery.data,
    codebuddyDynamicModelsQuery.data,
    kiloDynamicModelsQuery.data,
    modelHintByProvider,
    openCodeDynamicModelsQuery.data,
    piDynamicModelsQuery.data,
    museDynamicModelsQuery.data,
    djlCloudDynamicModelsQuery.data,
  ]);

  const loadingModelProviders = useMemo<Partial<Record<ProviderKind, boolean>>>(
    () => ({
      cursor: cursorModelDiscoveryPending,
      droid: droidModelDiscoveryPending,
      kilo: kiloModelDiscoveryPending,
      opencode: openCodeModelDiscoveryPending,
      pi: piModelDiscoveryPending,
    }),
    [
      cursorModelDiscoveryPending,
      droidModelDiscoveryPending,
      kiloModelDiscoveryPending,
      openCodeModelDiscoveryPending,
      piModelDiscoveryPending,
    ],
  );

  const runtimeModelsByProvider = useMemo<
    Record<ProviderKind, ReadonlyArray<ProviderModelDescriptor>>
  >(
    () => ({
      claudeAgent: claudeDynamicModelsQuery.data?.models ?? [],
      codex: codexDynamicModelsQuery.data?.models ?? [],
      cursor: cursorRuntimeModels,
      gemini: geminiModelsQuery.data?.models ?? [],
      grok: grokDynamicModelsQuery.data?.models ?? [],
      kimi: kimiDynamicModelsQuery.data?.models ?? [],
      iflow: iflowDynamicModelsQuery.data?.models ?? [],
      qwen: qwenDynamicModelsQuery.data?.models ?? [],
      copilot: copilotDynamicModelsQuery.data?.models ?? [],
      codebuddy: codebuddyDynamicModelsQuery.data?.models ?? [],
      doubao: [],
      deepseek: [],
      droid: droidDynamicModelsQuery.data?.models ?? [],
      kilo: kiloDynamicModelsQuery.data?.models ?? [],
      opencode: openCodeDynamicModelsQuery.data?.models ?? [],
      pi: piDynamicModelsQuery.data?.models ?? [],
      muse: museDynamicModelsQuery.data?.models ?? [],
      djlCloud: djlCloudDynamicModelsQuery.data?.models ?? [],
      localChat: [],
      group: [],
    }),
    [
      claudeDynamicModelsQuery.data?.models,
      codexDynamicModelsQuery.data?.models,
      cursorRuntimeModels,
      droidDynamicModelsQuery.data?.models,
      geminiModelsQuery.data?.models,
      grokDynamicModelsQuery.data?.models,
      kimiDynamicModelsQuery.data?.models,
      iflowDynamicModelsQuery.data?.models,
      qwenDynamicModelsQuery.data?.models,
      copilotDynamicModelsQuery.data?.models,
      codebuddyDynamicModelsQuery.data?.models,
      kiloDynamicModelsQuery.data?.models,
      openCodeDynamicModelsQuery.data?.models,
      piDynamicModelsQuery.data?.models,
      museDynamicModelsQuery.data?.models,
      djlCloudDynamicModelsQuery.data?.models,
    ],
  );

  const selectedRuntimeModel = useMemo(
    () =>
      resolveRuntimeModelDescriptor({
        provider: selectedProvider,
        model: modelHintByProvider?.[selectedProvider] ?? null,
        runtimeModels: runtimeModelsByProvider[selectedProvider],
      }),
    [modelHintByProvider, runtimeModelsByProvider, selectedProvider],
  );

  const selectedDynamicAgents =
    selectedProvider === "claudeAgent"
      ? (claudeDynamicAgentsQuery.data?.agents ?? EMPTY_PROVIDER_AGENTS)
      : selectedProvider === "kilo"
        ? (kiloDynamicAgentsQuery.data?.agents ?? EMPTY_PROVIDER_AGENTS)
        : selectedProvider === "opencode"
          ? (openCodeDynamicAgentsQuery.data?.agents ?? EMPTY_PROVIDER_AGENTS)
          : (codexDynamicAgentsQuery.data?.agents ?? EMPTY_PROVIDER_AGENTS);
  const selectedRuntimeAgents = useMemo<ReadonlyArray<ProviderAgentDescriptor>>(
    () =>
      selectedDynamicAgents.map((agent) =>
        agent.description
          ? { name: agent.name, displayName: agent.displayName, description: agent.description }
          : { name: agent.name, displayName: agent.displayName },
      ),
    [selectedDynamicAgents],
  );

  return {
    modelOptionsByProvider,
    loadingModelProviders,
    runtimeModelsByProvider,
    selectedRuntimeModel,
    selectedRuntimeAgents,
  };
}
