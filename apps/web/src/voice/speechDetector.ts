// FILE: speechDetector.ts
// Purpose: Tells a person talking apart from everything else a microphone hears: typing, clicks,
// tongue and teeth sounds, breath, fans, hum, and DJL's own voice coming back from the speakers.
// Speech is voiced: it has a pitch (a repeating wave between 60 and 400 Hz) and most of its energy
// sits low. Keyboard cracks and hiss have neither, rumble sits below a voice's pitch, and a steady
// tone never pauses the way speech does. A sentence starts after a run of voiced frames and ends
// after a short silence.

/** The detector works on 16 kHz audio in 30 ms frames. */
export const DETECTOR_RATE = 16_000;
export const DETECTOR_FRAME = 480;
const FRAME_MS = 30;

/** Shortest pitch period (400 Hz) and longest (60 Hz), in samples. */
const MIN_LAG = Math.floor(DETECTOR_RATE / 400);
const MAX_LAG = Math.ceil(DETECTOR_RATE / 60);
/** One-pole low-pass at about 1 kHz, for "most energy sits low". */
const LOW_PASS = 1 - Math.exp((-2 * Math.PI * 1000) / DETECTOR_RATE);
/** One-pole high-pass at about 80 Hz, so rumble and thumps never look like a voice. */
const HIGH_PASS = Math.exp((-2 * Math.PI * 80) / DETECTOR_RATE);

/**
 * Silence after the last voiced frame that ends a sentence. Short, so replies come quickly; a
 * person who pauses and goes on is not lost: their next words take over and join the question.
 */
export const END_SILENCE_MS = 550;
/** Silence after which the sentence so far is heard ahead of time, in case it is the end. */
export const PAUSE_MS = 180;
/** Voice a sentence needs before it is sent: about one short word like "stop". */
export const MIN_VOICED_MS = 150;
/** Longest sentence; it is sent at this length even if the person keeps talking. */
export const MAX_SENTENCE_MS = 30_000;
/** Speech pauses; a voice that never stops for this long is a tone (a fan, a fridge, music). */
const TONE_MS = 3_000;
/** Time to learn the room's own noise before anything can start. */
const WARM_UP_MS = 450;
/**
 * A vowel holds its voice at least this long without a break. Pops, dings and clicks with a tone
 * never do, however many of them come in a row.
 */
const VOWEL_MS = 120;
/** One short burst up to this long can still be a single clipped word like "stop". */
const SHORT_WORD_MS = 600;

interface Thresholds {
  /** How far over the room's own noise a frame must be, in dB. */
  readonly overNoiseDb: number;
  /** Quietest a voiced frame may be, in dB below full scale. */
  readonly minDb: number;
  /** How clearly the frame must repeat at a voice pitch (0 to 1). */
  readonly periodicity: number;
  /** Share of energy below about 1 kHz. */
  readonly lowShare: number;
  /** Voiced frames needed within the last `window` frames to start a sentence. */
  readonly startFrames: number;
  readonly window: number;
}

const NORMAL: Thresholds = {
  overNoiseDb: 9,
  minDb: -54,
  periodicity: 0.55,
  lowShare: 0.35,
  startFrames: 4,
  window: 6,
};

/**
 * While DJL talks: only someone clearly talking over it counts, never its own voice coming back
 * quieter from the speakers.
 */
const STRICT: Thresholds = {
  overNoiseDb: 20,
  minDb: -40,
  periodicity: 0.65,
  lowShare: 0.4,
  startFrames: 5,
  window: 8,
};

export interface FrameFeatures {
  readonly db: number;
  readonly periodicity: number;
  readonly lowShare: number;
}

export interface SpeechDetector {
  noiseDb: number;
  recent: boolean[];
  speaking: boolean;
  /** The strictness a sentence started with; it keeps it to the end. */
  sentenceStrict: boolean;
  voicedMs: number;
  speechMs: number;
  silentMs: number;
  voicedRunMs: number;
  /** Longest unbroken voice in the sentence so far. */
  longestRunMs: number;
  /** From the sentence's first voiced frame to its latest one. */
  spanMs: number;
  heardMs: number;
  lowState: number;
  highIn: number;
  highOut: number;
}

