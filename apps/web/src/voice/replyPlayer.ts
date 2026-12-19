// FILE: replyPlayer.ts
// Purpose: Plays DJL's reply one sentence at a time as the sentences arrive, so the first one is
// heard while the rest is still being written. Knows how many words were heard when the person
// cut it off, and ignores sentences from a reply that was already replaced.

import type { VoiceAudio } from "@djl/contracts";

export interface Speaker {
  /** Plays one clip; `onEnded` runs when it finishes by itself (not when stopped). */
  readonly play: (audio: VoiceAudio, onEnded: () => void) => void;
  readonly stop: () => void;
  readonly isPlaying: () => boolean;
  /** How much of the playing clip was heard, 0 to 1. */
  readonly progress: () => number;
}

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function createReplyPlayer(speaker: Speaker, events?: { onStart?: () => void }) {
  let turn = -1;
  let open = false;
  let held = false;
  let queue: { audio: VoiceAudio | undefined; words: number }[] = [];
  let current: { words: number } | null = null;
  let wordsDone = 0;

  const next = () => {
    if (held || current) return;
    while (queue.length > 0) {
      const item = queue.shift()!;
      if (!item.audio) {
        wordsDone += item.words;
        continue;
      }
      const playing = { words: item.words };
      current = playing;
      events?.onStart?.();
      speaker.play(item.audio, () => {
        if (current !== playing) return;
        wordsDone += playing.words;
        current = null;
        next();
      });
      return;
    }
  };

  return {
    /** A new reply starts: anything left of the last one is dropped. */
    begin: (replyTurn: number) => {
      speaker.stop();
      turn = replyTurn;
      open = true;
      held = false;
      queue = [];
      current = null;
      wordsDone = 0;
    },
    add: (replyTurn: number, audio: VoiceAudio | undefined, text: string) => {
      if (replyTurn !== turn || !open) return;
      queue.push({ audio, words: wordsIn(text) });
      next();
    },
    /** No more sentences are coming for this reply. */
    close: (replyTurn: number) => {
      if (replyTurn === turn) open = false;
    },
    /** Wait before speaking (someone seems to be talking). */
    hold: () => {
      held = true;
    },
    resume: () => {
      held = false;
      next();
    },
    /** Whether a reply is playing or about to (its next sentence is already here). */
    busy: () => current !== null || (!held && queue.length > 0),
    /** The reply has started but its next sentence is still being written (a search, say). */
    waiting: () => open && !held && current === null && queue.length === 0 && wordsDone > 0,
    /** The reply being played, -1 before the first. */
    turn: () => turn,
    /** Cut off: stops everything and returns how many words of the reply were heard. */
    stop: () => {
      const heard = wordsDone + (current ? Math.round(current.words * speaker.progress()) : 0);
      speaker.stop();
      open = false;
      held = false;
      queue = [];
      current = null;
      wordsDone = 0;
      return heard;
    },
  };
}

export type ReplyPlayer = ReturnType<typeof createReplyPlayer>;
