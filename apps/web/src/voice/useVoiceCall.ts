// FILE: useVoiceCall.ts
// Purpose: One voice call with DJL: say hello, then listen, think and speak in a loop. The mic
// stays open for the whole call and a speech detector decides when a person is really talking
// (typing, clicks and breath don't count). Talking clearly over DJL cuts it off; while it sleeps
// it only listens for "Hey DJL". Only whole sentences leave this computer. Replies stream back a
// sentence at a time and the first one plays while the rest is still being written.

import type { VoiceAction, VoiceCallState, VoiceTurnInput, VoiceTurnResult } from "@djl/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CALL_SILENCE_LEVEL } from "~/bots/botCall";
import { useSpokenAudio } from "~/components/settings/voice/useSpokenAudio";
import { ensureNativeApi } from "~/nativeApi";
import { type CallClip, type CallMic, openCallMic } from "./callMic";
import { ECHO_TAIL_MS, shouldSendWhileAsleep } from "./callLoop";
import { createReplyPlayer, type ReplyPlayer } from "./replyPlayer";

export type VoiceCallPhase =
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "asleep"
  | "ended";

export interface VoiceCallView {
  readonly phase: VoiceCallPhase;
  readonly muted: boolean;
  readonly heard: string;
  readonly reply: string;
  readonly actions: readonly VoiceAction[];
  /** A short reason the last turn went wrong, shown under the captions. */
  readonly problem: string | null;
  readonly timing: Pick<VoiceTurnResult, "hearMs" | "brainMs" | "speechMs"> | null;
}