export type DetectorEvent =
  | { readonly kind: "none" }
  | { readonly kind: "start" }
  /** A short silence: the sentence may be over. `voicedMs` matches the end's if no voice follows. */
  | { readonly kind: "pause"; readonly voicedMs: number }
  /** `keep`: enough of it was voice to be worth sending. */
  | { readonly kind: "end"; readonly voicedMs: number; readonly keep: boolean };

export function createSpeechDetector(): SpeechDetector {
  return {
    noiseDb: -70,
    recent: [],
    speaking: false,
    sentenceStrict: false,
    voicedMs: 0,
    speechMs: 0,
    silentMs: 0,
    voicedRunMs: 0,
    longestRunMs: 0,
    spanMs: 0,
    heardMs: 0,
    lowState: 0,
    highIn: 0,
    highOut: 0,
  };
}

/** Loudness, pitch strength and low-energy share of one frame. */
export function analyzeFrame(frame: Float32Array, detector?: SpeechDetector): FrameFeatures {
  const length = frame.length;
  const x = new Float32Array(length);
  let highIn = detector ? detector.highIn : (frame[0] ?? 0);
  let highOut = detector?.highOut ?? 0;
  let low = detector?.lowState ?? 0;
  let energy = 0;
  let lowEnergy = 0;
  for (let i = 0; i < length; i++) {
    const input = frame[i] ?? 0;
    highOut = HIGH_PASS * (highOut + input - highIn);
    highIn = input;
    x[i] = highOut;
    energy += highOut * highOut;
    low += LOW_PASS * (highOut - low);
    lowEnergy += low * low;
  }
  if (detector) {
    detector.highIn = highIn;
    detector.highOut = highOut;
    detector.lowState = low;
  }
  const db = 10 * Math.log10(energy / Math.max(1, length) + 1e-12);
  const lowShare = energy > 0 ? Math.min(1, lowEnergy / energy) : 0;
  return { db, periodicity: energy > 1e-9 ? periodicityOf(x) : 0, lowShare };
}

/**
 * How clearly the frame repeats at a voice pitch: the highest normalised autocorrelation peak
 * after the first dip below zero. Before that dip a slow wave matches itself at every short lag,
 * which is what made rumble look like a voice.
 */
function periodicityOf(x: Float32Array): number {
  const length = x.length;
  const maxLag = Math.min(MAX_LAG, length - 64);
  let dipped = false;
  let best = 0;
  let before = 0;
  let previous = 0;
  // One lag past the range, so a peak at the longest pitch period can still be seen as a peak.
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let cross = 0;
    let headEnergy = 0;
    let tailEnergy = 0;
    for (let i = 0; i + lag < length; i++) {
      const a = x[i] ?? 0;
      const b = x[i + lag] ?? 0;
      cross += a * b;
      headEnergy += a * a;
      tailEnergy += b * b;
    }
    const denominator = Math.sqrt(headEnergy * tailEnergy);
    const r = denominator > 0 ? cross / denominator : 0;
    if (!dipped) {
      dipped = r < 0;
    } else if (lag - 1 >= MIN_LAG && previous >= before && previous >= r) {
      // Only a real peak counts: a wave slower than any voice just keeps rising to the edge.
      best = Math.max(best, previous);
    }
    before = previous;
    previous = r;
  }
  return best;
}

export function isVoiced(features: FrameFeatures, noiseDb: number, strict: boolean): boolean {
  const limits = strict ? STRICT : NORMAL;
  return (
    features.db >= limits.minDb &&
    features.db >= noiseDb + limits.overNoiseDb &&
    features.periodicity >= limits.periodicity &&
    features.lowShare >= limits.lowShare
  );
}

