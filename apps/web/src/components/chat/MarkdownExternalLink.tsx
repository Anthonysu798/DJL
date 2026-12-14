// FILE: MarkdownExternalLink.tsx
// Purpose: A web link in a chat reply. A click opens it in the thread's in-app browser
//          (⌘/Ctrl-click or middle-click still go to the system browser); hovering shows a
//          small card with the site, the full address, Open, and Open in your browser.
// Layer: Chat markdown UI
// Exports: MarkdownExternalLink

import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { CentralIcon } from "~/lib/central-icons";
import { openExternalLink } from "~/lib/linkChips";
import { useWorkspaceFileOpener } from "~/lib/workspaceFileOpener";
import { LinkChipIcon } from "../LinkChipIcon";
import { Button } from "../ui/button";
import { PreviewCard, PreviewCardPopup, PreviewCardTrigger } from "../ui/preview-card";

function siteOf(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}

export function MarkdownExternalLink(
  props: Omit<ComponentProps<"a">, "href" | "children"> & {
    href: string;
    iconClassName: string;
    children: ReactNode;
  },
) {
  const { href, iconClassName, children, ...anchorProps } = props;
  const { t } = useTranslation("chat");
  const opener = useWorkspaceFileOpener();
  const openInApp = opener?.openUrl;

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!openInApp || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    if (openInApp(href)) event.preventDefault();
  };

  return (
    <PreviewCard>
      <PreviewCardTrigger
        delay={350}
        closeDelay={150}
        render={
          <a
            {...anchorProps}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClick}
          />
        }
      >
        <LinkChipIcon url={href} className={iconClassName} />
        {children}
      </PreviewCardTrigger>
      <PreviewCardPopup side="top" align="start" sideOffset={6} className="w-72 p-3">
        <div className="flex items-center gap-2">
          <LinkChipIcon url={href} className="size-4 shrink-0" />
          <span className="min-w-0 truncate text-[13px] font-medium">{siteOf(href)}</span>
        </div>
        <p className="mt-1 truncate text-[12px] text-muted-foreground" title={href}>
          {href}
        </p>
        <div className="mt-3 flex items-center gap-1.5">
          {openInApp ? (
            <Button size="xs" onClick={() => openInApp(href) || openExternalLink(href)}>
              {t("linkCard.open")}
            </Button>
          ) : null}
          <Button
            size="xs"
            variant={openInApp ? "ghost" : "default"}
            className="gap-1"
            onClick={() => openExternalLink(href)}
          >
            <CentralIcon name="arrow-up-right" className="size-3.5" />
            {t("linkCard.openExternal")}
          </Button>
        </div>
      </PreviewCardPopup>
    </PreviewCard>
  );
}
