// FILE: BotCallOverlay.tsx
// Purpose: A voice call with a DJL Bot (spec D17), over its chat: listen until the person stops
//          talking, send it, speak the bot's answer, listen again. While the chat needs an answer
//          (approval or question) it shrinks to a bar so the normal card stays usable.
// Layer: UI component

import type { BotAvatar, BotVoice } from "@djl/contracts";
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";

import type { AutoReadInput } from "~/bots/botAutoRead";
import { createAutoReadTracker } from "~/bots/botAutoRead";
import {
  type BotCallPhase,
  botCallReducer,
  createUtterance,
  initialBotCallState,
  isBotCallRecording,
  nextCallAnswer,
  stepUtterance,
  type Utterance,
} from "~/bots/botCall";
import type { BotPresence } from "~/bots/botPresence";
import { MicIcon, MicOffIcon, PhoneIcon } from "~/lib/icons";
import { isSpeechAvailable, speak, stopSpeaking, toSpeakableText } from "~/lib/speech";
import { cn } from "~/lib/utils";
import { type VoiceRecordingPayload, useVoiceRecorder } from "~/lib/voiceRecorder";

import { BotPresenceAvatar } from "./BotPresenceAvatar";

const RETRY_AFTER_MS = 2_500;
const LEVEL_POLL_MS = 100;

const PRESENCE: Record<BotCallPhase, BotPresence> = {
  listening: "idle",
  sending: "thinking",
  waiting: "thinking",
  speaking: "working",
  paused: "waiting",
  ended: "idle",
};

export interface BotCallOverlayProps {
  readonly threadId: string;
  readonly name: string;
  readonly avatar: BotAvatar;
  readonly voice: BotVoice;
  /** The chat has a pending approval or question. */
  readonly paused: boolean;
  /** The chat's latest turn, to find the bot's answer. */
  readonly turn: AutoReadInput;
  /** Speech to text (the composer's transcription); resolves to the text heard. */
  readonly transcribe: (payload: VoiceRecordingPayload) => Promise<string>;
  /** Sends the text as the person's message in this chat. */
  readonly send: (text: string) => Promise<boolean>;
  readonly onClose: () => void;
}

/** The read-aloud key of a call; stopping `${threadId}:` (leaving the chat) stops it too. */
export function botCallSpeechKey(threadId: string): string {
  return `${threadId}:call`;
}

