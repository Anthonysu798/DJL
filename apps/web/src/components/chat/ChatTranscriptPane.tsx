import { MarketingChatCards } from "../marketing/MarketingChatCards";
// FILE: ChatTranscriptPane.tsx
// Purpose: Isolate the transcript shell so composer state changes do not re-render it unnecessarily.
// Layer: Chat transcript shell
// Depends on: MessagesTimeline and ChatView's list-owned scroll contract.

import {
  type MessageId,
  type ProviderKind,
  type ThreadId,
  type ThreadMarker,
  type TurnId,
} from "@djl/contracts";
import { type LegendListRef } from "@legendapp/list/react";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type MouseEventHandler,
  type PointerEventHandler,
  type ReactNode,
  type RefObject,
  type TouchEventHandler,
  type WheelEventHandler,
} from "react";
import { useTranslation } from "react-i18next";
import { type TimestampFormat } from "../../appSettings";
import { type TurnDiffSummary, type WorktreeSetupSnapshot } from "../../types";
import { ArrowDownIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { DISCLOSURE_CONTENT_MOTION_CLASS } from "~/lib/disclosureMotion";
import { type ExpandedImagePreview } from "./ExpandedImagePreview";
import { ChatEmptyStateHero } from "./ChatEmptyStateHero";
import { MessagesTimeline, type MessagesTimelineController } from "./MessagesTimeline";
import { type MessageReadAloudContext } from "./MessageReadAloudButton";
import { MessageTrail } from "./MessageTrail";
import { createActiveTrailStore, deriveMessageTrailItems } from "./messageTrail.logic";
import { AgentActivityDetailView } from "./AgentActivityDetailView";
import type { AgentActivityDetail } from "./agentActivity.logic";

interface ChatTranscriptPaneProps {
  loadEarlier?: (() => void) | undefined;
  loadingEarlier?: boolean;
  historyLoadFailed?: boolean;
  onMarketingPrompt?: (text: string) => Promise<boolean>;
  activeThreadId: string;
  activeTurnId?: TurnId | null;
  activeTurnInProgress: boolean;
  activeTurnStartedAt: string | null;
  agentActivityDetail?: AgentActivityDetail | null;
  bottomContentInsetPx?: ComponentProps<typeof MessagesTimeline>["bottomContentInsetPx"];
  contentInsetRightPx?: ComponentProps<typeof MessagesTimeline>["contentInsetRightPx"];
  chatFontSizePx: number;
  emptyStateContent?: ReactNode;
  emptyStateProjectName: string | undefined;
  expandedWorkGroups?: Record<string, boolean>;
  hasMessages: boolean;
  isRevertingCheckpoint: boolean;
  isWorking: boolean;
  /** Provider running the live turn; shown beside the Thinking status. */
  workingProvider?: ProviderKind | null;
  modelOptionsByProvider?: ComponentProps<typeof MessagesTimeline>["modelOptionsByProvider"];
  followLiveOutput: boolean;
  listRef: RefObject<LegendListRef | null>;
  timelineControllerRef?: RefObject<MessagesTimelineController | null>;
  pinnedMessageIds?: ReadonlySet<MessageId>;
  canPinMessage?: (messageId: MessageId) => boolean;
  onTogglePinMessage?: (messageId: MessageId) => void;
  /** A bot chat's voice for Read aloud; the system voice when left out. */
  readAloudVoice?: MessageReadAloudContext["voice"];
  threadMarkers?: readonly ThreadMarker[];
  enteringUserMessageIds?: ComponentProps<typeof MessagesTimeline>["enteringUserMessageIds"];
  markdownCwd: string | undefined;
  onExpandTimelineImage: (preview: ExpandedImagePreview) => void;
  onMessagesClickCapture: MouseEventHandler<HTMLDivElement>;
  onMessagesMouseUp: MouseEventHandler<HTMLDivElement>;
  onMessagesPointerCancel: PointerEventHandler<HTMLDivElement>;
  onMessagesPointerDown: PointerEventHandler<HTMLDivElement>;
  onMessagesPointerUp: PointerEventHandler<HTMLDivElement>;
  onMessagesScroll: ComponentProps<typeof MessagesTimeline>["onMessagesScroll"];
  onMessagesTouchEnd: TouchEventHandler<HTMLDivElement>;
  onMessagesTouchMove: TouchEventHandler<HTMLDivElement>;
  onMessagesTouchStart: TouchEventHandler<HTMLDivElement>;
  onMessagesWheel: WheelEventHandler<HTMLDivElement>;
  onIsAtEndChange: (isAtEnd: boolean) => void;
  onCloseAgentActivityDetail?: () => void;
  onOpenAgentActivity?: ComponentProps<typeof MessagesTimeline>["onOpenAgentActivity"];
  onOpenTurnDiff: (turnId: TurnId, filePath?: string) => void;
  onOpenThread: (threadId: ThreadId) => void;
  onOpenAutomation?: ComponentProps<typeof MessagesTimeline>["onOpenAutomation"];
  onRevertUserMessage: (messageId: MessageId) => void;
  onUndoTurnFiles?: ComponentProps<typeof MessagesTimeline>["onUndoTurnFiles"];
  onEditUserMessage?: (messageId: MessageId, text: string) => boolean | Promise<boolean>;
  onScrollToBottom: () => void;
  onToggleWorkGroup?: (groupId: string) => void;
  resolvedTheme: "light" | "dark";
  revertTurnCountByUserMessageId: Map<MessageId, number>;
  scrollButtonVisible: boolean;
  terminalWorkspaceTerminalTabActive: boolean;
  timelineEntries: ComponentProps<typeof MessagesTimeline>["timelineEntries"];
  timestampFormat: TimestampFormat;
  turnDiffSummaryByAssistantMessageId: Map<MessageId, TurnDiffSummary>;
  simpleView?: boolean;
  /** A buddy's chat: its steps as a timeline, and its color for the live orbs. */
  buddyView?: boolean;
  agentColor?: string | null;
  workFilesByAssistantMessageId?: ComponentProps<
    typeof MessagesTimeline
  >["workFilesByAssistantMessageId"];
  replyTimingByTurnId?: ComponentProps<typeof MessagesTimeline>["replyTimingByTurnId"];
  workspaceRoot: string | undefined;
  worktreeSetup: WorktreeSetupSnapshot | null;
}

export const ChatTranscriptPane = memo(function ChatTranscriptPane({
  loadEarlier,
  loadingEarlier = false,
  historyLoadFailed = false,
  onMarketingPrompt,
  activeThreadId,
  activeTurnId,
  activeTurnInProgress,
  activeTurnStartedAt,
  agentActivityDetail,
  bottomContentInsetPx,
  contentInsetRightPx,
  chatFontSizePx,
  emptyStateContent,
  emptyStateProjectName,
  expandedWorkGroups,
  hasMessages,
  isRevertingCheckpoint,
  isWorking,
  workingProvider = null,
  modelOptionsByProvider,
  followLiveOutput,
  listRef,
  timelineControllerRef,
  pinnedMessageIds,
  canPinMessage,
  onTogglePinMessage,
  readAloudVoice = null,
  threadMarkers,
  enteringUserMessageIds,
  markdownCwd,
  onExpandTimelineImage,
  onMessagesClickCapture,
  onMessagesMouseUp,
  onMessagesPointerCancel,
  onMessagesPointerDown,
  onMessagesPointerUp,
  onMessagesScroll,
  onMessagesTouchEnd,
  onMessagesTouchMove,
  onMessagesTouchStart,
  onMessagesWheel,
  onIsAtEndChange,
  onCloseAgentActivityDetail,
  onOpenAgentActivity,
  onOpenTurnDiff,
  onOpenThread,
  onOpenAutomation,
  onRevertUserMessage,
  onUndoTurnFiles,
  onEditUserMessage,
  onScrollToBottom,
  onToggleWorkGroup,
  resolvedTheme,
  revertTurnCountByUserMessageId,
  scrollButtonVisible,
  terminalWorkspaceTerminalTabActive,
  timelineEntries,
  timestampFormat,
  turnDiffSummaryByAssistantMessageId,
  simpleView,
  buddyView,
  agentColor,
  workFilesByAssistantMessageId,
  replyTimingByTurnId,
  workspaceRoot,
  worktreeSetup,
}: ChatTranscriptPaneProps) {
  const { t } = useTranslation("chat");
  const scrollButtonFrameStyle: CSSProperties | undefined = contentInsetRightPx
    ? { paddingRight: contentInsetRightPx }
    : undefined;

  // Left-edge navigation trail: one tick per sent message. Current + visible
  // highlights are pushed up from MessagesTimeline as the viewport scrolls. They
  // flow through a stable store (not pane state) so scroll updates re-render only
  // the trail, not the memoized timeline; reset on thread switch so stale
  // highlights can't linger.
  const trailItems = useMemo(() => deriveMessageTrailItems(timelineEntries), [timelineEntries]);
  const activeTrailStoreRef = useRef<ReturnType<typeof createActiveTrailStore> | null>(null);
  if (activeTrailStoreRef.current === null) {
    activeTrailStoreRef.current = createActiveTrailStore();
  }
  const activeTrailStore = activeTrailStoreRef.current;
  useEffect(() => {
    activeTrailStore.set(null);
  }, [activeThreadId, activeTrailStore]);
  const readAloudVoiceName = readAloudVoice?.voiceName ?? null;
  const readAloudRate = readAloudVoice?.rate ?? 1;
  const readAloud = useMemo<MessageReadAloudContext>(
    () => ({
      threadId: activeThreadId,
      voice: { voiceName: readAloudVoiceName, rate: readAloudRate },
    }),
    [activeThreadId, readAloudVoiceName, readAloudRate],
  );
  const handleTrailSelect = useCallback(
    (messageId: MessageId) => {
      timelineControllerRef?.current?.scrollToMessage(messageId);
    },
    [timelineControllerRef],
  );

  return (
    <div
      data-chat-transcript-pane="true"
      aria-hidden={terminalWorkspaceTerminalTabActive}
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
        terminalWorkspaceTerminalTabActive ? "pointer-events-none invisible" : "",
      )}
    >
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {agentActivityDetail && onCloseAgentActivityDetail ? (
          <AgentActivityDetailView
            detail={agentActivityDetail}
            bottomContentInsetPx={bottomContentInsetPx}
            chatFontSizePx={chatFontSizePx}
            contentInsetRightPx={contentInsetRightPx}
            markdownCwd={markdownCwd}
            onBack={onCloseAgentActivityDetail}
            onImageExpand={onExpandTimelineImage}
            onOpenThread={onOpenThread}
            timestampFormat={timestampFormat}
          />
        ) : (
          <MessagesTimeline
            loadEarlier={loadEarlier}
            loadingEarlier={loadingEarlier}
            historyLoadFailed={historyLoadFailed}
            marketingCards={
              <MarketingChatCards
                threadId={activeThreadId}
                isWorking={isWorking}
                {...(onMarketingPrompt ? { onPrompt: onMarketingPrompt } : {})}
              />
            }
            key={activeThreadId}
            hasMessages={hasMessages}
            isWorking={isWorking}
            workingProvider={workingProvider}
            modelOptionsByProvider={modelOptionsByProvider}
            worktreeSetup={worktreeSetup}
            activeTurnId={activeTurnId ?? null}
            activeTurnInProgress={activeTurnInProgress}
            activeTurnStartedAt={activeTurnStartedAt}
            listRef={listRef}
            {...(timelineControllerRef ? { controllerRef: timelineControllerRef } : {})}
            {...(pinnedMessageIds ? { pinnedMessageIds } : {})}
            {...(canPinMessage ? { canPinMessage } : {})}
            {...(onTogglePinMessage ? { onTogglePinMessage } : {})}
            readAloud={readAloud}
            {...(threadMarkers ? { threadMarkers } : {})}
            {...(enteringUserMessageIds ? { enteringUserMessageIds } : {})}
            timelineEntries={timelineEntries}
            turnDiffSummaryByAssistantMessageId={turnDiffSummaryByAssistantMessageId}
            {...(simpleView ? { simpleView } : {})}
            {...(buddyView ? { buddyView } : {})}
            {...(agentColor ? { agentColor } : {})}
            {...(workFilesByAssistantMessageId ? { workFilesByAssistantMessageId } : {})}
            {...(replyTimingByTurnId ? { replyTimingByTurnId } : {})}
            onOpenTurnDiff={onOpenTurnDiff}
            onOpenThread={onOpenThread}
            {...(onOpenAutomation ? { onOpenAutomation } : {})}
            revertTurnCountByUserMessageId={revertTurnCountByUserMessageId}
            onRevertUserMessage={onRevertUserMessage}
            {...(onUndoTurnFiles ? { onUndoTurnFiles } : {})}
            {...(onEditUserMessage ? { onEditUserMessage } : {})}
            isRevertingCheckpoint={isRevertingCheckpoint}
            onImageExpand={onExpandTimelineImage}
            followLiveOutput={followLiveOutput}
            onIsAtEndChange={onIsAtEndChange}
            onTrailHighlightsChange={activeTrailStore.set}
            onMessagesScroll={onMessagesScroll}
            onMessagesClickCapture={onMessagesClickCapture}
            onMessagesMouseUp={onMessagesMouseUp}
            onMessagesWheel={onMessagesWheel}
            onMessagesPointerDown={onMessagesPointerDown}
            onMessagesPointerUp={onMessagesPointerUp}
            onMessagesPointerCancel={onMessagesPointerCancel}
            onMessagesTouchStart={onMessagesTouchStart}
            onMessagesTouchMove={onMessagesTouchMove}
            onMessagesTouchEnd={onMessagesTouchEnd}
            markdownCwd={markdownCwd}
            resolvedTheme={resolvedTheme}
            chatFontSizePx={chatFontSizePx}
            timestampFormat={timestampFormat}
            workspaceRoot={workspaceRoot}
            bottomContentInsetPx={bottomContentInsetPx}
            contentInsetRightPx={contentInsetRightPx}
            {...(onOpenAgentActivity ? { onOpenAgentActivity } : {})}
            emptyStateContent={
              emptyStateContent === undefined ? (
                <ChatEmptyStateHero projectName={emptyStateProjectName} />
              ) : (
                emptyStateContent
              )
            }
            {...(expandedWorkGroups ? { expandedWorkGroups } : {})}
            {...(onToggleWorkGroup ? { onToggleWorkGroup } : {})}
          />
        )}

        {!agentActivityDetail ? (
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-6 z-30 flex justify-center py-1",
              // Reuse the shared disclosure motion so the arrow fades + drifts in/out with
              // the same 220ms ease-out curve (and motion-reduce fallback) as every other
              // show/hide in the app. The wrapper stays pointer-events-none; only the
              // button re-enables pointer events while visible.
              DISCLOSURE_CONTENT_MOTION_CLASS,
              scrollButtonVisible ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
            )}
            // Follow the same right inset as transcript rows so the button centers in the
            // visible chat column while the side panel overlays the viewport edge.
            style={scrollButtonFrameStyle}
          >
            <button
              type="button"
              onClick={onScrollToBottom}
              data-scroll-anchor-ignore
              aria-label={t("transcript.scrollBottom")}
              aria-hidden={!scrollButtonVisible}
              tabIndex={scrollButtonVisible ? 0 : -1}
              className={cn(
                "flex size-8 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[var(--color-background-elevated-primary-opaque)] text-[var(--color-text-foreground)] backdrop-blur-md transition-colors hover:cursor-pointer hover:bg-[var(--color-background-elevated-secondary)]",
                scrollButtonVisible ? "pointer-events-auto" : "pointer-events-none",
              )}
            >
              <ArrowDownIcon className="size-3.5" />
            </button>
          </div>
        ) : null}

        {!agentActivityDetail ? (
          <MessageTrail
            items={trailItems}
            activeStore={activeTrailStore}
            onSelect={handleTrailSelect}
          />
        ) : null}
      </div>
    </div>
  );
});
