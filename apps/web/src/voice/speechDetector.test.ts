import { describe, expect, it } from "vitest";

import {
  DETECTOR_FRAME,
  DETECTOR_RATE,
  type DetectorEvent,
  createSpeechDetector,
  soundsLikeTalk,
  stepSpeechDetector,
} from "./speechDetector";

// A little random generator, so noise is the same on every run.
function noise(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) & 0x7fffffff;
    return state / 0x7fffffff - 0.5;
  };
}

const ms = (value: number) => Math.round((value / 1000) * DETECTOR_RATE);

/** A spoken vowel: a 140 Hz voice with a few harmonics, shaped like speech. */
function vowel(durationMs: number, amplitude = 0.2, pitch = 140): Float32Array {
  const out = new Float32Array(ms(durationMs));
  for (let i = 0; i < out.length; i++) {
    const t = i / DETECTOR_RATE;
    let sample = 0;
    for (let harmonic = 1; harmonic <= 8; harmonic++) {
      sample += Math.sin(2 * Math.PI * pitch * harmonic * t) / harmonic;
    }
    out[i] = sample * amplitude * 0.5;
  }
  return out;
}

function silence(durationMs: number, level = 0.001, seed = 1): Float32Array {
  const random = noise(seed);
  return Float32Array.from({ length: ms(durationMs) }, () => random() * level);
}

/** Typing: a sharp crack of noise every `everyMs`, each dying away in a few milliseconds. */
function typing(durationMs: number, everyMs = 110, loud = 0.6): Float32Array {
  const out = silence(durationMs);
  const random = noise(7);
  for (let start = 0; start < out.length; start += ms(everyMs)) {
    for (let i = 0; i < ms(18) && start + i < out.length; i++) {
      out[start + i] = (out[start + i] ?? 0) + random() * loud * Math.exp(-i / ms(3));
    }
  }
  return out;
}

/** Breath or a hiss: steady noise with no voice in it. */
function hiss(durationMs: number, loud = 0.15): Float32Array {
  const random = noise(3);
  return Float32Array.from({ length: ms(durationMs) }, () => random() * loud);
}

