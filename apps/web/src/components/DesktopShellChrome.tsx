import type { ProviderKind } from "@djl/contracts";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DesktopWorkspaceTabs } from "./DesktopWorkspaceTabs";
import { SidebarLeadingControls } from "./SidebarHeaderNavigationControls";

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
  onNewChat: () => void;
  newChatLabel: string;
  /** The window's bottom bar, across the sidebar and the content (provider usage). */
  statusBar: ReactNode;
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
      <footer className="djl-desktop-statusbar no-drag" data-onboarding-target="usage">
        {props.statusBar}
      </footer>
    </>,
    target,
  );
}
