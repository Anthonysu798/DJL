// FILE: VoiceCallOverlay.tsx
// Purpose: The call screen for talking to DJL: the orb, live captions, what it just did, and
// Mute / Hush / End. It shrinks to a small "Listening to you" bar, or, for a call started from a
// chat's composer, into that chat itself. Mounted once at the app root; the call store decides
// how it shows.

import type { VoiceAction } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";

import { useTheme } from "~/hooks/useTheme";
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  MicIcon,
  MicOffIcon,
  Minimize2,
  PhoneIcon,
  StopIcon,
} from "~/lib/icons";
import { serverSettingsQueryOptions } from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import { type VoiceCallPhase, useVoiceCall } from "~/voice/useVoiceCall";
import { linesFromTurn, useVoiceCallStore } from "~/voice/voiceCallStore";
import type { VoiceWidgetCallBar } from "@djl/contracts";
import { VoiceOrb, type VoiceOrbState } from "../settings/voice/VoiceOrb";
import { VoiceWaveIcon } from "./VoiceWaveIcon";

const ORB_STATE: Record<VoiceCallPhase, VoiceOrbState> = {
  connecting: "thinking",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
  asleep: "asleep",
  ended: "ready",
};

export function VoiceCallOverlay() {
  const { t } = useTranslation("settings");
  const open = useVoiceCallStore((state) => state.open);
  const session = useVoiceCallStore((state) => state.session);
  const startCall = useVoiceCallStore((state) => state.startCall);
  const phase = useVoiceCallStore((state) => state.phase);
  const muted = useVoiceCallStore((state) => state.muted);
  const settings = useQuery(serverSettingsQueryOptions()).data;
  const widgetEnabled = settings?.voiceAgent.widget ?? false;
  const name = settings?.voiceAgent.character.name || "DJL";

  // The floating widget (and the desktop menu) start calls through menu actions.
  useEffect(() => {
    const onMenuAction = window.desktopBridge?.onMenuAction;
    if (typeof onMenuAction !== "function") return;
    return onMenuAction(
      (action) => {
        if (action === "voice-call") startCall();
        if (action === "voice-call-compact") startCall({ mode: "bar" });
      },
      ["voice-call", "voice-call-compact"],
    );
  }, [startCall]);

  // While a call runs, the floating widget becomes the call bar, in the person's language.
  const status = muted
    ? t("voiceAgent.call.mutedShort")
    : t(`voiceAgent.call.phase.${phase}`, { name });
  const bar = open
    ? {
        status,
        muted,
        live: phase === "listening" || phase === "speaking",
        labels: {
          open: t("voiceAgent.call.openAgent"),
          mute: t("voiceAgent.call.mute"),
          unmute: t("voiceAgent.call.unmute"),
          end: t("voiceAgent.call.end"),
        },
      }
    : undefined;
  const barKey = JSON.stringify(bar ?? null);
  useEffect(() => {
    void window.desktopBridge?.voiceWidget?.update({
      enabled: widgetEnabled,
      inCall: open,
      ...(barKey !== "null" ? { bar: JSON.parse(barKey) as VoiceWidgetCallBar } : {}),
    });
  }, [widgetEnabled, open, barKey]);

  return open ? <VoiceCall key={session} /> : null;
}

