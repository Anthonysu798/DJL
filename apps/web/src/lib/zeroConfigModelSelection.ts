import type {
  LocalInstalledModel,
  LocalModelRuntime,
  LocalModelRuntimeStatus,
  OpenCodeModelProviderConnection,
  ProviderKind,
  ServerProviderStatus,
} from "@djl/contracts";

import type { ProviderModelOption } from "../providerModelOptions";
import { isProviderUsable } from "./providerAvailability";

export type ZeroConfigModelOption = Pick<
  ProviderModelOption,
  "slug" | "processingLocality" | "upstreamProviderId"
> & { readonly isCustom?: boolean };

export interface ZeroConfigLocalModelsState {
  readonly runtimes: ReadonlyArray<Pick<LocalModelRuntimeStatus, "runtime" | "state">>;
  readonly installedModels: ReadonlyArray<Pick<LocalInstalledModel, "runtime" | "modelId">>;
}

export interface ZeroConfigCurrentSelection {
  readonly provider: ProviderKind;
  readonly modelSlug: string;
}

export interface ZeroConfigModelSelectionInput {
  /** The merged output from useProviderModelCatalog. */
  readonly modelOptionsByProvider: Partial<
    Record<ProviderKind, ReadonlyArray<ZeroConfigModelOption>>
  >;
  readonly providerStatuses: ReadonlyArray<ServerProviderStatus>;
  /** Authenticated upstream providers from OpenCode's catalog, cached unless OpenCode is in use. */
  readonly openCodeProviders?:
    | ReadonlyArray<Pick<OpenCodeModelProviderConnection, "id" | "connected">>
    | undefined;
  /** A fresh snapshot or readLocalModelsBrowserCache()?.data. */
  readonly localModels?: ZeroConfigLocalModelsState | null | undefined;
  readonly currentSelection?: ZeroConfigCurrentSelection | null | undefined;
  /** Providers this surface must never pick, e.g. Local in Work, which needs tools. */
  readonly excludedProviders?: ReadonlyArray<ProviderKind> | undefined;
  /**
   * The models each provider itself reported for the signed-in account. When a provider reported
   * any, DJL's built-in catalog models it left out are not picked: a ChatGPT-login Codex rejects
   * catalog models that need an API key.
   */
  readonly runtimeModelSlugsByProvider?:
    | Partial<Record<ProviderKind, ReadonlyArray<string>>>
    | undefined;
}

export type ZeroConfigNoModelReason =
  | "catalog-empty"
  | "local-model-not-installed"
  | "local-runtime-not-ready"
  | "no-connected-remote-model"
  | "no-usable-model";

export type ZeroConfigModelSelectionResult =
  | {
      readonly kind: "selected";
      readonly provider: ProviderKind;
      readonly modelSlug: string;
      readonly source: "current" | "remote" | "local";
    }
  | {
      readonly kind: "no-model";
      readonly reason: ZeroConfigNoModelReason;
    };

const PROVIDER_PRIORITY = [
  "codex",
  "claudeAgent",
  "cursor",
  "gemini",
  "opencode",
  "grok",
  "droid",
  "kilo",
  "pi",
  "djlCloud",
  "localChat",
] as const satisfies ReadonlyArray<ProviderKind>;

type LocalIdentity = {
  readonly runtime: LocalModelRuntime | null;
  readonly modelId: string | null;
};

type Candidate = {
  readonly provider: ProviderKind;
  readonly modelSlug: string;
  readonly providerRank: number;
  readonly catalogRank: number;
  readonly locality: "remote" | "local";
  readonly upstreamProviderId: string | null;
  readonly localIdentity: LocalIdentity | null;
  /** False when the provider listed its models for this account and this built-in one was left out. */
  readonly reported: boolean;
};

