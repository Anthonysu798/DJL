// FILE: callMic.ts
// Purpose: The microphone for a voice call. It opens once for the whole call (so the first word
// of a sentence is never lost to a mic starting up), hears it at 16 kHz, and lets the speech
// detector decide what is a person talking. Each sentence comes out as a WAV clip with a little
// sound from just before it started.

import { blobToBase64, encodeMono16BitWav, resampleLinear } from "~/lib/voiceRecorder";
import {
  DETECTOR_FRAME,
  DETECTOR_RATE,
  createSpeechDetector,
  endSentence,
  soundsLikeTalk,
  stepSpeechDetector,
} from "./speechDetector";

/** Sound kept from just before a sentence starts, so its first syllable isn't cut. */
const PRE_ROLL_FRAMES = 12;
/** 64 ms at 16 kHz: small, so the end of a sentence is noticed without delay. */
const BUFFER_SIZE = 1_024;
/** Clips go out at 24 kHz: on-device dictation accepts only that rate, and it suits the APIs too. */
const CLIP_RATE = 24_000;

export interface CallClip {
  readonly audioBase64: string;
  readonly mimeType: "audio/wav";
  readonly sampleRateHz: number;
  readonly durationMs: number;
  /** How much of the clip was voice, as the detector measured it. */
  readonly voicedMs: number;
  /** Set when exactly this sentence was already sent for hearing at its pause. */
  readonly draftId?: string;
}

export interface CallMicEvents {
  /** Someone started talking; `strict` when it was clearly over DJL's voice. */
  readonly onSpeechStart: (strict: boolean) => void;
  /** A finished sentence worth sending, or null when what started turned out to be noise. */
  readonly onSentence: (clip: CallClip | null) => void;
  /** The sentence so far, at a short pause; returns an id if it was sent for hearing early. */
  readonly onPause?: (clip: CallClip) => string | undefined;
  /** The mic stopped working (unplugged, taken by the system). */
  readonly onLost: () => void;
}

export interface CallMic {
  /** Strict while DJL talks, so its own voice from the speakers never counts. */
  setStrict: (strict: boolean) => void;
  /** Muted: sound is dropped and any sentence in progress is thrown away. */
  setMuted: (muted: boolean) => void;
  /** True while someone is in the middle of a sentence that sounds like talk (not typing). */
  speaking: () => boolean;
  /** Loudness of the latest frame, 0 to 1, for the orb. */
  level: () => number;
  stop: () => void;
}

/** A 16 kHz context lets the browser do clean resampling; older engines fall back to their own rate. */
function openContext(): AudioContext {
  try {
    return new AudioContext({ sampleRate: DETECTOR_RATE });
  } catch {
    return new AudioContext();
  }
}

export async function openCallMic(events: CallMicEvents): Promise<CallMic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  let context: AudioContext | null = null;
  try {
    context = openContext();
    await context.resume();
    return start(stream, context, events);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    void context?.close().catch(() => undefined);
    throw error;
  }
}

function start(stream: MediaStream, context: AudioContext, events: CallMicEvents): CallMic {
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(BUFFER_SIZE, 1, 1);
  const silent = context.createGain();
  silent.gain.value = 0;

  const detector = createSpeechDetector();
  let strict = false;
  let muted = false;
  let level = 0;
  let pending = new Float32Array(0);
  let preRoll: Float32Array[] = [];
  let sentence: Float32Array[] | null = null;
  /** The sentence as sent at its last pause; still good if no voice came after it. */
  let draft: { readonly id: string; readonly voicedMs: number } | null = null;

  const encode = async (frames: readonly Float32Array[], voicedMs: number): Promise<CallClip> => {
    const samples = new Float32Array(frames.reduce((sum, frame) => sum + frame.length, 0));
    let offset = 0;
    for (const frame of frames) {
      samples.set(frame, offset);
      offset += frame.length;
    }
    const wav = encodeMono16BitWav(resampleLinear(samples, DETECTOR_RATE, CLIP_RATE), CLIP_RATE);
    return {
      audioBase64: await blobToBase64(new Blob([wav], { type: "audio/wav" })),
      mimeType: "audio/wav",
      sampleRateHz: CLIP_RATE,
      durationMs: Math.round((samples.length / DETECTOR_RATE) * 1000),
      voicedMs,
    };
  };

  const pause = (voicedMs: number) => {
    const onPause = events.onPause;
    if (!sentence || !onPause) return;
    const frames = [...sentence];
    void encode(frames, voicedMs).then((clip) => {
      const id = onPause(clip);
      draft = id ? { id, voicedMs } : null;
    });
  };

  const finish = (voicedMs: number, keep: boolean) => {
    const frames = sentence;
    sentence = null;
    const early = draft?.voicedMs === voicedMs ? draft.id : undefined;
    draft = null;
    if (!keep || !frames || frames.length === 0) {
      events.onSentence(null);
      return;
    }
    void encode(frames, voicedMs).then((clip) =>
      events.onSentence(early ? { ...clip, draftId: early } : clip),
    );
  };

  const onFrame = (frame: Float32Array) => {
    let energy = 0;
    for (const sample of frame) energy += sample * sample;
    level = Math.min(1, Math.sqrt(energy / frame.length) * 3.2);
    if (muted) return;
    const event = stepSpeechDetector(detector, frame, { strict });
    if (sentence) sentence.push(frame);
    if (event.kind === "start") {
      sentence = [...preRoll, frame];
      preRoll = [];
      draft = null;
      events.onSpeechStart(detector.sentenceStrict);
    } else if (event.kind === "pause") {
      pause(event.voicedMs);
    } else if (event.kind === "end") {
      finish(event.voicedMs, event.keep);
    }
    if (!sentence) {
      preRoll.push(frame);
      if (preRoll.length > PRE_ROLL_FRAMES) preRoll.shift();
    }
  };

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    const resampled =
      context.sampleRate === DETECTOR_RATE
        ? input
        : resampleLinear(input, context.sampleRate, DETECTOR_RATE);
    const joined = new Float32Array(pending.length + resampled.length);
    joined.set(pending);
    joined.set(resampled, pending.length);
    let start = 0;
    for (; start + DETECTOR_FRAME <= joined.length; start += DETECTOR_FRAME) {
      onFrame(joined.slice(start, start + DETECTOR_FRAME));
    }
    pending = joined.slice(start);
  };
  source.connect(processor);
  processor.connect(silent);
  silent.connect(context.destination);

  let stopped = false;
  for (const track of stream.getAudioTracks()) {
    track.addEventListener("ended", () => {
      if (!stopped) events.onLost();
    });
  }

  return {
    setStrict: (next) => {
      strict = next;
    },
    setMuted: (next) => {
      if (next === muted) return;
      muted = next;
      endSentence(detector);
      sentence = null;
      draft = null;
      preRoll = [];
    },
    speaking: () => soundsLikeTalk(detector),
    level: () => (muted ? 0 : level),
    stop: () => {
      stopped = true;
      processor.onaudioprocess = null;
      processor.disconnect();
      source.disconnect();
      silent.disconnect();
      for (const track of stream.getTracks()) track.stop();
      void context.close().catch(() => undefined);
    },
  };
}