function join(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function sine(durationMs: number, hz: number, amplitude: number): Float32Array {
  return Float32Array.from(
    { length: ms(durationMs) },
    (_, i) => Math.sin((2 * Math.PI * hz * i) / DETECTOR_RATE) * amplitude,
  );
}

function run(
  samples: Float32Array,
  strict: boolean | ((frame: number) => boolean) = false,
  options: { pauses?: boolean } = {},
) {
  const detector = createSpeechDetector();
  const events: DetectorEvent[] = [];
  let frame = 0;
  for (let start = 0; start + DETECTOR_FRAME <= samples.length; start += DETECTOR_FRAME) {
    const event = stepSpeechDetector(detector, samples.subarray(start, start + DETECTOR_FRAME), {
      strict: typeof strict === "function" ? strict(frame++) : strict,
    });
    if (event.kind === "none" || (event.kind === "pause" && !options.pauses)) continue;
    events.push(event);
  }
  return events;
}

describe("speech detector", () => {
  it("hears a spoken sentence once, from start to end", () => {
    const events = run(join(silence(600), vowel(900), silence(1200)));
    expect(events.map((event) => event.kind)).toEqual(["start", "end"]);
    const end = events.at(-1)!;
    expect(end.kind === "end" && end.voicedMs).toBeGreaterThan(700);
  });

  it("keeps one sentence through the short gaps between words", () => {
    const events = run(join(silence(400), vowel(500), silence(250), vowel(500), silence(1200)));
    expect(events.map((event) => event.kind)).toEqual(["start", "end"]);
  });

  it("ignores typing on a keyboard", () => {
    expect(run(join(silence(500), typing(4000), silence(1000)))).toEqual([]);
  });

  it("ignores breath and hiss", () => {
    expect(run(join(silence(500), hiss(2000), silence(1000)))).toEqual([]);
  });

  it("ignores a hum too short to be a word", () => {
    const events = run(join(silence(500), vowel(80, 0.15, 110), silence(1200)));
    expect(events.filter((event) => event.kind === "end" && event.keep)).toEqual([]);
  });

  it("ignores silence", () => {
    expect(run(silence(3000))).toEqual([]);
  });

  it("needs clearly louder speech to cut DJL off than to start talking", () => {
    // A quiet voice, like DJL's own voice coming back from the speakers.
    const quiet = join(silence(600, 0.004), vowel(900, 0.012), silence(1200, 0.004));
    expect(run(quiet, true)).toEqual([]);
    const loud = join(silence(600, 0.004), vowel(900, 0.3), silence(1200, 0.004));
    expect(run(loud, true).map((event) => event.kind)).toEqual(["start", "end"]);
  });

  it("hears speech while someone types", () => {
    const events = run(join(silence(500), typing(800), vowel(900), typing(800), silence(1200)));
    expect(events.filter((event) => event.kind === "start")).toHaveLength(1);
  });

  it("keeps a short word like 'stop'", () => {
    const events = run(join(silence(600), vowel(200), silence(1200)));
    expect(events.at(-1)).toMatchObject({ kind: "end", keep: true });
  });

  it("ignores low rumble from a fan, a desk or the mains", () => {
    for (const hz of [25, 50]) {
      expect(run(join(silence(600), sine(3000, hz, 0.1), silence(1000))), `${hz} Hz`).toEqual([]);
    }
  });

  it("learns a steady tone as part of the room instead of sending it again and again", () => {
    const events = run(join(silence(600), sine(70_000, 150, 0.05)));
    expect(events.filter((event) => event.kind === "end" && event.keep)).toEqual([]);
    expect(events.filter((event) => event.kind === "start").length).toBeLessThanOrEqual(1);
  });

  it("doesn't start on the first sound before it knows the room", () => {
    expect(run(join(vowel(200), silence(1500)))).toEqual([]);
  });

  it("keeps a sentence going when DJL starts talking in the middle of it", () => {
    const audio = join(silence(600), vowel(400), silence(100), vowel(400, 0.012), silence(1200));
    // DJL starts playing 0.8 s in, while the person is still talking.
    const events = run(audio, (frame) => frame * 30 > 800);
    const end = events.find((event) => event.kind === "end");
    expect(end).toMatchObject({ keep: true });
    expect(end && end.kind === "end" && end.voicedMs).toBeGreaterThan(600);
  });

  it("ignores a run of short pitched pops, like notification sounds, in a quiet room", () => {
    const pops: Float32Array[] = [silence(600, 0.00001)];
    for (let i = 0; i < 14; i++) {
      pops.push(
        vowel(50, 0.2, 300),
        silence(70, 0.00001),
        vowel(50, 0.2, 300),
        silence(80, 0.00001),
      );
    }
    const events = run(join(...pops, silence(1200, 0.00001)));
    expect(events.filter((event) => event.kind === "end" && event.keep)).toEqual([]);
  });

  it("tells of a pause before the sentence ends, so hearing can start early", () => {
    const events = run(join(silence(600), vowel(900), silence(1200)), false, { pauses: true });
    expect(events.map((event) => event.kind)).toEqual(["start", "pause", "end"]);
    const [, pause, end] = events;
    expect(pause?.kind === "pause" && end?.kind === "end" && pause.voicedMs === end.voicedMs).toBe(
      true,
    );
  });

  it("a pause between words is followed by more voice", () => {
    const events = run(
      join(silence(400), vowel(500), silence(330), vowel(500), silence(1200)),
      false,
      { pauses: true },
    );
    expect(events.map((event) => event.kind)).toEqual(["start", "pause", "pause", "end"]);
  });

  it("no pause for sound too short to be words", () => {
    const events = run(join(silence(600), vowel(80, 0.15, 110), silence(1200)), false, {
      pauses: true,
    });
    expect(events.some((event) => event.kind === "pause")).toBe(false);
  });

  it("clicks and pops never count as someone talking, so DJL doesn't wait for them", () => {
    const detector = createSpeechDetector();
    const pops = Array.from({ length: 14 }, () => [vowel(50, 0.2, 300), silence(70)]).flat();
    const samples = join(silence(600), ...pops, silence(200));
    let talk = false;
    let started = false;
    for (let start = 0; start + DETECTOR_FRAME <= samples.length; start += DETECTOR_FRAME) {
      stepSpeechDetector(detector, samples.subarray(start, start + DETECTOR_FRAME), {
        strict: false,
      });
      talk ||= soundsLikeTalk(detector);
      started ||= detector.speaking;
    }
    expect(started).toBe(true);
    expect(talk).toBe(false);
  });

  it("a spoken vowel counts as someone talking", () => {
    const detector = createSpeechDetector();
    const samples = join(silence(600), vowel(400));
    for (let start = 0; start + DETECTOR_FRAME <= samples.length; start += DETECTOR_FRAME) {
      stepSpeechDetector(detector, samples.subarray(start, start + DETECTOR_FRAME), {
        strict: false,
      });
    }
    expect(soundsLikeTalk(detector)).toBe(true);
  });
});
