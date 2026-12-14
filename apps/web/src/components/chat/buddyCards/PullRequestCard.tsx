// FILE: PullRequestCard.tsx
// Purpose: A pull request the agent opened, as a "Merge it?" card: whether it is ready (checks,
//          conflicts, size), Merge and Open PR, and once merged, Delete branch. Reads GitHub
//          through the person's own `gh` sign-in, live while the pull request is open.
// Layer: Chat transcript UI

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { toastManager } from "~/components/ui/toast";
import { gitPullRequestSnapshotQueryOptions } from "~/lib/gitReactQuery";
import { ExternalLinkIcon, GitBranchIcon, GitMergeIcon, GitPullRequestIcon } from "~/lib/icons";
import { ensureNativeApi } from "~/nativeApi";
import type { WorkLogPullRequest } from "~/session-logic";

import { AgentStateOrb } from "../AgentStateOrb";
import {
  type BuddyCardTone,
  type BuddyCheckState,
  BuddyCardActions,
  BuddyCardFrame,
  BuddyCardHeader,
  BuddyCheckRow,
  BuddyPillButton,
  BuddyStatusPill,
} from "./primitives";
import { useBuddyTimeline } from "./timelineContext";

function openUrl(url: string) {
  const api = ensureNativeApi();
  void api.shell.openExternal(url);
}

