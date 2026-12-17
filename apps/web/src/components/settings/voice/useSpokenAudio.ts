// FILE: useSpokenAudio.ts
// Purpose: Play one spoken clip at a time and report how loud it is right now, so the orb can
// move with the voice, and how much of it was heard, so a call knows where it was cut off.
// Starting a new clip stops the last one.

import type { VoiceAudio } from "@djl/contracts";
import { useCallback, useEffect, useRef, useState } from "react";

export function useSpokenAudio() {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const samples = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    analyserRef.current = null;
    setPlayingId(null);
  }, []);

  const play = useCallback(
    (audio: VoiceAudio, id: string, onEnded?: () => void) => {
      stop();
      const element = new Audio(`data:${audio.mimeType};base64,${audio.audioBase64}`);
      audioRef.current = element;
      try {
        const context = (contextRef.current ??= new AudioContext());
        void context.resume();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaElementSource(element).connect(analyser);
        analyser.connect(context.destination);
        analyserRef.current = analyser;
        samples.current = new Uint8Array(analyser.fftSize);
      } catch {
        // Without Web Audio the clip still plays; the orb just does not move with it.
      }
      const done = () => {
        if (audioRef.current !== element) return;
        stop();
        onEnded?.();
      };
      element.addEventListener("ended", done);
      element.addEventListener("error", done);
      setPlayingId(id);
      return element.play().catch(done);
    },
    [stop],
  );

  const getLevel = useCallback(() => {
    const analyser = analyserRef.current;
    const buffer = samples.current;
    if (!analyser || !buffer) return 0;
    analyser.getByteTimeDomainData(buffer);
    let sum = 0;
    for (const value of buffer) sum += ((value - 128) / 128) ** 2;
    return Math.min(Math.sqrt(sum / buffer.length) * 4, 1);
  }, []);

  /** Whether a clip is playing right now (a ref, so a polling loop sees it without a render). */
  const isPlaying = useCallback(() => audioRef.current !== null, []);
  /** How much of the playing clip was heard, 0 to 1; 1 when nothing plays, 0 before it starts. */
  const progress = useCallback(() => {
    const element = audioRef.current;
    if (!element) return 1;
    if (!Number.isFinite(element.duration) || element.duration <= 0) return 0;
    return Math.min(1, element.currentTime / element.duration);
  }, []);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      void contextRef.current?.close();
    },
    [],
  );

  return { play, stop, playingId, getLevel, isPlaying, progress };
}
