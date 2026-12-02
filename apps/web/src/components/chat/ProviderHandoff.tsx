// FILE: ProviderHandoff.tsx
// Purpose: The in-thread provider switch in the chat: the "from → to" label shared by the
//          composer's pending notice and the transcript divider at the switch point.
// Layer: Chat presentation
// Exports: formatModelSelectionLabel, ProviderHandoffLabel, ProviderSwitchPendingNotice,
//          ProviderHandoffDivider

import { PROVIDER_DISPLAY_NAMES, type ModelSelection, type ProviderKind } from "@djl/contracts";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { ArrowRightIcon, HandoffIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { ProviderModelOption } from "../../providerModelOptions";
import type { ProviderHandoffMarker } from "../../session-logic";
import { ProviderIcon } from "../ProviderIcon";
import { ComposerStackedPanel } from "./ComposerStackedPanel";
import {
  ComposerStackedPanelRow,
  ComposerStackedPanelRowMain,
} from "./ComposerStackedPanelContent";
import { COMPOSER_STACKED_PANEL_ICON_CLASS_NAME } from "./composerStackedPanelStyles";
import { getComposerTraitSelection } from "./composerTraits";
import { resolveSelectedModelLabel } from "./ProviderModelPicker";
import { ReviewChangesButton } from "./ReviewChangesButton";

type ModelOptionsByProvider = Partial<Record<ProviderKind, ReadonlyArray<ProviderModelOption>>>;

/** Model display name plus the reasoning effort label, as the composer's picker shows them. */
export function formatModelSelectionLabel(
  selection: ModelSelection,
  modelOptionsByProvider?: ModelOptionsByProvider,
): { provider: ProviderKind; model: string; effort: string | null } {
  const model = resolveSelectedModelLabel({
    provider: selection.provider,
    model: selection.model,
    options: modelOptionsByProvider?.[selection.provider] ?? [],
  });
  const traits = getComposerTraitSelection(
    selection.provider,
    selection.model,
    "",
    selection.options as Parameters<typeof getComposerTraitSelection>[3],
  );
  const effort = traits.effort
    ? (traits.effortLevels.find((level) => level.value === traits.effort)?.label ?? traits.effort)
    : null;
  return { provider: selection.provider, model, effort };
}

function SelectionLabel(props: {
  selection: ModelSelection;
  withEffort: boolean;
  modelOptionsByProvider?: ModelOptionsByProvider | undefined;
}) {
  const label = formatModelSelectionLabel(props.selection, props.modelOptionsByProvider);
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <ProviderIcon
        provider={label.provider}
        className="size-3.5 shrink-0"
        aria-label={PROVIDER_DISPLAY_NAMES[label.provider]}
      />
      <span className="truncate font-medium text-foreground/85">
        {label.model}
        {props.withEffort && label.effort ? ` ${label.effort}` : ""}
      </span>
    </span>
  );
}

/** "[icon] GPT-6.2 Sol → [icon] Claude Opus 5 High": the effort shows on the target only. */
export function ProviderHandoffLabel(props: {
  from: ModelSelection;
  to: ModelSelection;
  modelOptionsByProvider?: ModelOptionsByProvider | undefined;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", props.className)}>
      <SelectionLabel
        selection={props.from}
        withEffort={false}
        modelOptionsByProvider={props.modelOptionsByProvider}
      />
      <ArrowRightIcon aria-hidden="true" className="size-3 shrink-0 opacity-50" />
      <SelectionLabel
        selection={props.to}
        withEffort
        modelOptionsByProvider={props.modelOptionsByProvider}
      />
    </span>
  );
}

function describeSwitch(
  from: ModelSelection,
  to: ModelSelection,
  modelOptionsByProvider: ModelOptionsByProvider | undefined,
) {
  const fromLabel = formatModelSelectionLabel(from, modelOptionsByProvider);
  const toLabel = formatModelSelectionLabel(to, modelOptionsByProvider);
  return {
    from: fromLabel.model,
    to: [toLabel.model, toLabel.effort].filter(Boolean).join(" "),
  };
}

/** Stacked above the composer while a provider switch waits for the next message. */
export const ProviderSwitchPendingNotice = memo(function ProviderSwitchPendingNotice(props: {
  from: ModelSelection;
  to: ModelSelection;
  modelOptionsByProvider?: ModelOptionsByProvider | undefined;
  onKeep: () => void;
  attachedToPrevious?: boolean;
}) {
  const { t } = useTranslation("chat");
  const names = describeSwitch(props.from, props.to, props.modelOptionsByProvider);
  return (
    <ComposerStackedPanel attachedToPrevious={props.attachedToPrevious ?? false}>
      <ComposerStackedPanelRow
        data-slot="provider-switch-pending"
        role="status"
        aria-label={t("providerHandoff.ariaLabel", names)}
      >
        <ComposerStackedPanelRowMain className="flex-wrap gap-x-2 gap-y-1">
          <ProviderHandoffLabel
            from={props.from}
            to={props.to}
            modelOptionsByProvider={props.modelOptionsByProvider}
          />
          <span aria-hidden="true" className="text-muted-foreground/50">
            ·
          </span>
          <span className="min-w-0 truncate text-muted-foreground/80">
            {t("providerHandoff.pending")}
          </span>
        </ComposerStackedPanelRowMain>
        <ReviewChangesButton
          label={t("providerHandoff.keep", {
            provider: PROVIDER_DISPLAY_NAMES[props.from.provider],
          })}
          onClick={props.onKeep}
        />
      </ComposerStackedPanelRow>
    </ComposerStackedPanel>
  );
});

/** Transcript divider where the chat moved to another provider. */
export const ProviderHandoffDivider = memo(function ProviderHandoffDivider(props: {
  handoff: ProviderHandoffMarker;
  modelOptionsByProvider?: ModelOptionsByProvider | undefined;
}) {
  const { t } = useTranslation("chat");
  const names = describeSwitch(props.handoff.from, props.handoff.to, props.modelOptionsByProvider);
  return (
    <div
      role="separator"
      aria-label={t("providerHandoff.ariaLabel", names)}
      data-slot="provider-handoff-divider"
      className="flex items-center gap-3 py-1 text-[12px] text-muted-foreground"
    >
      <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-border" />
      <span className="inline-flex min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span className="inline-flex shrink-0 items-center gap-1">
          <HandoffIcon aria-hidden="true" className={COMPOSER_STACKED_PANEL_ICON_CLASS_NAME} />
          {t("providerHandoff.divider")}
        </span>
        <ProviderHandoffLabel
          from={props.handoff.from}
          to={props.handoff.to}
          modelOptionsByProvider={props.modelOptionsByProvider}
        />
      </span>
      <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-border" />
    </div>
  );
});