export function BotCallOverlay(props: BotCallOverlayProps) {
  const { t } = useTranslation("shell");
  const { threadId, name, avatar, voice, paused, turn } = props;
  const [state, dispatch] = useReducer(botCallReducer, paused, (startPaused) => {
    const initial = initialBotCallState();
    // A call opened over a waiting approval must not take the microphone first.
    return startPaused ? { ...initial, phase: "paused" as const } : initial;
  });
  const { phase } = state;
  const stateRef = useRef(state);
  stateRef.current = state;
  const { isRecording, waveformLevels, startRecording, stopRecording, cancelRecording } =
    useVoiceRecorder();
  const containerRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const latest = useRef(props);
  latest.current = props;
  const wantsMic = isBotCallRecording(state);
  const wantsMicRef = useRef(wantsMic);
  wantsMicRef.current = wantsMic;
  const level = isRecording ? (waveformLevels.at(-1) ?? 0) : 0;
  const levelRef = useRef(level);
  levelRef.current = level;
  const speechKey = botCallSpeechKey(threadId);

  // Focus goes back where it was when the call ends, unless the person has moved it on since.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const returnFocus = useCallback(() => {
    const target = returnFocusRef.current;
    const active = document.activeElement;
    const focusIsOurs =
      active === null || active === document.body || containerRef.current?.contains(active);
    if (target?.isConnected && focusIsOurs) target.focus();
  }, []);

  // Leaving for good (not React's dev remount) ends the call, so it never reopens the mic later.
  useEffect(() => {
    mountedRef.current = true;
    const previous = document.activeElement;
    if (previous instanceof HTMLElement && !containerRef.current?.contains(previous)) {
      returnFocusRef.current = previous;
    }
    containerRef.current?.focus();
    return () => {
      mountedRef.current = false;
      returnFocus();
      queueMicrotask(() => {
        if (!mountedRef.current) latest.current.onClose();
      });
    };
  }, [returnFocus]);

  useEffect(() => {
    dispatch({ type: paused ? "approvalPending" : "approvalCleared" });
  }, [paused]);

  const trackerRef = useRef(createAutoReadTracker());
  const { latestTurn, settled, messages } = turn;
  useEffect(() => {
    const text = nextCallAnswer(trackerRef.current, { latestTurn, settled, messages });
    if (text !== null) dispatch({ type: "answer", text });
  }, [latestTurn, settled, messages]);

  // The microphone: on only while listening; a start that lands too late is undone.
  const startingRef = useRef(false);
  useEffect(() => {
    if (!wantsMic) {
      if (isRecording) void cancelRecording();
      return;
    }
    if (isRecording || startingRef.current) return;
    startingRef.current = true;
    startRecording().then(
      () => {
        startingRef.current = false;
        if (!mountedRef.current || !wantsMicRef.current) void cancelRecording();
      },
      () => {
        startingRef.current = false;
        if (mountedRef.current) dispatch({ type: "micFailed" });
      },
    );
  }, [wantsMic, isRecording, startRecording, cancelRecording]);

  // `stateRef` follows renders; these two events advance it at once, so a transcription that is
  // ready before React renders still sees the call as sending.
  const dispatchNow = useCallback((event: Parameters<typeof botCallReducer>[1]) => {
    stateRef.current = botCallReducer(stateRef.current, event);
    dispatch(event);
  }, []);

  const finishUtterance = useCallback(async () => {
    const recorded = stopRecording();
    dispatchNow({ type: "heardSilence" });
    let text: string;
    try {
      const payload = await recorded;
      text = payload && mountedRef.current ? (await latest.current.transcribe(payload)).trim() : "";
    } catch {
      if (mountedRef.current) dispatch({ type: "failed", error: "transcription" });
      return;
    }
    if (!mountedRef.current) return;
    // The reducer ignores it once the call has moved on.
    dispatchNow({ type: "transcribed", text });
    // The call may have moved on (paused, ended, the bot started talking): then what was heard
    // is stale, and sending it could answer the chat's pending question.
    if (!text || stateRef.current.phase !== "sending") return;
    let sent: boolean;
    try {
      sent = await latest.current.send(text);
    } catch {
      sent = false;
    }
    if (mountedRef.current) dispatch(sent ? { type: "sent" } : { type: "failed", error: "send" });
  }, [stopRecording, dispatchNow]);

  // Silence detection: 1.2 s of quiet after speech ends the utterance; 60 s is the cap.
  useEffect(() => {
    if (!wantsMic || !isRecording) return;
    const utterance: Utterance = createUtterance(performance.now());
    const timer = window.setInterval(() => {
      const step = stepUtterance(utterance, levelRef.current, performance.now());
      if (step === "listen") return;
      window.clearInterval(timer);
      if (step === "restart") void cancelRecording();
      else void finishUtterance();
    }, LEVEL_POLL_MS);
    return () => window.clearInterval(timer);
  }, [wantsMic, isRecording, cancelRecording, finishUtterance]);

  // Speak the answer. The next listen starts from the state change, never from onEnd itself.
  useEffect(() => {
    if (phase !== "speaking") return;
    if (!isSpeechAvailable()) {
      dispatch({ type: "spoken" });
      return;
    }
    let cancelled = false;
    const read = speak(
      toSpeakableText(state.spoken, { codeOmitted: t("bots.speech.codeOmitted") }),
      {
        voiceName: voice.voiceName,
        rate: voice.rate,
        key: speechKey,
        onEnd: () => {
          if (!cancelled) dispatch({ type: "spoken" });
        },
      },
    );
    return () => {
      cancelled = true;
      read.stop();
    };
  }, [phase, state.spoken, voice.voiceName, voice.rate, speechKey, t]);

  useEffect(() => {
    if (!state.cooling) return;
    const timer = window.setTimeout(() => dispatch({ type: "retry" }), RETRY_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [state.cooling]);

  const end = useCallback(() => {
    dispatch({ type: "end" });
    stopSpeaking(speechKey);
    void cancelRecording();
    returnFocus();
    latest.current.onClose();
  }, [cancelRecording, speechKey, returnFocus]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target as Node | null;
      const inCall = containerRef.current?.contains(target) ?? false;
      // Escape typed in another field (a dialog, the composer) is that field's. While paused the
      // chat is in use, so only Escape inside the bar ends the call.
      if (!inCall && (paused || target !== document.body)) return;
      event.preventDefault();
      end();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [end, paused]);

  const compact = phase === "paused";
  // The full call covers the chat, so Tab cycles its own buttons; the paused bar lets the chat
  // take focus for its card.
  const trapTab = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (compact || event.key !== "Tab") return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === event.currentTarget)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const status =
    phase === "listening"
      ? state.muted
        ? t("bots.call.muted")
        : t("bots.call.listening")
      : phase === "sending"
        ? t("bots.call.sending")
        : phase === "waiting"
          ? t("bots.call.thinking", { name })
          : phase === "speaking"
            ? t("bots.call.speaking")
            : phase === "paused"
              ? t("bots.call.paused")
              : "";
  const showHeard = (phase === "sending" || phase === "waiting") && state.heard !== "";
  // Memoized: the mic level re-renders the call many times a second.
  const spokenCaption = useMemo(
    () =>
      state.spoken
        ? toSpeakableText(state.spoken, { codeOmitted: t("bots.speech.codeOmitted") })
        : "",
    [state.spoken, t],
  );
  const caption = showHeard ? state.heard : spokenCaption;
  const error = state.error ? t(`bots.call.errors.${state.error}`) : null;
  const style = {
    "--bot-color": avatar.color,
    "--call-level": Math.min(1, level * 2),
  } as CSSProperties;

  const iconClass = compact ? "size-4" : "size-5";
  const controls = (
    <div className={cn("flex items-center", compact ? "gap-2" : "gap-8")}>
      <CallButton
        label={state.muted ? t("bots.call.unmute") : t("bots.call.mute")}
        compact={compact}
        onClick={() => dispatch({ type: "mute" })}
        className={
          state.muted
            ? "bg-white text-black hover:bg-white/90"
            : "bg-white/10 text-white hover:bg-white/16"
        }
      >
        {state.muted ? <MicOffIcon className={iconClass} /> : <MicIcon className={iconClass} />}
      </CallButton>
      <CallButton
        label={t("bots.call.end")}
        compact={compact}
        onClick={end}
        className="bg-[#e5484d] text-white hover:bg-[#ec5d5e]"
      >
        <PhoneIcon className={cn(iconClass, "rotate-[135deg]")} />
      </CallButton>
    </div>
  );

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal={compact ? "false" : "true"}
      aria-label={t("bots.call.title", { name })}
      tabIndex={-1}
      onKeyDown={trapTab}
      data-phase={phase}
      style={style}
      className={cn(
        "bot-call-surface bot-call-enter absolute z-30 outline-none",
        compact
          ? "inset-x-0 top-0 flex items-center gap-3 border-b border-white/10 px-4 py-2.5 shadow-lg"
          : "inset-0 flex flex-col items-center px-6 pt-[12vh] pb-10",
      )}
    >
      {compact ? (
        <>
          <BotPresenceAvatar avatar={avatar} presence={PRESENCE[phase]} size="md" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{name}</div>
            <div aria-live="polite" className="truncate text-xs text-white/60">
              {status}
            </div>
          </div>
          {controls}
        </>
      ) : (
        <>
          <div className="relative flex size-[260px] shrink-0 items-center justify-center">
            <span
              aria-hidden
              className="bot-call-halo"
              data-phase={phase}
              data-muted={state.muted ? "true" : undefined}
            />
            <BotPresenceAvatar avatar={avatar} presence={PRESENCE[phase]} size="xl" />
          </div>
          <div className="mt-2 text-center text-lg font-medium tracking-[-0.01em]">{name}</div>
          <div aria-live="polite" className="mt-1 text-center text-sm text-white/55">
            {status}
          </div>
          <div className="mt-8 flex min-h-0 w-full max-w-lg flex-1 flex-col items-center overflow-hidden">
            {error ? (
              <p role="alert" className="text-center text-sm text-[#ffb224]">
                {error}
              </p>
            ) : caption ? (
              <p
                className={cn(
                  "line-clamp-6 text-center text-[15px] leading-relaxed text-pretty",
                  showHeard ? "text-white/60 italic" : "text-white/90",
                )}
              >
                {showHeard ? <span className="sr-only">{t("bots.call.you")}: </span> : null}
                {caption}
              </p>
            ) : null}
          </div>
          {controls}
        </>
      )}
    </div>
  );
}

function CallButton(props: {
  readonly label: string;
  readonly compact: boolean;
  readonly className: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black active:scale-95 motion-reduce:transition-none",
        props.compact ? "size-9" : "size-14",
        props.className,
      )}
    >
      {props.children}
    </button>
  );
}