function VoiceCall() {
  const { t } = useTranslation("settings");
  const closeCall = useVoiceCallStore((state) => state.closeCall);
  const mode = useVoiceCallStore((state) => state.mode);
  const setMode = useVoiceCallStore((state) => state.setMode);
  const setLive = useVoiceCallStore((state) => state.setLive);
  const threadId = useVoiceCallStore((state) => state.threadId);
  const settings = useQuery(serverSettingsQueryOptions()).data;
  const { view, toggleMute, hush, wake, getLevel } = useVoiceCall({
    onEnded: closeCall,
    wakeWord: settings?.voiceAgent.wakeWord ?? true,
    onSaid: (turn) => {
      if (!threadId) return;
      useVoiceCallStore.getState().addLines(
        threadId,
        linesFromTurn(turn, new Date(), () => crypto.randomUUID()),
      );
    },
  });
  const { resolvedTheme } = useTheme();
  const name = settings?.voiceAgent.character.name || "DJL";
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const dark = resolvedTheme === "dark";
  /** Where shrinking goes: back to the chat it started in, or the small bar. */
  const smallMode = threadId ? "chat" : "bar";

  useEffect(() => {
    setLive({ phase: view.phase, muted: view.muted });
  }, [setLive, view.phase, view.muted]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mode === "full") setMode(smallMode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, setMode, smallMode]);

  const openAgent = useCallback(() => {
    if (threadId) {
      setMode("chat");
      void navigate({ to: "/$threadId", params: { threadId } });
    } else {
      setMode("full");
    }
  }, [navigate, setMode, threadId]);

  // The call bar floating over other apps talks back through menu actions.
  useEffect(() => {
    const onMenuAction = window.desktopBridge?.onMenuAction;
    if (typeof onMenuAction !== "function") return;
    return onMenuAction(
      (action) => {
        if (action === "voice-call-open") openAgent();
        if (action === "voice-call-mute") toggleMute();
        if (action === "voice-call-end") closeCall();
      },
      ["voice-call-open", "voice-call-mute", "voice-call-end"],
    );
  }, [openAgent, toggleMute, closeCall]);

  const openAction = (action: VoiceAction) => {
    if (!action.url) return;
    if (action.url.startsWith("/")) {
      setMode(smallMode);
      void navigate({ to: "/$threadId", params: { threadId: action.url.slice(1) } });
    } else {
      void ensureNativeApi().shell.openExternal(action.url);
    }
  };

  const status = t(`voiceAgent.call.phase.${view.phase}`, { name });

  if (mode === "chat" && threadId && pathname === `/${threadId}`) {
    // The chat shows the words and its composer has End call; nothing else to draw here.
    return null;
  }

  if (mode !== "full") {
    return (
      <VoiceCallBar
        status={view.muted ? t("voiceAgent.call.mutedShort") : status}
        live={view.phase === "listening" || view.phase === "speaking"}
        muted={view.muted}
        onOpen={openAgent}
        onToggleMute={toggleMute}
        onEnd={closeCall}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("voiceAgent.call.title", { name })}
      className="fixed inset-0 z-50 flex flex-col items-center bg-background/92 backdrop-blur-xl"
    >
      <div className="flex w-full justify-end p-3">
        <CallButton label={t("voiceAgent.call.shrink")} onClick={() => setMode(smallMode)}>
          <Minimize2 className="size-4" />
        </CallButton>
      </div>
      <div className="flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <VoiceOrb
          state={ORB_STATE[view.phase]}
          dark={dark}
          getLevel={getLevel}
          className={cn("size-56 transition-opacity", view.phase === "asleep" && "opacity-60")}
        />
        <div className="space-y-1">
          <h2 className="text-lg font-medium text-foreground">{name}</h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {view.muted ? t("voiceAgent.call.muted") : status}
          </p>
        </div>
        <div className="min-h-24 space-y-2" aria-live="polite">
          {view.heard ? <p className="text-sm text-muted-foreground">“{view.heard}”</p> : null}
          {view.reply ? <p className="text-xl leading-snug text-foreground">{view.reply}</p> : null}
          {view.problem ? (
            <p className="text-xs text-destructive">
              {view.problem === "mic"
                ? t("voiceAgent.call.micFailed")
                : view.problem === "turn"
                  ? t("voiceAgent.call.turnFailed")
                  : view.problem}
            </p>
          ) : null}
        </div>
        {view.phase === "asleep" ? (
          <button
            type="button"
            onClick={wake}
            className="rounded-full border border-border px-4 py-1.5 text-sm text-foreground hover:bg-accent"
          >
            {t("voiceAgent.call.wake")}
          </button>
        ) : null}
        {view.actions.length > 0 ? (
          <ul className="flex flex-wrap justify-center gap-2">
            {view.actions.map((action, index) => (
              <li key={`${action.kind}-${index}`}>
                <button
                  type="button"
                  disabled={!action.url}
                  onClick={() => openAction(action)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-foreground",
                    action.url ? "hover:bg-accent" : "cursor-default",
                    action.kind === "failed" && "border-destructive/50 text-destructive",
                  )}
                >
                  {action.label}
                  {action.url ? <ExternalLinkIcon className="size-3" /> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex items-center gap-4 pb-10">
        <CallButton
          big
          label={view.muted ? t("voiceAgent.call.unmute") : t("voiceAgent.call.mute")}
          onClick={toggleMute}
          active={view.muted}
        >
          {view.muted ? <MicOffIcon className="size-5" /> : <MicIcon className="size-5" />}
        </CallButton>
        <CallButton
          big
          label={t("voiceAgent.call.hush")}
          onClick={hush}
          disabled={view.phase !== "speaking"}
        >
          <StopIcon className="size-5" />
        </CallButton>
        <CallButton big label={t("voiceAgent.call.end")} onClick={closeCall} danger>
          <PhoneIcon className="size-5 rotate-[135deg]" />
        </CallButton>
      </div>
      {view.timing && view.timing.brainMs > 0 ? (
        <p className="pb-3 text-[11px] text-muted-foreground/70 tabular-nums">
          {t("voiceAgent.call.timing", {
            hear: (view.timing.hearMs / 1000).toFixed(1),
            brain: (view.timing.brainMs / 1000).toFixed(1),
            voice: (view.timing.speechMs / 1000).toFixed(1),
          })}
        </p>
      ) : null}
    </div>
  );
}

function CallButton(props: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  big?: boolean;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      disabled={props.disabled}
      className={cn(
        "flex items-center justify-center rounded-full transition-colors disabled:opacity-40",
        props.big ? "size-14" : "size-8",
        props.danger
          ? "bg-red-600 text-white hover:bg-red-700"
          : props.active
            ? "bg-foreground text-background"
            : "bg-muted text-foreground hover:bg-accent",
      )}
    >
      {props.children}
    </button>
  );
}

/** The small call bar: what DJL is doing, a way back to the call, mute, and End call. */
export function VoiceCallBar(props: {
  status: string;
  live: boolean;
  muted: boolean;
  onOpen: () => void;
  onToggleMute: () => void;
  onEnd: () => void;
}) {
  const { t } = useTranslation("settings");
  return (
    <div
      role="dialog"
      aria-label={t("voiceAgent.call.title", { name: "DJL" })}
      // Top centre, clear of toasts (bottom right) and of the window's drag area.
      className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-popover/95 p-1 pl-3 text-sm text-popover-foreground shadow-lg backdrop-blur [-webkit-app-region:no-drag]"
    >
      <VoiceWaveIcon live={props.live && !props.muted} className="size-4 shrink-0" />
      <span className="w-36 truncate pl-1.5" aria-live="polite">
        {props.status}
      </span>
      <button
        type="button"
        onClick={props.onOpen}
        className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 hover:bg-accent"
      >
        {t("voiceAgent.call.openAgent")}
        <ArrowRightIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={props.muted ? t("voiceAgent.call.unmute") : t("voiceAgent.call.mute")}
        title={props.muted ? t("voiceAgent.call.unmute") : t("voiceAgent.call.mute")}
        aria-pressed={props.muted}
        onClick={props.onToggleMute}
        className={cn(
          "flex size-8 items-center justify-center rounded-lg hover:bg-accent",
          props.muted && "bg-foreground text-background hover:bg-foreground/90",
        )}
      >
        {props.muted ? <MicOffIcon className="size-4" /> : <MicIcon className="size-4" />}
      </button>
      <button
        type="button"
        onClick={props.onEnd}
        className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 hover:bg-accent"
      >
        <span aria-hidden="true" className="block size-2.5 rounded-[2px] bg-current" />
        {t("voiceAgent.call.end")}
      </button>
    </div>
  );
}