const TICK_MS = 50;
/** Longest DJL waits for someone who seems to be talking before it speaks anyway. */
const HOLD_MAX_MS = 3_000;
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function useVoiceCall(options: {
  readonly onEnded: () => void;
  /** Off: while asleep the mic stays closed and only the Wake button brings DJL back. */
  readonly wakeWord: boolean;
  /** Every turn that heard or said something, for showing the call's words in a chat. */
  readonly onSaid?: (turn: { readonly heard: string; readonly reply: string }) => void;
}) {
  const audio = useSpokenAudio();
  const { i18n } = useTranslation();
  const [view, setView] = useState<VoiceCallView>({
    phase: "connecting",
    muted: false,
    heard: "",
    reply: "",
    actions: [],
    problem: null,
    timing: null,
  });
  const live = useRef({
    audio,
    muted: false,
    wakeWord: options.wakeWord,
    language: i18n.language,
    state: "awake" as VoiceCallState,
    wake: null as (() => void) | null,
    mic: null as CallMic | null,
    openMic: null as (() => Promise<void>) | null,
    player: null as ReplyPlayer | null,
    /** Words of DJL's last reply the person heard, when they cut it off or talked over it. */
    heardWords: undefined as number | undefined,
    /** Words in DJL's last whole reply. */
    lastReplyWords: 0,
    /** A reply came in while someone seemed to be talking; it plays if that was just noise. */
    held: false,
    /** What a replaced turn heard, already shown in the chat. */
    shownHeard: "",
  });
  live.current.audio = audio;
  live.current.wakeWord = options.wakeWord;
  live.current.language = i18n.language;
  const onEnded = useRef(options.onEnded);
  onEnded.current = options.onEnded;
  const onSaid = useRef(options.onSaid);
  onSaid.current = options.onSaid;
  const turnNumber = useRef(0);

  const patch = useCallback((next: Partial<VoiceCallView>) => {
    setView((current) => ({ ...current, ...next }));
  }, []);

  const apply = useCallback(
    (result: VoiceTurnResult) => {
      live.current.state = result.state;
      const said = result.heard || result.reply;
      // A question already shown when its turn was replaced is not shown twice.
      const shown = live.current.shownHeard;
      live.current.shownHeard = "";
      const repeat = Boolean(result.heard) && result.heard === shown;
      if (said) onSaid.current?.({ heard: repeat ? "" : result.heard, reply: result.reply });
      if (result.reply) live.current.lastReplyWords = result.reply.split(/\s+/).length;
      const talking = live.current.player?.busy() ?? false;
      patch({
        ...(said ? { heard: result.heard, reply: result.reply } : {}),
        ...(result.actions.length ? { actions: result.actions } : {}),
        problem: result.errorText ?? null,
        timing: { hearMs: result.hearMs, brainMs: result.brainMs, speechMs: result.speechMs },
        phase: talking ? "speaking" : result.state === "asleep" ? "asleep" : "listening",
      });
    },
    [patch],
  );

  useEffect(() => {
    const { current } = live;
    // Each run is its own call, so a remount never shares a call with the run before it.
    const id = crypto.randomUUID();
    // Each run has its own flag, so a remount (React's dev double-run) never revives an old loop.
    const call = { ended: false };
    const voice = ensureNativeApi().voice;
    const nextTurn = () => turnNumber.current++;
    const player = createReplyPlayer(
      {
        play: (clip, onEnded) => void current.audio.play(clip, "call", onEnded),
        stop: () => current.audio.stop(),
        isPlaying: () => current.audio.isPlaying(),
        progress: () => current.audio.progress(),
      },
      { onStart: () => patch({ phase: "speaking" }) },
    );
    current.player = player;

    /** A turn a newer one replaced: whatever it still sends is ignored. */
    let replaced = -1;
    /** What each turn heard and said so far, for a turn a newer one replaces. */
    const sofar = new Map<number, { heard: string; reply: string }>();

    /** One turn, spoken sentence by sentence as it streams in; resolves with the whole result. */
    const runTurn = async (input: VoiceTurnInput) => {
      let begun = false;
      let reply = "";
      try {
        return await voice.turnStream(input, (event) => {
          if (call.ended || input.turn <= replaced) return;
          if (event.kind === "heard") {
            if (event.heard) patch({ heard: event.heard, reply: "" });
            sofar.set(input.turn, { heard: event.heard, reply: "" });
            return;
          }
          if (event.kind !== "say") return;
          if (!begun) {
            // The new reply replaces whatever was left of the last one.
            begun = true;
            player.begin(event.turn);
            // The person seems to be saying something else: wait instead of talking over them.
            current.held = current.mic?.speaking() ?? false;
            if (current.held) {
              player.hold();
              const turn = event.turn;
              window.setTimeout(() => {
                if (!current.held || player.turn() !== turn) return;
                current.held = false;
                player.resume();
              }, HOLD_MAX_MS);
            }
          }
          reply = reply ? `${reply} ${event.text}` : event.text;
          sofar.set(input.turn, { heard: sofar.get(input.turn)?.heard ?? "", reply });
          patch({ reply });
          player.add(event.turn, event.audio, event.text);
        });
      } finally {
        player.close(input.turn);
      }
    };

    // Sentences wait here, in order, until the loop sends them.
    const queue: { clip: CallClip; heardWords: number | undefined }[] = [];
    let wakeLoop: (() => void) | null = null;
    /** Resolves when the next sentence is queued, so it can take over a turn still running. */
    let arrived: () => void = () => undefined;
    const nextArrival = () =>
      new Promise<"arrived">((resolve) => {
        arrived = () => resolve("arrived");
      });
    const nextSentence = async () => {
      while (!call.ended && queue.length === 0) {
        await new Promise<void>((resolve) => {
          wakeLoop = resolve;
          window.setTimeout(resolve, 500);
        });
        wakeLoop = null;
      }
      return call.ended ? null : (queue.shift() ?? null);
    };

    let opening = false;
    const openMic = async () => {
      if (current.mic || opening || call.ended) return;
      opening = true;
      try {
        const mic = await openCallMic({
          onSpeechStart: (strict) => {
            // Talking clearly over DJL cuts it off; it remembers how much of its reply you heard.
            if (strict && player.busy()) {
              current.heardWords = player.stop();
              patch({ phase: current.state === "asleep" ? "asleep" : "listening" });
            }
          },
          onSentence: (clip) => {
            const held = current.held;
            current.held = false;
            if (call.ended || current.muted) return;
            if (!clip) {
              // It was only noise: say what was waiting.
              if (held) player.resume();
              return;
            }
            // They really talked over a reply they never heard.
            if (held) {
              player.stop();
              current.heardWords = 0;
            }
            queue.push({ clip, heardWords: current.heardWords });
            current.heardWords = undefined;
            wakeLoop?.();
            arrived();
          },
          // Hear the sentence at its first pause, so the words are ready if it was the end.
          onPause: (clip) => {
            if (call.ended || current.muted || current.state === "asleep") return undefined;
            const draftId = crypto.randomUUID();
            void voice.hear({ callId: id, draftId, clip }).catch(() => undefined);
            return draftId;
          },
          onLost: () => {
            current.mic?.stop();
            current.mic = null;
            patch({ problem: "mic" });
            // Try again shortly, e.g. after a headset was swapped.
            window.setTimeout(() => void openMic(), 1_000);
          },
        });
        if (call.ended) {
          mic.stop();
          return;
        }
        current.mic = mic;
        setView((view) => (view.problem === "mic" ? { ...view, problem: null } : view));
      } catch {
        current.muted = true;
        patch({ muted: true, problem: "mic" });
      } finally {
        opening = false;
      }
    };
    current.openMic = openMic;

    // Keeps the mic in step with the call: strict while DJL talks and just after (its echo),
    // closed while muted or asleep without the wake word.
    let wasPlaying = false;
    let stoppedPlayingAt = 0;
    const ticker = window.setInterval(() => {
      const mic = current.mic;
      const playing = player.busy();
      const now = performance.now();
      if (wasPlaying && !playing) {
        stoppedPlayingAt = now;
        const after: VoiceCallPhase = player.waiting()
          ? "thinking"
          : current.state === "asleep"
            ? "asleep"
            : "listening";
        setView((view) => (view.phase === "speaking" ? { ...view, phase: after } : view));
      }
      wasPlaying = playing;
      if (!mic) return;
      const sleepingDeaf = current.state === "asleep" && !current.wakeWord && !playing;
      mic.setMuted(current.muted || sleepingDeaf);
      mic.setStrict(playing || now - stoppedPlayingAt < ECHO_TAIL_MS);
    }, TICK_MS);

    const run = async () => {
      void openMic();
      try {
        const hello = await runTurn({ callId: id, turn: nextTurn(), kind: "hello" });
        if (call.ended) return;
        apply(hello);
      } catch {
        patch({ phase: "listening", problem: "turn" });
      }
      // The Wake button: a typed "Hey DJL" for when the wake word is off or the room is loud.
      current.wake = () => {
        if (call.ended || current.state !== "asleep") return;
        void runTurn({ callId: id, turn: nextTurn(), kind: "wake", text: "hey DJL" })
          .then((result) => !call.ended && apply(result))
          .catch(() => patch({ problem: "turn" }));
      };
      while (!call.ended) {
        const next = await nextSentence();
        if (!next || call.ended) break;
        // Said just before a mute: not meant for DJL any more.
        if (current.muted) continue;
        const asleep = current.state === "asleep";
        if (asleep && !shouldSendWhileAsleep(next.clip.durationMs)) continue;
        if (!asleep) patch({ phase: "thinking" });
        try {
          const heard = next.heardWords;
          const turn = nextTurn();
          const { draftId, ...clip } = next.clip;
          const running = runTurn({
            callId: id,
            turn,
            kind: asleep ? "wake" : "talk",
            clip,
            ...(draftId ? { draftId } : {}),
            language: current.language,
            ...(heard !== undefined
              ? {
                  heardOfLastReply: current.lastReplyWords
                    ? Math.min(1, heard / current.lastReplyWords)
                    : 0,
                }
              : {}),
          });
          // The person spoke again before this turn finished: the new sentence takes over now
          // (DJL stops thinking about this one), instead of waiting for an answer nobody wants.
          const first = await Promise.race([running, nextArrival()]);
          if (first === "arrived") {
            replaced = turn;
            running.catch(() => undefined);
            const cut = player.turn() === turn ? player.stop() : undefined;
            const left = sofar.get(turn);
            current.lastReplyWords = left?.reply ? left.reply.split(/\s+/).length : 0;
            // Show what was asked (and said) before the new sentence took over.
            if (left?.heard) {
              onSaid.current?.({ heard: left.heard, reply: left.reply ? `${left.reply}…` : "" });
              current.shownHeard = left.heard;
            }
            const taking = queue[0];
            if (taking && taking.heardWords === undefined && cut !== undefined) {
              taking.heardWords = cut;
            }
            continue;
          }
          const result = first;
          if (call.ended) break;
          apply(result);
          if (result.state === "ended") {
            while (player.busy()) await sleep(100);
            call.ended = true;
          }
        } catch {
          patch({ phase: asleep ? "asleep" : "listening", problem: "turn" });
          await sleep(800);
        }
      }
      if (!stopped) {
        patch({ phase: "ended" });
        onEnded.current();
      }
    };
    let stopped = false;
    void run();
    return () => {
      stopped = true;
      call.ended = true;
      wakeLoop?.();
      window.clearInterval(ticker);
      player.stop();
      current.player = null;
      current.mic?.stop();
      current.mic = null;
      current.openMic = null;
      void voice.endCall({ callId: id }).catch(() => undefined);
    };
  }, [apply, patch]);

  const toggleMute = useCallback(() => {
    live.current.muted = !live.current.muted;
    patch({ muted: live.current.muted, problem: null });
    // The mic may have failed to open earlier; unmuting tries again.
    if (!live.current.muted && !live.current.mic) void live.current.openMic?.();
  }, [patch]);

  const wake = useCallback(() => live.current.wake?.(), []);

  /** Stop DJL talking without saying anything. */
  const hush = useCallback(() => {
    live.current.player?.stop();
  }, []);

  const getLevel = useCallback(
    () =>
      live.current.audio.isPlaying()
        ? live.current.audio.getLevel()
        : (live.current.mic?.level() ?? 0),
    [],
  );

  return { view, toggleMute, hush, wake, getLevel, silenceLevel: CALL_SILENCE_LEVEL };
}
