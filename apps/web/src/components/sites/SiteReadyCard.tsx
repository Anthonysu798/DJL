// FILE: SiteReadyCard.tsx
// Purpose: Transcript card the Website tool leaves when a site is built and checked. Shows
//          what will be published and opens the Publish dialog; nothing goes online without it.
// Layer: Chat transcript UI

import type { ThreadId } from "@djl/contracts";
import { createContext, memo, useContext, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  BuddyCardActions,
  BuddyCardFrame,
  BuddyCardHeader,
  BuddyPillButton,
  BuddyStatusPill,
} from "~/components/chat/buddyCards/primitives";
import { ExternalLinkIcon, RocketIcon } from "~/lib/icons";
import { openExternalLink } from "~/lib/linkChips";
import type { WorkLogSiteReady } from "~/session-logic";

import { PublishSiteDialog } from "./PublishSiteDialog";

/** The chat whose transcript is showing; the card publishes that chat's project. */
export const SiteThreadContext = createContext<ThreadId | null>(null);

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const SiteReadyCard = memo(function SiteReadyCard({
  site,
  textFontSizePx,
  metaFontSizePx,
}: {
  readonly site: WorkLogSiteReady;
  readonly textFontSizePx?: number;
  readonly metaFontSizePx?: number;
}) {
  const { t } = useTranslation("chat");
  const threadId = useContext(SiteThreadContext);
  const [open, setOpen] = useState(false);
  const address = site.linkedSiteUrl?.replace(/^https:\/\//, "") ?? null;
  return (
    <BuddyCardFrame testId="site-ready-card">
      <BuddyCardHeader
        picture={
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[var(--color-background-elevated-secondary)] text-muted-foreground">
            <RocketIcon className="size-4" aria-hidden />
          </span>
        }
        title={
          <span style={textFontSizePx ? { fontSize: `${textFontSizePx}px` } : undefined}>
            {address ? t("sites.cardUpdateTitle", { address }) : t("sites.cardTitle")}
          </span>
        }
        meta={
          <span
            className="tabular-nums"
            style={metaFontSizePx ? { fontSize: `${metaFontSizePx}px` } : undefined}
          >
            {t("sites.cardMeta", { count: site.fileCount, size: formatBytes(site.bytes) })}
          </span>
        }
        status={<BuddyStatusPill tone="success">{t("sites.cardReady")}</BuddyStatusPill>}
      />
      {threadId ? (
        <BuddyCardActions>
          <BuddyPillButton variant="primary" onClick={() => setOpen(true)}>
            <RocketIcon />
            {address ? t("sites.republish") : t("sites.publish")}
          </BuddyPillButton>
          {site.linkedSiteUrl ? (
            <BuddyPillButton
              variant="secondary"
              onClick={() => openExternalLink(site.linkedSiteUrl!)}
            >
              <ExternalLinkIcon />
              {t("sites.openSite")}
            </BuddyPillButton>
          ) : null}
          <PublishSiteDialog threadId={threadId} open={open} onOpenChange={setOpen} />
        </BuddyCardActions>
      ) : null}
    </BuddyCardFrame>
  );
});
