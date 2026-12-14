// FILE: RightDock.tsx
// Purpose: Tabbed multi-pane right sidebar shell (browser, diff, terminal, sidechat, git),
//          laid out like Codex's side panel: pill tabs with "+" (a New tab), then a full
//          view button; full view gives the panel the whole chat area.
// Layer: Chat right-dock UI
// Depends on: ui/sidebar primitive, right-dock pane metadata, and a caller-provided pane renderer.

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "~/lib/utils";
import {
  type DockPaneRuntimeMode,
  EMPTY_PANE_ID_SET,
  reconcileKeepMountedPaneIds,
} from "~/lib/dockPaneActivation";
import {
  ChevronRightIcon,
  ExitFullViewIcon,
  FullViewIcon,
  MessageCircleIcon,
  PlusIcon,
  XIcon,
} from "~/lib/icons";
import type { RightDockPane, RightDockThreadState } from "~/rightDockStore.logic";
import { resolveActivePane } from "~/rightDockStore.logic";
import { IconButton } from "../ui/icon-button";
import {
  Sidebar,
  SIDEBAR_OFFCANVAS_MOTION_CLASS,
  SIDEBAR_OFFCANVAS_MOTION_SUPPRESSED_CLASS,
  SidebarProvider,
  SidebarRail,
} from "../ui/sidebar";
import { CHAT_BACKGROUND_CLASS_NAME } from "./composerPickerStyles";
import { CHAT_SURFACE_HEADER_ROW_CLASS_NAME } from "./chatHeaderControls";
import { resolveRightDockPaneIcon, resolveRightDockPaneLabel } from "./rightDockPaneMeta";

interface RightDockProps {
  state: RightDockThreadState;
  minWidth: number;
  defaultWidth: string;
  shouldAcceptWidth: (context: { nextWidth: number; wrapper: HTMLElement }) => boolean;
  paneLabelOverrides?: Record<string, string | undefined>;
  onSelectPane: (paneId: string) => void;
  onClosePane: (paneId: string) => void;
  onOpenChange: (open: boolean) => void;
  /** "+": opens (or focuses) a New tab. */
  onNewTab: () => void;
  /** Full view: the panel takes the whole chat area until it is exited. */
  fullView?: boolean;
  onFullViewChange?: (fullView: boolean) => void;
  /** The chat this panel belongs to; shown as the way back in full view. */
  hostTitle?: string;
  motionKey?: string;
  activePaneRuntimeMode?: DockPaneRuntimeMode;
  renderPane: (
    pane: RightDockPane,
    context: { runtimeMode: DockPaneRuntimeMode; isActive: boolean },
  ) => ReactNode;
}

// Codex-style round header button: 28px, quiet until hovered. Showing and hiding the
// panel lives on the top bar's single toggle, so the panel has no hide button of its own.
const DOCK_ROUND_BUTTON_CLASS =
  "size-7 shrink-0 rounded-full text-muted-foreground hover:bg-[var(--dock-fill)] hover:text-foreground [&_svg]:size-4";