export const PullRequestCard = memo(function PullRequestCard(props: {
  readonly pullRequest: WorkLogPullRequest;
  readonly cwd: string | null | undefined;
}) {
  const { t } = useTranslation("chat");
  const { agentColor } = useBuddyTimeline();
  const queryClient = useQueryClient();
  const cwd = props.cwd ?? null;
  const snapshotOptions = gitPullRequestSnapshotQueryOptions({
    cwd,
    reference: props.pullRequest.url,
  });
  const snapshot = useQuery(snapshotOptions);
  const refresh = () => queryClient.invalidateQueries({ queryKey: snapshotOptions.queryKey });

  const merge = useMutation({
    mutationFn: () =>
      ensureNativeApi().git.mergePullRequest({
        cwd: cwd!,
        reference: props.pullRequest.url,
        method: "squash",
      }),
    onSettled: refresh,
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: t("buddyCards.pr.mergeFailed"),
        description: error instanceof Error ? error.message : undefined,
      }),
  });
  const deleteBranch = useMutation({
    mutationFn: () =>
      ensureNativeApi().git.deletePullRequestBranch({
        cwd: cwd!,
        reference: props.pullRequest.url,
      }),
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: t("buddyCards.pr.deleteFailed"),
        description: error instanceof Error ? error.message : undefined,
      }),
  });

  const pr = snapshot.data?.pullRequest ?? null;
  const checks = snapshot.data?.checks ?? [];
  const failing = checks.filter((check) => ["failure", "cancelled"].includes(check.status)).length;
  const running = checks.filter((check) => check.status === "pending").length;
  const merged = pr?.state === "merged";
  const closed = pr?.state === "closed";
  const conflicting = pr?.mergeability === "conflicting";
  const ready =
    pr?.state === "open" && !pr.isDraft && !conflicting && failing === 0 && running === 0;

  const [tone, status]: [BuddyCardTone, string] = !pr
    ? ["neutral", t("buddyCards.pr.loading")]
    : merged
      ? ["success", t("buddyCards.pr.merged")]
      : closed
        ? ["neutral", t("buddyCards.pr.closed")]
        : pr.isDraft
          ? ["neutral", t("buddyCards.pr.draft")]
          : conflicting
            ? ["danger", t("buddyCards.pr.conflicts")]
            : failing > 0
              ? ["danger", t("buddyCards.pr.checksFailing")]
              : running > 0
                ? ["working", t("buddyCards.pr.checksRunning")]
                : ["success", t("buddyCards.pr.ready")];

  const checkState: BuddyCheckState = failing > 0 ? "failed" : running > 0 ? "active" : "done";

  return (
    <BuddyCardFrame testId="pull-request-card" state={pr?.state ?? "loading"}>
      <BuddyCardHeader
        picture={
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[var(--color-background-elevated-secondary)] text-muted-foreground">
            {merged ? (
              <GitMergeIcon className="size-4" />
            ) : (
              <GitPullRequestIcon className="size-4" />
            )}
          </span>
        }
        title={
          merged
            ? (pr?.title ?? t("buddyCards.pr.title"))
            : ready
              ? t("buddyCards.pr.mergeIt")
              : (pr?.title ?? t("buddyCards.pr.title"))
        }
        meta={
          <>
            <span className="tabular-nums">#{props.pullRequest.number}</span>
            <span className="truncate">{ready && pr ? pr.title : props.pullRequest.repo}</span>
          </>
        }
        status={<BuddyStatusPill tone={tone}>{status}</BuddyStatusPill>}
      />

      {pr && !merged && !closed ? (
        <ul className="flex flex-col gap-2">
          <BuddyCheckRow
            state={checks.length === 0 ? "pending" : checkState}
            activeMark={
              <AgentStateOrb
                activity="working"
                size={16}
                color={agentColor ?? undefined}
                className={agentColor ? undefined : "text-foreground/80"}
              />
            }
          >
            {checks.length === 0
              ? t("buddyCards.pr.noChecks")
              : failing > 0
                ? t("buddyCards.pr.checksFailed", { count: failing })
                : running > 0
                  ? t("buddyCards.pr.checksPending", { count: running })
                  : t("buddyCards.pr.checksGreen")}
          </BuddyCheckRow>
          <BuddyCheckRow state={conflicting ? "failed" : "done"}>
            {conflicting
              ? t("buddyCards.pr.conflictsWith", { branch: pr.baseBranch })
              : t("buddyCards.pr.noConflicts", { branch: pr.baseBranch })}
          </BuddyCheckRow>
          {pr.changedFiles != null ? (
            <BuddyCheckRow state="done">
              <span className="tabular-nums">
                {t("buddyCards.pr.size", {
                  count: pr.changedFiles,
                  additions: pr.additions ?? 0,
                  deletions: pr.deletions ?? 0,
                })}
              </span>
            </BuddyCheckRow>
          ) : null}
        </ul>
      ) : null}

      {snapshot.isError && !pr ? (
        <p className="text-[12px] leading-4 text-muted-foreground">
          {t("buddyCards.pr.unavailable")}
        </p>
      ) : null}

      <BuddyCardActions>
        {pr?.state === "open" ? (
          <BuddyPillButton
            variant="primary"
            disabled={!ready || merge.isPending || !cwd}
            onClick={() => merge.mutate()}
          >
            <GitMergeIcon />
            {merge.isPending ? t("buddyCards.pr.merging") : t("buddyCards.pr.merge")}
          </BuddyPillButton>
        ) : null}
        {merged ? (
          deleteBranch.isSuccess ? (
            <span className="inline-flex h-8 items-center gap-1.5 text-[13px] text-muted-foreground">
              <GitBranchIcon className="size-3.5" />
              {t("buddyCards.pr.branchDeleted", { branch: deleteBranch.data.branch })}
            </span>
          ) : (
            <BuddyPillButton
              variant="secondary"
              disabled={deleteBranch.isPending || !cwd}
              onClick={() => deleteBranch.mutate()}
            >
              <GitBranchIcon />
              {t("buddyCards.pr.deleteBranch")}
            </BuddyPillButton>
          )
        ) : null}
        <BuddyPillButton
          variant={pr?.state === "open" ? "secondary" : "quiet"}
          onClick={() => openUrl(props.pullRequest.url)}
        >
          <ExternalLinkIcon />
          {t("buddyCards.pr.open")}
        </BuddyPillButton>
      </BuddyCardActions>
    </BuddyCardFrame>
  );
});