function normalized(value: string): string {
  return value.trim().toLowerCase();
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function candidateKey(provider: ProviderKind, modelSlug: string): string {
  return `${provider}:${normalized(modelSlug)}`;
}

function localIdentityForOption(option: ZeroConfigModelOption): LocalIdentity | null {
  const slug = option.slug.trim();
  const slashIndex = slug.indexOf("/");
  const slugProvider = slashIndex > 0 ? normalized(slug.slice(0, slashIndex)) : null;
  const upstreamProvider = option.upstreamProviderId ? normalized(option.upstreamProviderId) : null;
  const runtime = [slugProvider, upstreamProvider].find(
    (value): value is LocalModelRuntime => value === "ollama" || value === "lmstudio",
  );

  if (runtime) {
    const modelId = slugProvider === runtime ? slug.slice(slashIndex + 1).trim() : slug;
    return { runtime, modelId: modelId.length > 0 ? modelId : null };
  }

  return option.processingLocality === "local" ? { runtime: null, modelId: null } : null;
}

function buildCandidates(input: ZeroConfigModelSelectionInput): Candidate[] {
  const candidates: Candidate[] = [];
  const seen = new Set<string>();

  const excluded = new Set(input.excludedProviders ?? []);
  for (const [providerRank, provider] of PROVIDER_PRIORITY.entries()) {
    if (excluded.has(provider)) continue;
    const options = input.modelOptionsByProvider[provider] ?? [];
    const reportedSlugs = new Set(
      (input.runtimeModelSlugsByProvider?.[provider] ?? []).map(normalized),
    );
    for (const [catalogRank, option] of options.entries()) {
      const modelSlug = option.slug.trim();
      if (modelSlug.length === 0) continue;
      const key = candidateKey(provider, modelSlug);
      if (seen.has(key)) continue;
      seen.add(key);

      const localIdentity = localIdentityForOption(option);
      // Local models run only in Local chat, never inside another provider's agent.
      if (localIdentity && provider !== "localChat") continue;
      const slugProvider = normalized(modelSlug.split("/", 1)[0] ?? "");
      candidates.push({
        provider,
        modelSlug,
        providerRank,
        catalogRank,
        locality: localIdentity ? "local" : "remote",
        upstreamProviderId:
          option.upstreamProviderId?.trim() || (provider === "opencode" ? slugProvider : null),
        localIdentity,
        reported:
          reportedSlugs.size === 0 ||
          option.isCustom === true ||
          reportedSlugs.has(normalized(modelSlug)),
      });
    }
  }

  const installedModels = excluded.has("localChat")
    ? []
    : (input.localModels?.installedModels ?? []);
  for (const [installedRank, model] of installedModels.entries()) {
    const modelId = model.modelId.trim();
    if (modelId.length === 0) continue;
    const modelSlug = `${model.runtime}/${modelId}`;
    const key = candidateKey("localChat", modelSlug);
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      provider: "localChat",
      modelSlug,
      providerRank: PROVIDER_PRIORITY.indexOf("localChat"),
      catalogRank: Number.MAX_SAFE_INTEGER - installedModels.length + installedRank,
      locality: "local",
      upstreamProviderId: model.runtime,
      localIdentity: { runtime: model.runtime, modelId },
      reported: true,
    });
  }

  return candidates;
}

function compareCandidates(left: Candidate, right: Candidate): number {
  return (
    left.providerRank - right.providerRank ||
    left.catalogRank - right.catalogRank ||
    compareText(normalized(left.modelSlug), normalized(right.modelSlug))
  );
}

function providerIsReady(
  provider: ProviderKind,
  statuses: ReadonlyArray<ServerProviderStatus>,
): boolean {
  return isProviderUsable(statuses.find((status) => status.provider === provider));
}

// Providers that cannot stand in for OpenCode at launch: OpenCode itself, Local (not remote), and
// Pi and DJL Cloud, which have no models on the new-chat screen until they are chosen.
const PROVIDERS_NOT_PICKABLE_AT_LAUNCH: ReadonlySet<ProviderKind> = new Set([
  "opencode",
  "localChat",
  "pi",
  "djlCloud",
]);

/**
 * True when OpenCode is ready and no other remote provider the automatic default can pick at launch
 * is, so the default needs OpenCode's catalog. Local, Pi and DJL Cloud do not count.
 */
export function isOpenCodeTheOnlyReadyRemoteProvider(
  statuses: ReadonlyArray<ServerProviderStatus>,
): boolean {
  return (
    providerIsReady("opencode", statuses) &&
    !PROVIDER_PRIORITY.some(
      (provider) =>
        !PROVIDERS_NOT_PICKABLE_AT_LAUNCH.has(provider) && providerIsReady(provider, statuses),
    )
  );
}

function remoteCandidateIsReady(
  candidate: Candidate,
  input: ZeroConfigModelSelectionInput,
): boolean {
  if (!providerIsReady(candidate.provider, input.providerStatuses)) return false;
  if (candidate.provider !== "opencode") return true;

  const upstreamProviderId = candidate.upstreamProviderId
    ? normalized(candidate.upstreamProviderId)
    : null;
  return (
    upstreamProviderId !== null &&
    (input.openCodeProviders ?? []).some(
      (provider) => provider.connected && normalized(provider.id) === upstreamProviderId,
    )
  );
}

function localModelIsInstalled(
  candidate: Candidate,
  localModels: ZeroConfigLocalModelsState | null | undefined,
): boolean {
  const identity = candidate.localIdentity;
  const runtime = identity?.runtime;
  const modelId = identity?.modelId;
  if (!runtime || !modelId) return false;
  return (localModels?.installedModels ?? []).some(
    (model) => model.runtime === runtime && normalized(model.modelId) === normalized(modelId),
  );
}

function localRuntimeIsReady(
  candidate: Candidate,
  localModels: ZeroConfigLocalModelsState | null | undefined,
): boolean {
  const runtime = candidate.localIdentity?.runtime;
  if (!runtime) return false;
  return (
    localModels?.runtimes.some(
      (status) => status.runtime === runtime && status.state === "running",
    ) === true
  );
}