function RightDockTab(props: {
  pane: RightDockPane;
  label: string;
  active: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("chat");
  return (
    <div
      role="tab"
      aria-selected={props.active}
      data-dock-tab={props.pane.kind}
      className={cn(
        "group/dock-tab flex h-7 min-w-[6.5rem] max-w-[14.5rem] flex-1 basis-[14.5rem] items-center rounded-[9px] text-[13px] transition-colors duration-150",
        props.active
          ? "bg-[var(--dock-fill)] text-foreground"
          : "text-muted-foreground hover:bg-[var(--dock-fill-hover)] hover:text-foreground",
      )}
      onAuxClick={(event) => {
        // Middle-click closes a tab, as in a browser.
        if (event.button === 1) {
          event.preventDefault();
          props.onClose();
        }
      }}
    >
      <button
        type="button"
        title={props.label}
        className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-[9px] pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        onClick={props.onSelect}
      >
        {resolveRightDockPaneIcon(props.pane)}
        <span className="min-w-0 truncate">{props.label}</span>
      </button>
      <button
        type="button"
        aria-label={t("panels.closeNamed", { name: props.label })}
        title={t("panels.closeNamed", { name: props.label })}
        className="mr-1 grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground/80 outline-none transition-colors hover:bg-foreground/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        onClick={props.onClose}
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
}

// Persist which keep-mounted panes (e.g. terminals) have been activated so they
// stay in the DOM while another tab is selected, pruned to live panes so closed
// panes drop out and the set never leaks across thread switches. The set is
// reconciled during render on purpose: when a kept pane stops being active it
// must remain in the rendered list on that same render, otherwise it would
// unmount for a frame and lose the very runtime keep-mount is protecting.
function useKeepMountedPaneIds(
  panes: readonly RightDockPane[],
  activePane: RightDockPane | null,
): ReadonlySet<string> {
  const ref = useRef<ReadonlySet<string>>(EMPTY_PANE_ID_SET);
  ref.current = reconcileKeepMountedPaneIds({
    previous: ref.current,
    panes,
    activePaneId: activePane?.id ?? null,
    activePaneKind: activePane?.kind ?? null,
  });
  return ref.current;
}

export function RightDock(props: RightDockProps) {
  const { t } = useTranslation("chat");
  const activePane = resolveActivePane(props.state);
  const activePaneRuntimeMode = props.activePaneRuntimeMode ?? "live";

  const keepMountedPaneIds = useKeepMountedPaneIds(props.state.panes, activePane);
  // The dock must open as an exact 50/50 split of the chat shell. The CSS
  // default can only approximate half (it cannot observe the resizable left
  // sidebar), so on every open we measure the shell row hosting chat + dock and
  // pin the dock width to exactly half of it. Mid-session drags still resize
  // freely; the next open re-centers the split. Full view pins it to the whole
  // row instead (the host hides the chat), and leaving full view re-centers.
  const contentRef = useRef<HTMLDivElement | null>(null);
  const minWidth = props.minWidth;
  const fullView = props.fullView === true && props.state.open;
  useEffect(() => {
    if (!props.state.open) {
      return;
    }
    const wrapper = contentRef.current?.closest<HTMLElement>("[data-slot='sidebar-wrapper']");
    const shell = wrapper?.parentElement;
    if (!wrapper || !shell) {
      return;
    }
    const shellWidth = Math.round(shell.getBoundingClientRect().width);
    const width = fullView ? shellWidth : Math.round(shellWidth / 2);
    if (width > 0) {
      wrapper.style.setProperty("--sidebar-width", `${Math.max(minWidth, width)}px`);
    }
  }, [props.state.open, minWidth, fullView]);
  const renderedPanes = props.state.panes.filter(
    (pane) => pane.id === activePane?.id || keepMountedPaneIds.has(pane.id),
  );
  const [allowChromeMotion, setAllowChromeMotion] = useState(() => !props.state.open);
  const [, forceMotionClassRefresh] = useState(0);
  const previousMotionKeyRef = useRef(props.motionKey);
  const motionKeyChanged = previousMotionKeyRef.current !== props.motionKey;
  const shouldSuppressChromeMotion = !allowChromeMotion || motionKeyChanged;

  useEffect(() => {
    const hadMotionKeyChange = previousMotionKeyRef.current !== props.motionKey;
    previousMotionKeyRef.current = props.motionKey;

    if (!shouldSuppressChromeMotion) {
      return;
    }

    if (!allowChromeMotion) {
      setAllowChromeMotion(true);
    }
    if (hadMotionKeyChange && allowChromeMotion) {
      forceMotionClassRefresh((version) => version + 1);
    }
  }, [allowChromeMotion, props.motionKey, shouldSuppressChromeMotion]);

  // Smooth drawer-style easing for the open/close slide. `ease-linear` (the
  // sidebar default) reads as stepped/janky on the wide dock; this curve front-
  // loads motion and settles softly. Applied to both the width gap and the
  // sliding container so they stay in lockstep.
  const chromeMotionClass = shouldSuppressChromeMotion
    ? SIDEBAR_OFFCANVAS_MOTION_SUPPRESSED_CLASS
    : SIDEBAR_OFFCANVAS_MOTION_CLASS;

  return (
    <SidebarProvider
      defaultOpen={false}
      open={props.state.open}
      onOpenChange={props.onOpenChange}
      className="w-auto min-h-0 flex-none bg-transparent"
      style={{ "--sidebar-width": props.defaultWidth } as CSSProperties}
    >
      <Sidebar
        side="right"
        collapsible="offcanvas"
        className={cn(
          "border-l border-[var(--app-surface-divider)] text-foreground",
          chromeMotionClass,
        )}
        innerClassName={CHAT_BACKGROUND_CLASS_NAME}
        gapClassName={chromeMotionClass}
        transparentSurface
        resizable={{
          minWidth: props.minWidth,
          shouldAcceptWidth: props.shouldAcceptWidth,
        }}
      >
        <div ref={contentRef} className="flex h-full min-h-0 w-full flex-col">
          <div
            role="tablist"
            aria-label={t("panels.menu")}
            className={cn(CHAT_SURFACE_HEADER_ROW_CLASS_NAME, "gap-1.5 pr-2 pl-2")}
          >
            {fullView ? (
              <button
                type="button"
                title={t("panels.backToChat", { title: props.hostTitle ?? "" })}
                className="flex h-7 max-w-[15rem] min-w-0 shrink items-center gap-2 rounded-[9px] pl-2 pr-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => props.onFullViewChange?.(false)}
              >
                <MessageCircleIcon className="size-3.5 shrink-0" />
                <span className="min-w-0 truncate">{props.hostTitle}</span>
                <ChevronRightIcon className="ml-1 size-3.5 shrink-0 opacity-70" />
              </button>
            ) : null}
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {props.state.panes.map((pane) => (
                <RightDockTab
                  key={pane.id}
                  pane={pane}
                  label={resolveRightDockPaneLabel(pane, props.paneLabelOverrides, t)}
                  active={pane.id === props.state.activePaneId}
                  onSelect={() => props.onSelectPane(pane.id)}
                  onClose={() => props.onClosePane(pane.id)}
                />
              ))}
              <IconButton
                variant="ghost"
                label={t("panels.newTab")}
                tooltip={t("panels.newTab")}
                tooltipSide="bottom"
                className={cn(DOCK_ROUND_BUTTON_CLASS, "ml-0.5")}
                onClick={props.onNewTab}
              >
                <PlusIcon />
              </IconButton>
            </div>
            {fullView ? (
              <button
                type="button"
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--dock-fill)] px-3 text-[13px] text-foreground transition-colors hover:bg-[var(--dock-fill-hover)]"
                onClick={() => props.onFullViewChange?.(false)}
              >
                <ExitFullViewIcon className="size-3.5" />
                {t("panels.exitFullView")}
              </button>
            ) : props.onFullViewChange ? (
              <IconButton
                variant="ghost"
                label={t("panels.fullView")}
                tooltip={t("panels.fullView")}
                tooltipSide="bottom"
                className={cn(DOCK_ROUND_BUTTON_CLASS, "[&_svg]:size-3.5")}
                onClick={() => props.onFullViewChange?.(true)}
              >
                <FullViewIcon />
              </IconButton>
            ) : null}
          </div>
          <div className="relative min-h-0 flex-1">
            {renderedPanes.map((pane) => {
              const isActive = pane.id === activePane?.id;
              // Keep-mounted panes that are not the active tab are already
              // hydrated, so they render live (just hidden); the active pane uses
              // the deferred-aware runtime mode from the activation hook.
              const runtimeMode: DockPaneRuntimeMode = isActive ? activePaneRuntimeMode : "live";
              return (
                <div
                  key={pane.id}
                  className={cn(
                    "absolute inset-0 flex min-h-0 w-full",
                    isActive ? undefined : "invisible pointer-events-none",
                  )}
                  aria-hidden={isActive ? undefined : true}
                  data-native-browser-surface={
                    pane.kind === "browser" && isActive && runtimeMode === "live"
                      ? "true"
                      : undefined
                  }
                >
                  {props.renderPane(pane, { runtimeMode, isActive })}
                </div>
              );
            })}
          </div>
        </div>
        {fullView ? null : <SidebarRail />}
      </Sidebar>
    </SidebarProvider>
  );
}

export default RightDock;
