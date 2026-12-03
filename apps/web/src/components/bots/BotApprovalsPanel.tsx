// FILE: BotApprovalsPanel.tsx
// Purpose: The Bots page's "Needs you" tab: a card per draft a bot asked to send, post or pay
//          (`djl_request_approval`), with the text editable in place and Approve / Skip, then a
//          short list of recently answered drafts.
// Layer: UI component

import type { Bot, BotApproval } from "@djl/contracts";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { toastManager } from "~/components/ui/toast";
import { useResolveBotApproval } from "~/lib/botsReactQuery";
import { cn } from "~/lib/utils";

import { BotAvatarTile } from "./BotAvatarTile";

const CARD_CLASS_NAME = "rounded-[14px] border border-[color:var(--color-border-light)]";

function ApprovalCard(props: { readonly approval: BotApproval; readonly bot: Bot | undefined }) {
  const { t } = useTranslation("shell");
  const { approval, bot } = props;
  const resolve = useResolveBotApproval();
  const [body, setBody] = useState(approval.body);
  const [busy, setBusy] = useState(false);
  const edited = body.trim() !== approval.body;

  const answer = async (action: "approve" | "skip") => {
    setBusy(true);
    try {
      // The edited text goes only when it changed; an empty edit approves nothing.
      await resolve({
        id: approval.id,
        action,
        ...(action === "approve" && edited ? { body: body.trim() } : {}),
      });
    } catch (error) {
      toastManager.add({
        type: "error",
        title: t("bots.approvals.failed"),
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      aria-label={approval.title}
      data-testid="bot-approval"
      className={cn(CARD_CLASS_NAME, "flex flex-col gap-3 p-4")}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {bot ? <BotAvatarTile avatar={bot.avatar} size="sm" /> : null}
        <span className="truncate text-[13px] font-medium">
          {bot?.name ?? t("bots.approvals.aBot")}
        </span>
        <span className="shrink-0 rounded-full border border-[color:var(--color-border-light)] px-2 py-0.5 text-[11px] leading-4 text-muted-foreground">
          {t(`bots.approvals.kind.${approval.kind}`)}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[14px] leading-5 font-semibold">{approval.title}</span>
        {approval.recipient ? (
          <span className="truncate text-[12px] leading-4 text-muted-foreground">
            {t("bots.approvals.to", { recipient: approval.recipient })}
          </span>
        ) : null}
      </div>
      <Textarea
        aria-label={t("bots.approvals.bodyLabel")}
        value={body}
        disabled={busy}
        className="max-h-80 overflow-y-auto"
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="flex items-center justify-end gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void answer("skip")}>
          {t("bots.approvals.skip")}
        </Button>
        <Button
          size="sm"
          disabled={busy || body.trim().length === 0}
          onClick={() => void answer("approve")}
        >
          {t("bots.approvals.approve")}
        </Button>
      </div>
    </article>
  );
}

export function BotApprovalsPanel(props: {
  readonly approvals: readonly BotApproval[];
  readonly bots: readonly Bot[];
}) {
  const { t } = useTranslation("shell");
  const botById = new Map(props.bots.map((bot) => [bot.id, bot]));
  const pending = props.approvals.filter((approval) => approval.status === "pending");
  const answered = props.approvals.filter((approval) => approval.status !== "pending");
  return (
    <div className="flex flex-col gap-6">
      {pending.length === 0 ? (
        <div className="flex flex-col gap-1 rounded-[14px] border border-dashed border-[color:var(--color-border)] px-5 py-4">
          <p className="text-[13px] font-medium">{t("bots.approvals.empty")}</p>
          <p className="text-[12px] leading-snug text-muted-foreground">
            {t("bots.approvals.emptyBody")}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-[12px] leading-snug text-muted-foreground">
            {t("bots.approvals.hint")}
          </p>
          <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pending.map((approval) => (
              <li key={approval.id}>
                <ApprovalCard approval={approval} bot={botById.get(approval.botId)} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {answered.length > 0 ? (
        <section aria-label={t("bots.approvals.recent")} className="flex flex-col gap-2">
          <h2 className="text-[13px] font-medium text-muted-foreground">
            {t("bots.approvals.recent")}
          </h2>
          <ul className="flex flex-col">
            {answered.map((approval) => (
              <li
                key={approval.id}
                className="flex min-w-0 items-center gap-3 border-b border-[color:var(--color-border-light)] py-2 text-[12px] last:border-b-0"
              >
                <span className="min-w-0 flex-1 truncate">{approval.title}</span>
                <span className="shrink-0 text-muted-foreground">
                  {botById.get(approval.botId)?.name ?? t("bots.approvals.aBot")}
                </span>
                <span
                  className={cn(
                    "shrink-0 font-medium",
                    approval.status === "approved" ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {t(
                    approval.status === "approved"
                      ? "bots.approvals.approved"
                      : "bots.approvals.skipped",
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
