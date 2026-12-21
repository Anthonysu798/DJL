// FILE: ComposerVoiceCallButton.tsx
// Purpose: Starts a voice call from the composer, and turns into "End call" while one runs. A
// chat with Claude offers two: DJL's voice agent, or Claude itself with Claude Code's own voice.
// A call started here shows its words in this chat.

import { memo } from "react";
import { useTranslation } from "react-i18next";

import { MicIcon, MicOffIcon, TerminalIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { controlClaudeCall, startClaudeCall } from "~/voice/claudeCall";
import { useVoiceCallStore } from "~/voice/voiceCallStore";
import { ProviderIcon } from "../ProviderIcon";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { ClaudeCallTerminal } from "../voice/ClaudeCallTerminal";
import { VoiceWaveIcon } from "../voice/VoiceWaveIcon";

const ROUND_BUTTON =
  "shrink-0 rounded-full bg-[var(--glass-control-fill)] transition-[background-color,color,scale] duration-150 active:scale-[0.96] [:hover,[data-pressed]]:bg-[var(--glass-control-fill-hover)] data-pressed:bg-[var(--glass-control-fill-pressed)]";

function CallDots(props: { readonly busy: boolean; readonly className: string }) {
  return (
    <span aria-hidden="true" className="flex items-center gap-0.5">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className={cn(
            "block size-1 rounded-full",
            props.className,
            props.busy && "voice-call-dot",
          )}
          style={props.busy ? { animationDelay: `${dot * 160}ms` } : undefined}
        />
      ))}
    </span>
  );
}

export const ComposerVoiceCallButton = memo(function ComposerVoiceCallButton(props: {
  readonly threadId: string;
  readonly disabled?: boolean;
  /** The chat is with Claude, so Claude itself can be called too. */
  readonly canCallClaude?: boolean;
}) {
  const { t } = useTranslation("settings");
  const open = useVoiceCallStore((state) => state.open);
  const phase = useVoiceCallStore((state) => state.phase);
  const startCall = useVoiceCallStore((state) => state.startCall);
  const closeCall = useVoiceCallStore((state) => state.closeCall);
  const claudeCall = useVoiceCallStore((state) => state.claudeCall);
  const setClaudeCall = useVoiceCallStore((state) => state.setClaudeCall);

  if (claudeCall?.threadId === props.threadId) {
    const label = t(`voiceAgent.call.claude.status.${claudeCall.status}`);
    const live = claudeCall.status !== "ended" && claudeCall.status !== "finishing";
    return (
      <>
        <Popover
          open={claudeCall.terminalOpen}
          onOpenChange={(terminalOpen) => setClaudeCall({ terminalOpen })}
        >
          <PopoverTrigger
            render={
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className={cn(ROUND_BUTTON, claudeCall.status === "asking" && "text-amber-500")}
                aria-label={t("voiceAgent.call.claude.terminal")}
                title={t("voiceAgent.call.claude.terminal")}
              />
            }
          >
            <TerminalIcon className="size-4" />
          </PopoverTrigger>
          <PopoverPopup side="top" align="end" className="w-auto max-w-[90vw] p-2">
            <ClaudeCallTerminal threadId={props.threadId} />
          </PopoverPopup>
        </Popover>
        {live ? (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className={ROUND_BUTTON}
            aria-label={t(claudeCall.muted ? "voiceAgent.call.unmute" : "voiceAgent.call.mute")}
            title={t(claudeCall.muted ? "voiceAgent.call.unmute" : "voiceAgent.call.mute")}
            onClick={() => controlClaudeCall(props.threadId, claudeCall.muted ? "unmute" : "mute")}
          >
            {claudeCall.muted ? <MicOffIcon className="size-4" /> : <MicIcon className="size-4" />}
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 shrink-0 gap-1.5 rounded-full bg-[var(--glass-control-fill)] px-3 [:hover,[data-pressed]]:bg-[var(--glass-control-fill-hover)]"
          disabled={!live}
          onClick={() => controlClaudeCall(props.threadId, "hangup")}
          title={label}
        >
          <CallDots busy={claudeCall.status !== "listening"} className="bg-[#d97757]" />
          {live ? t("voiceAgent.call.end") : label}
        </Button>
      </>
    );
  }

  if (open) {
    const busy = phase !== "asleep" && phase !== "ended";
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 shrink-0 gap-1.5 rounded-full bg-[var(--glass-control-fill)] px-3 [:hover,[data-pressed]]:bg-[var(--glass-control-fill-hover)]"
        onClick={closeCall}
        title={t(`voiceAgent.call.phase.${phase}`, { name: "DJL" })}
      >
        <CallDots busy={busy} className="bg-sky-500" />
        {t("voiceAgent.call.end")}
      </Button>
    );
  }

  const talkToDjl = () => startCall({ threadId: props.threadId });
  if (!props.canCallClaude) {
    return (
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className={ROUND_BUTTON}
        disabled={props.disabled || claudeCall !== null}
        aria-label={t("voiceAgent.call.talk")}
        title={t("voiceAgent.call.talk")}
        onClick={talkToDjl}
      >
        <VoiceWaveIcon className="size-4" />
      </Button>
    );
  }
  return (
    <Menu modal={false}>
      <MenuTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className={ROUND_BUTTON}
            disabled={props.disabled || claudeCall !== null}
            aria-label={t("voiceAgent.call.start")}
            title={t("voiceAgent.call.start")}
          />
        }
      >
        <VoiceWaveIcon className="size-4" />
      </MenuTrigger>
      <MenuPopup side="top" align="end" sideOffset={6} className="w-64">
        <MenuItem
          onClick={() => void startClaudeCall(props.threadId, t("voiceAgent.call.claude.failed"))}
        >
          <ProviderIcon provider="claudeAgent" tone="header" className="size-4 shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span>{t("voiceAgent.call.claude.call")}</span>
            <span className="text-xs text-muted-foreground">
              {t("voiceAgent.call.claude.callHint")}
            </span>
          </span>
        </MenuItem>
        <MenuItem onClick={talkToDjl}>
          <VoiceWaveIcon className="size-4 shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span>{t("voiceAgent.call.talk")}</span>
            <span className="text-xs text-muted-foreground">
              {t("voiceAgent.call.claude.talkHint")}
            </span>
          </span>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
});
