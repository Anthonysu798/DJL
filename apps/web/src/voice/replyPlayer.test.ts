import { describe, expect, it } from "vitest";

import { createReplyPlayer } from "./replyPlayer";

function fakeSpeaker() {
  const played: string[] = [];
  let ended: (() => void) | null = null;
  let playing = false;
  let progress = 0;
  return {
    played,
    finish: () => {
      playing = false;
      const done = ended;
      ended = null;
      done?.();
    },
    setProgress: (value: number) => {
      progress = value;
    },
    speaker: {
      play: (audio: { audioBase64: string }, onEnded: () => void) => {
        played.push(audio.audioBase64);
        playing = true;
        ended = onEnded;
      },
      stop: () => {
        playing = false;
        ended = null;
      },
      isPlaying: () => playing,
      progress: () => progress,
    },
  };
}

const clip = (name: string) => ({ mimeType: "audio/mpeg", audioBase64: name });

describe("playing a reply sentence by sentence", () => {
  it("plays sentences in order, each after the last one ends", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(1);
    player.add(1, clip("a"), "One two three.");
    player.add(1, clip("b"), "Four five.");
    expect(fake.played).toEqual(["a"]);
    fake.finish();
    expect(fake.played).toEqual(["a", "b"]);
  });

  it("waits between sentences while the reply is still coming", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(1);
    player.add(1, clip("a"), "Let me check.");
    expect(player.busy()).toBe(true);
    fake.finish();
    expect(player.busy()).toBe(false);
    expect(player.waiting()).toBe(true);
    player.close(1);
    expect(player.waiting()).toBe(false);
  });

  it("counts the words heard when cut off mid-sentence", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(1);
    player.add(1, clip("a"), "One two three four.");
    player.add(1, clip("b"), "Five six seven eight.");
    fake.finish();
    fake.setProgress(0.5);
    expect(player.stop()).toBe(6);
    expect(player.busy()).toBe(false);
    player.add(1, clip("c"), "Late sentence.");
    expect(fake.played).toEqual(["a", "b"]);
  });

  it("ignores sentences from an older reply", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(2);
    player.add(1, clip("old"), "Old.");
    expect(fake.played).toEqual([]);
  });

  it("waits while held, then plays from the start", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(1);
    player.hold();
    player.add(1, clip("a"), "Hi.");
    expect(fake.played).toEqual([]);
    player.resume();
    expect(fake.played).toEqual(["a"]);
  });

  it("a sentence without audio is skipped, not waited on", () => {
    const fake = fakeSpeaker();
    const player = createReplyPlayer(fake.speaker);
    player.begin(1);
    player.add(1, undefined, "No voice.");
    player.add(1, clip("b"), "Voiced.");
    expect(fake.played).toEqual(["b"]);
  });
});
