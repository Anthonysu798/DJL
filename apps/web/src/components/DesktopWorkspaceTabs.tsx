import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis, restrictToParentElement } from "@dnd-kit/modifiers";
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { PROVIDER_DISPLAY_NAMES, type ProviderKind } from "@djl/contracts";
import { useLocation } from "@tanstack/react-router";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CentralIcon } from "~/lib/central-icons";
import { ProviderIcon } from "./ProviderIcon";
import { StackedProviderIcon } from "./StackedProviderIcon";
import { Button } from "./ui/button";

type WorkspaceTab = {
  path: string;
  href: string;
  title: string;
  provider: ProviderKind | null;
  /** The provider a chat switched from in place, stacked behind the current logo. */
  previousProvider?: ProviderKind | null;
};

// Set when the next navigation should take over the current tab instead of opening another,
// e.g. the new-chat Work / Code switch, which swaps one empty draft for another. It expires
// quickly so a switch that never navigates cannot hijack a later, unrelated navigation.
const REPLACE_TAB_WINDOW_MS = 2_000;
let replaceActiveTabUntil = 0;

/** The next route change (within a moment) reuses the active tab rather than adding one. */
export function replaceActiveDesktopTabOnNextNavigation(): void {
  replaceActiveTabUntil = Date.now() + REPLACE_TAB_WINDOW_MS;
}

/** Adds or refreshes the tab for `next`; `replacePath` is the tab it takes over, if any. */
export function nextWorkspaceTabs(
  current: readonly WorkspaceTab[],
  next: WorkspaceTab,
  replacePath: string | null,
): WorkspaceTab[] {
  if (current.some((tab) => tab.path === next.path)) {
    return current.map((tab) => (tab.path === next.path ? next : tab));
  }
  if (replacePath && current.some((tab) => tab.path === replacePath)) {
    return current.map((tab) => (tab.path === replacePath ? next : tab));
  }
  return [...current, next].slice(-8);
}

function TabIcon({ tab }: { tab: WorkspaceTab }) {
  if (tab.path === "/settings") return <CentralIcon name="settings-gear-1" className="size-4" />;
  // Keyed by provider so the chat icon swaps to the provider logo with a short settle.
  if (tab.provider && tab.previousProvider && tab.previousProvider !== tab.provider) {
    return (
      <span
        key={`${tab.previousProvider}:${tab.provider}`}
        className="djl-desktop-tab-icon"
        title={`${PROVIDER_DISPLAY_NAMES[tab.previousProvider]} → ${PROVIDER_DISPLAY_NAMES[tab.provider]}`}
      >
        <StackedProviderIcon current={tab.provider} previous={tab.previousProvider} />
      </span>
    );
  }
  return (
    <span key={tab.provider ?? "chat"} className="djl-desktop-tab-icon">
      <ProviderIcon
        provider={tab.provider}
        className="size-4"
        fallback={<CentralIcon name="chat-bubble-7" className="size-4" />}
      />
    </span>
  );
}

