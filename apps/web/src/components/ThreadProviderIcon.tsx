import { PROVIDER_DISPLAY_NAMES, type ProviderKind, type ThreadId } from "@djl/contracts";
import { useComposerDraftStore } from "../composerDraftStore";
import { ProviderIcon } from "./ProviderIcon";
import { StackedProviderIcon } from "./StackedProviderIcon";

function providerLabel(provider: ProviderKind): string {
  return provider === "opencode"
    ? "OpenCode"
    : provider === "claudeAgent"
      ? "Claude Code"
      : PROVIDER_DISPLAY_NAMES[provider];
}

export function ThreadProviderIcon({
  threadId,
  provider,
  previousProvider,
  isDraft = false,
  ringClassName,
}: {
  threadId: ThreadId;
  /** The provider the chat runs on now (its model selection). */
  provider: ProviderKind;
  /** The provider the chat switched from in place, shown behind the current one. */
  previousProvider?: ProviderKind | null | undefined;
  isDraft?: boolean;
  ringClassName?: string;
}) {
  const draftProvider = useComposerDraftStore((store) =>
    isDraft ? store.draftsByThreadId[threadId]?.activeProvider : null,
  );
  const effectiveProvider = draftProvider ?? provider;
  const label = providerLabel(effectiveProvider);
  const stackedPrevious =
    previousProvider && previousProvider !== effectiveProvider ? previousProvider : null;
  return (
    <span
      role="img"
      aria-label={label}
      title={stackedPrevious ? `${providerLabel(stackedPrevious)} → ${label}` : label}
      className="inline-flex h-3.5 shrink-0 items-center justify-center"
    >
      {stackedPrevious ? (
        <StackedProviderIcon
          current={effectiveProvider}
          previous={stackedPrevious}
          {...(ringClassName ? { ringClassName } : {})}
        />
      ) : (
        <ProviderIcon provider={effectiveProvider} className="size-3.5" />
      )}
    </span>
  );
}
