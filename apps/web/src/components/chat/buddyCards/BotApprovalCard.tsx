// FILE: BotApprovalCard.tsx
// Purpose: A draft a buddy wants to send (`djl_request_approval`), right in its chat: what it is,
//          who it goes to, the exact text, and Approve and send / Edit / Skip. Once decided, the
//          card says what happened and shows the text that went out.
// Layer: Chat transcript UI

import type { BotApprovalId, BotApprovalKind } from "@djl/contracts";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";

import { toastManager } from "~/components/ui/toast";
import {
  MegaphoneIcon,
  MessageCircleIcon,
  PencilIcon,
  SendIcon,
  FileIcon,
  CircleQuestionIcon,
} from "~/lib/icons";
import { useBotApprovals, useResolveBotApproval } from "~/lib/botsReactQuery";
import { cn } from "~/lib/utils";

import {
  BuddyCardActions,
  BuddyCardFrame,
  BuddyCardHeader,
  BuddyPillButton,
  BuddyStatusPill,
} from "./primitives";

const KIND_ICON: Record<BotApprovalKind, typeof SendIcon> = {
  email: SendIcon,
  post: MegaphoneIcon,
  message: MessageCircleIcon,
  invoice: FileIcon,
  other: CircleQuestionIcon,
};

export const BotApprovalCard = memo(function BotApprovalCard(props: {
  readonly approvalId: string;
}) {
  const { t } = useTranslation("shell");
  const approval = useBotApprovals().find((entry) => entry.id === props.approvalId) ?? null;
  const resolve = useResolveBotApproval();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!approval) return null;
  const Icon = KIND_ICON[approval.kind];
  const pending = approval.status === "pending";
  const text = pending ? (draft ?? approval.body) : (approval.finalBody ?? approval.body);
  const long = text.length > 280 || text.split("\n").length > 4;

  const act = async (action: "approve" | "skip") => {
    setBusy(true);
    try {
      await resolve({
        id: approval.id as BotApprovalId,
        action,
        ...(action === "approve" && draft !== null && draft !== approval.body
          ? { body: draft }
          : {}),
      });
      setEditing(false);
    } catch {
      toastManager.add({ type: "error", title: t("bots.approvals.failed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <BuddyCardFrame testId="bot-approval-card" state={approval.status}>
      <BuddyCardHeader
        picture={
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[var(--color-background-elevated-secondary)] text-muted-foreground">
            <Icon className="size-4" />
          </span>
        }
        title={approval.title}
        meta={
          <>
            <span>{t(`bots.approvals.kind.${approval.kind}`)}</span>
            {approval.recipient ? (
              <span className="truncate">
                {t("bots.approvals.to", { recipient: approval.recipient })}
              </span>
            ) : null}
          </>
        }
        status={
          pending ? (
            <BuddyStatusPill tone="attention">{t("bots.approvalCard.waiting")}</BuddyStatusPill>
          ) : approval.status === "approved" ? (
            <BuddyStatusPill tone="success">{t("bots.approvalCard.approved")}</BuddyStatusPill>
          ) : (
            <BuddyStatusPill tone="neutral">{t("bots.approvalCard.skipped")}</BuddyStatusPill>
          )
        }
      />

      {editing && pending ? (
        <textarea
          aria-label={t("bots.approvals.bodyLabel")}
          value={text}
          onChange={(event) => setDraft(event.target.value)}
          rows={Math.min(12, Math.max(4, text.split("\n").length + 1))}
          className="w-full resize-y rounded-[10px] border border-[color:var(--color-border)] bg-[var(--color-background-surface)] px-3 py-2.5 text-[13px] leading-5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/50"
          style={{ fontFamily: "var(--font-ui-family)" }}
        />
      ) : (
        <div className="rounded-[10px] bg-[var(--color-background-elevated-secondary)] px-3 py-2.5">
          <p
            className={cn(
              "text-[13px] leading-5 whitespace-pre-wrap text-foreground/90",
              !expanded && long && "line-clamp-4",
              !pending && "text-muted-foreground",
            )}
          >
            {text}
          </p>
          {long ? (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              className="mt-1 text-[12px] font-medium text-muted-foreground hover:text-foreground"
            >
              {expanded ? t("bots.approvalCard.showLess") : t("bots.approvalCard.showAll")}
            </button>
          ) : null}
        </div>
      )}

      {pending ? (
        <BuddyCardActions>
          <BuddyPillButton variant="primary" disabled={busy} onClick={() => void act("approve")}>
            <SendIcon />
            {t("bots.approvalCard.approve")}
          </BuddyPillButton>
          <BuddyPillButton
            variant="secondary"
            disabled={busy}
            aria-pressed={editing}
            onClick={() => setEditing((open) => !open)}
          >
            <PencilIcon />
            {editing ? t("bots.approvalCard.doneEditing") : t("bots.approvalCard.edit")}
          </BuddyPillButton>
          <BuddyPillButton variant="quiet" disabled={busy} onClick={() => void act("skip")}>
            {t("bots.approvals.skip")}
          </BuddyPillButton>
        </BuddyCardActions>
      ) : null}
    </BuddyCardFrame>
  );
});