export function DesktopWorkspaceTabs(props: {
  title: string;
  provider?: ProviderKind | null;
  previousProvider?: ProviderKind | null;
  /** The route is an unsent draft chat: it gets no tab until its first message is sent. */
  isDraft?: boolean;
  /** Only chats get tabs; route pages (Settings, Plugins, ...) leave the tab bar untouched. */
  opensTab: boolean;
  onNewChat: () => void;
  newChatLabel: string;
}) {
  const { t } = useTranslation("common");
  const location = useLocation();
  const activeTabRef = useRef<HTMLDivElement | null>(null);
  const [tabs, setTabs] = useState<WorkspaceTab[]>([]);
  const activePathRef = useRef<string | null>(null);
  useEffect(() => {
    // The home route redirects to a draft; keep it out of the tab history.
    if (location.pathname === "/") return;
    const previousPath = activePathRef.current;
    activePathRef.current = location.pathname;
    if (!props.opensTab) return;
    let replacePath: string | null = null;
    if (previousPath !== location.pathname && Date.now() <= replaceActiveTabUntil) {
      replaceActiveTabUntil = 0;
      replacePath = previousPath;
    }
    // A draft chat stays out of the tab bar (and loses a tab opened before the route was known to
    // be a draft). Once it is sent, this effect runs again with its real title and adds the tab.
    if (props.isDraft) {
      const draftPath = location.pathname;
      setTabs((current) =>
        current.some((tab) => tab.path === draftPath)
          ? current.filter((tab) => tab.path !== draftPath)
          : current,
      );
      return;
    }
    const next = {
      path: location.pathname,
      href: location.href,
      title: props.title,
      provider: props.provider ?? null,
      previousProvider: props.previousProvider ?? null,
    };
    setTabs((current) => nextWorkspaceTabs(current, next, replacePath));
  }, [
    location.pathname,
    location.href,
    props.title,
    props.provider,
    props.previousProvider,
    props.isDraft,
    props.opensTab,
  ]);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tabs, location.pathname]);

  const displayedTabs =
    tabs.length > 0 || props.isDraft || !props.opensTab
      ? tabs
      : [
          {
            path: location.pathname,
            href: location.href,
            title: props.title,
            provider: props.provider ?? null,
            previousProvider: props.previousProvider ?? null,
          },
        ];

  const closeTab = (tab: WorkspaceTab) => {
    const remaining = tabs.filter((entry) => entry.path !== tab.path);
    setTabs(remaining);
    if (tab.path === location.pathname) {
      const previous = remaining.at(-1);
      if (previous) window.location.hash = previous.href;
      else props.onNewChat();
    }
  };

  const dragSensors = useSensors(
    // A press that moves a few pixels drags; anything shorter is still a click on the tab.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const moveTab = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setTabs((current) => {
      const from = current.findIndex((tab) => tab.path === active.id);
      const to = current.findIndex((tab) => tab.path === over.id);
      return from < 0 || to < 0 ? current : arrayMove(current, from, to);
    });
  };

  return (
    <div className="djl-desktop-tabs no-drag" data-settings={location.pathname === "/settings"}>
      <DndContext
        sensors={dragSensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToHorizontalAxis, restrictToParentElement]}
        onDragEnd={moveTab}
      >
        <SortableContext
          items={displayedTabs.map((tab) => tab.path)}
          strategy={horizontalListSortingStrategy}
        >
          <div className="djl-desktop-tab-list">
            {displayedTabs.map((tab) => (
              <SortableWorkspaceTab
                key={tab.path}
                tab={tab}
                active={tab.path === location.pathname}
                draggable={displayedTabs.length > 1}
                activeTabRef={activeTabRef}
                closeLabel={`${t("actions.close")}: ${tab.title}`}
                onClose={() => closeTab(tab)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={props.newChatLabel}
        onClick={props.onNewChat}
      >
        <CentralIcon name="plus-medium" className="size-4" />
      </Button>
    </div>
  );
}

/** Six-dot handle that stands in for the tab's icon while the pointer is over it. */
function TabGrip() {
  return (
    <svg viewBox="0 0 10 16" className="h-3.5 w-2.5" fill="currentColor" aria-hidden="true">
      {[3, 8, 13].flatMap((y) => [
        <circle key={`l${y}`} cx="2.5" cy={y} r="1.25" />,
        <circle key={`r${y}`} cx="7.5" cy={y} r="1.25" />,
      ])}
    </svg>
  );
}

function SortableWorkspaceTab(props: {
  tab: WorkspaceTab;
  active: boolean;
  draggable: boolean;
  activeTabRef: RefObject<HTMLDivElement | null>;
  closeLabel: string;
  onClose: () => void;
}) {
  const { tab, active } = props;
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.path,
    disabled: !props.draggable,
  });
  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        if (active) props.activeTabRef.current = node;
        else if (node && props.activeTabRef.current === node) props.activeTabRef.current = null;
      }}
      className="djl-desktop-tab"
      data-active={active}
      data-draggable={props.draggable}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
    >
      {/* A native link drag would cancel the pointer drag that reorders tabs. */}
      <a href={`#${tab.href}`} aria-current={active ? "page" : undefined} draggable={false}>
        <span className="djl-desktop-tab-lead">
          <TabIcon tab={tab} />
          <span className="djl-desktop-tab-grip">
            <TabGrip />
          </span>
        </span>
        <span className="djl-desktop-tab-title">{tab.title}</span>
      </a>
      <button
        type="button"
        className="djl-desktop-tab-close"
        aria-label={props.closeLabel}
        onClick={props.onClose}
      >
        <CentralIcon name="cross-small" className="size-3" />
      </button>
    </div>
  );
}
