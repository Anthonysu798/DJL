import type { ProviderKind } from "@djl/contracts";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CentralIcon } from "~/lib/central-icons";
import { DesktopWorkspaceTabs } from "./DesktopWorkspaceTabs";
import { SidebarLeadingControls } from "./SidebarHeaderNavigationControls";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";

export type DesktopRailItem = {
  label: string;
  icon: string;
  /** Short tag shown on the icon, such as Beta. */
  badge?: string;
  active?: boolean;
  onboardingTarget?: string;
  onClick: () => void;
};

function DesktopRailButton({ item }: { item: DesktopRailItem }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="djl-desktop-rail-button relative"
            aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
            data-onboarding-target={item.onboardingTarget}
            onClick={item.onClick}
          />
        }
      >
        <CentralIcon name={item.icon} className="size-5" />
        {item.badge ? (
          <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-primary px-1 text-[8px] leading-3 font-semibold text-primary-foreground">
            {item.badge}
          </span>
        ) : null}
      </TooltipTrigger>
      <TooltipPopup side="right">
        {item.badge ? `${item.label} · ${item.badge}` : item.label}
      </TooltipPopup>
    </Tooltip>
  );
}

export function DesktopShellChrome(props: {
  title: string;
  /** The active chat's provider once a message was sent; its logo replaces the chat icon. */
  titleProvider?: ProviderKind | null;
  /** The provider the active chat switched from in place; stacked behind its logo. */
  titlePreviousProvider?: ProviderKind | null;
  /** The active route is an unsent draft chat, which gets no tab. */
  titleIsDraft?: boolean;
  /** The active route is a chat; route pages (Settings, Plugins, ...) never open a tab. */
  titleOpensTab: boolean;
  items: DesktopRailItem[];
  /** Pinned to the bottom of the rail, between usage and the account button. */
  bottomItems?: DesktopRailItem[];
  onNewChat: () => void;
  newChatLabel: string;
  account: ReactNode;
  usage: ReactNode;
  update: ReactNode;
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTarget(document.getElementById("djl-desktop-chrome"));
  }, []);
  // Frosted sidebars establish a fixed-position containing block. Keep the
  // window chrome beside the sidebar so theme changes cannot move it.
  if (!target) return null;
  return createPortal(
    <>
      <div className="djl-desktop-topbar drag-region">
        <div className="djl-desktop-window-navigation no-drag">
          <SidebarLeadingControls />
        </div>
        <DesktopWorkspaceTabs
          title={props.title}
          provider={props.titleProvider ?? null}
          previousProvider={props.titlePreviousProvider ?? null}
          isDraft={props.titleIsDraft ?? false}
          opensTab={props.titleOpensTab}
          onNewChat={props.onNewChat}
          newChatLabel={props.newChatLabel}
        />
        <div id="djl-desktop-toolbar" className="djl-desktop-toolbar no-drag" />
      </div>
      <nav className="djl-desktop-rail no-drag" aria-label="DJL">
        <div className="flex flex-col items-center gap-1.5">
          {props.items.map((item) => (
            <DesktopRailButton key={item.label} item={item} />
          ))}
        </div>
        <div className="mt-auto flex flex-col items-center gap-1.5 pb-3">
          {props.update}
          {props.usage}
          {props.bottomItems?.map((item) => (
            <DesktopRailButton key={item.label} item={item} />
          ))}
          {props.account}
        </div>
      </nav>
    </>,
    target,
  );
}