function localCandidateIsReady(
  candidate: Candidate,
  input: ZeroConfigModelSelectionInput,
): boolean {
  return (
    providerIsReady(candidate.provider, input.providerStatuses) &&
    localModelIsInstalled(candidate, input.localModels) &&
    localRuntimeIsReady(candidate, input.localModels)
  );
}

function candidateIsReady(candidate: Candidate, input: ZeroConfigModelSelectionInput): boolean {
  return candidate.locality === "local"
    ? localCandidateIsReady(candidate, input)
    : remoteCandidateIsReady(candidate, input);
}

function noModelReason(
  candidates: ReadonlyArray<Candidate>,
  input: ZeroConfigModelSelectionInput,
): ZeroConfigNoModelReason {
  if (candidates.length === 0) return "catalog-empty";

  const localCandidates = candidates.filter((candidate) => candidate.locality === "local");
  const installedLocalCandidates = localCandidates.filter((candidate) =>
    localModelIsInstalled(candidate, input.localModels),
  );
  if (
    installedLocalCandidates.some((candidate) => !localRuntimeIsReady(candidate, input.localModels))
  ) {
    return "local-runtime-not-ready";
  }

  const remoteCandidates = candidates.filter((candidate) => candidate.locality === "remote");
  if (remoteCandidates.length > 0) return "no-connected-remote-model";
  if (localCandidates.length > 0 && installedLocalCandidates.length === 0) {
    return "local-model-not-installed";
  }
  return "no-usable-model";
}

/**
 * Selects a zero-configuration model without treating catalog presence as availability.
 * Priority is: healthy current selection, connected remote model, then an installed and running
 * local model in Local chat. Ties use the fixed provider order above and the upstream catalog order.
 */
export function selectZeroConfigModel(
  input: ZeroConfigModelSelectionInput,
): ZeroConfigModelSelectionResult {
  const candidates = buildCandidates(input);
  const currentSelection = input.currentSelection;

  if (currentSelection) {
    const currentCandidate = candidates.find(
      (candidate) =>
        candidate.provider === currentSelection.provider &&
        normalized(candidate.modelSlug) === normalized(currentSelection.modelSlug),
    );
    if (currentCandidate && candidateIsReady(currentCandidate, input)) {
      return {
        kind: "selected",
        provider: currentCandidate.provider,
        modelSlug: currentCandidate.modelSlug,
        source: "current",
      };
    }
  }

  // A thread or project model stays even when the provider didn't list it (Codex hides some models
  // it accepts); only the automatic fallback is limited to what the account reported.
  const remoteCandidate = candidates
    .filter(
      (candidate) =>
        candidate.locality === "remote" &&
        candidate.reported &&
        remoteCandidateIsReady(candidate, input),
    )
    .toSorted(compareCandidates)[0];
  if (remoteCandidate) {
    return {
      kind: "selected",
      provider: remoteCandidate.provider,
      modelSlug: remoteCandidate.modelSlug,
      source: "remote",
    };
  }

  const localCandidate = candidates
    .filter(
      (candidate) => candidate.locality === "local" && localCandidateIsReady(candidate, input),
    )
    .toSorted(compareCandidates)[0];
  if (localCandidate) {
    return {
      kind: "selected",
      provider: localCandidate.provider,
      modelSlug: localCandidate.modelSlug,
      source: "local",
    };
  }

  return { kind: "no-model", reason: noModelReason(candidates, input) };
}

export type ZeroConfigReportedModelsState =
  | "not-needed"
  | "request"
  | "wait"
  | "listed"
  | "unavailable";

/**
 * Whether a new chat's automatic pick still needs the provider's own model list. Codex is asked
 * only when the pick falls back to its catalog. An empty list fetched before the request (e.g.
 * before sign-in) is not an answer; an error or an empty answer means the list is unavailable.
 */
export function resolveZeroConfigReportedModels(input: {
  readonly needed: boolean;
  readonly requestedAt: number | null;
  readonly fetching: boolean;
  readonly modelCount: number;
  readonly dataUpdatedAt: number;
  readonly errorUpdatedAt: number;
}): ZeroConfigReportedModelsState {
  if (!input.needed) return "not-needed";
  if (input.modelCount > 0) return "listed";
  if (input.requestedAt === null) return "request";
  if (input.fetching) return "wait";
  return Math.max(input.dataUpdatedAt, input.errorUpdatedAt) >= input.requestedAt
    ? "unavailable"
    : "wait";
}

/**
 * Earlier builds saved GPT-6 Astra, which a ChatGPT-login Codex rejects, as the automatic default.
 * Once Codex lists its models without it, the saved default moves to Codex's first model.
 */
export function replacementForUnavailableCodexDefault(input: {
  readonly model: string;
  readonly isCustom: boolean;
  readonly reportedSlugs: ReadonlyArray<string>;
}): string | null {
  if (input.isCustom || normalized(input.model) !== "gpt-6-astra") return null;
  if (input.reportedSlugs.some((slug) => normalized(slug) === "gpt-6-astra")) return null;
  return input.reportedSlugs[0] ?? null;
}