/** Feeds one 30 ms frame at 16 kHz. */
export function stepSpeechDetector(
  detector: SpeechDetector,
  frame: Float32Array,
  options: { readonly strict: boolean },
): DetectorEvent {
  // A sentence keeps the strictness it started with, so DJL starting to talk in the middle of it
  // doesn't cut the person off.
  const strict = detector.speaking ? detector.sentenceStrict : options.strict;
  const limits = strict ? STRICT : NORMAL;
  const features = analyzeFrame(frame, detector);
  const warming = detector.heardMs < WARM_UP_MS;
  detector.heardMs += FRAME_MS;
  const voiced = !warming && isVoiced(features, detector.noiseDb, strict);

  // The room's noise follows quiet frames: quickly down, slowly up. It holds still during a
  // sentence and while DJL talks, so neither speech nor DJL's echo is learned as the room.
  if (warming) {
    detector.noiseDb += 0.3 * (features.db - detector.noiseDb);
  } else if (!voiced && !detector.speaking && !options.strict) {
    const rate = features.db < detector.noiseDb ? 0.3 : 0.02;
    detector.noiseDb += rate * (features.db - detector.noiseDb);
  }

  detector.recent.push(voiced);
  if (detector.recent.length > limits.window) {
    detector.recent.splice(0, detector.recent.length - limits.window);
  }

  if (!detector.speaking) {
    const count = detector.recent.filter(Boolean).length;
    if (count < limits.startFrames) return { kind: "none" };
    detector.speaking = true;
    detector.sentenceStrict = strict;
    detector.voicedMs = count * FRAME_MS;
    detector.speechMs = detector.recent.length * FRAME_MS;
    detector.silentMs = 0;
    let run = 0;
    for (const frame of detector.recent) {
      run = frame ? run + FRAME_MS : 0;
      detector.longestRunMs = Math.max(detector.longestRunMs, run);
    }
    detector.voicedRunMs = run;
    const first = detector.recent.indexOf(true);
    detector.spanMs = (detector.recent.length - first) * FRAME_MS;
    return { kind: "start" };
  }

  detector.speechMs += FRAME_MS;
  if (voiced) {
    detector.voicedMs += FRAME_MS;
    detector.voicedRunMs += FRAME_MS;
    detector.longestRunMs = Math.max(detector.longestRunMs, detector.voicedRunMs);
    detector.spanMs += detector.silentMs + FRAME_MS;
    detector.silentMs = 0;
  } else {
    detector.voicedRunMs = 0;
    detector.silentMs += FRAME_MS;
    if (detector.silentMs === PAUSE_MS && worthSending(detector)) {
      return { kind: "pause", voicedMs: detector.voicedMs };
    }
  }
  if (detector.voicedRunMs >= TONE_MS) {
    // Nobody talks this long without a break: it's a tone. It becomes part of the room.
    detector.noiseDb = features.db;
    endSentence(detector);
    return { kind: "end", voicedMs: 0, keep: false };
  }
  if (detector.silentMs >= END_SILENCE_MS || detector.speechMs >= MAX_SENTENCE_MS) {
    return endSentence(detector);
  }
  return { kind: "none" };
}

/** Ends the sentence in progress (e.g. on mute) and forgets recent frames. */
export function endSentence(detector: SpeechDetector): DetectorEvent {
  const wasSpeaking = detector.speaking;
  const voicedMs = detector.voicedMs;
  const keep = worthSending(detector);
  detector.speaking = false;
  detector.recent = [];
  detector.voicedMs = 0;
  detector.speechMs = 0;
  detector.silentMs = 0;
  detector.voicedRunMs = 0;
  detector.longestRunMs = 0;
  detector.spanMs = 0;
  if (!wasSpeaking) return { kind: "none" };
  return { kind: "end", voicedMs, keep };
}

/** Someone is mid-sentence and it has had a real vowel: talk, not typing or clicks. */
export function soundsLikeTalk(detector: SpeechDetector): boolean {
  return detector.speaking && detector.longestRunMs >= VOWEL_MS;
}

/** Enough voice, shaped like words, to send. */
function worthSending(detector: SpeechDetector): boolean {
  const soundsLikeWords = detector.longestRunMs >= VOWEL_MS || detector.spanMs <= SHORT_WORD_MS;
  return detector.voicedMs >= MIN_VOICED_MS && soundsLikeWords;
}
