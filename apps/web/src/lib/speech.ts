// FILE: speech.ts
// Purpose: Read text aloud with the browser's speechSynthesis (Electron uses the system voices).
//          One speaker at a time: a new read stops the one before. Also turns a markdown reply
//          into text worth hearing.
// Layer: Web utility
// Exports: toSpeakableText, speak, stopSpeaking, isSpeechAvailable, messageSpeechKey,
//          useIsSpeaking, readSpeakingKey, useSpeechVoiceNames

import { useEffect, useState, useSyncExternalStore } from "react";

export const SPEAKABLE_TEXT_LIMIT = 4000;
// Only this much of a reply is parsed; more could never be heard within the limit anyway.
const PARSE_LIMIT = SPEAKABLE_TEXT_LIMIT * 4;
const RATE_MIN = 0.5;
const RATE_MAX = 2;

/**
 * Markdown to plain speech: code blocks become `codeOmitted`, links and images read as their
 * label, marks go, tables read row by row, whitespace collapses, and the result stops at
 * {@link SPEAKABLE_TEXT_LIMIT} characters, at a sentence end when there is one.
 *
 * Auto-read runs this on the main thread with no click, so every pattern is linear: classes
 * are negated or bounded, and no two quantifiers can match the same characters.
 */
export function toSpeakableText(
  markdown: string,
  options: { readonly codeOmitted?: string } = {},
): string {
  const codeOmitted = options.codeOmitted ?? "code omitted";
  const text = markdown
    .slice(0, PARSE_LIMIT)
    .replace(
      // The fence takes its whole run (the lookaheads), so a long run without a newline is
      // tried once instead of at every shorter length.
      /^[ \t]*(`{3,}(?!`)|~{3,}(?!~))[^\n]*\n[\s\S]*?(?:^[ \t]*\1[^\n]*$|(?![\s\S]))/gm,
      ` ${codeOmitted}. `,
    )
    .replace(/!?\[([^[\]\n]{0,500})\]\([^()[\]\n]{0,2000}\)/g, "$1")
    .replace(/<((?:https?|mailto):[^<>\s]{1,2000})>/g, "$1")
    // A tag is a name and only name=value attributes, so "a<b and c>d" stays as written.
    .replace(
      /<\/?[a-zA-Z][\w-]*(?:\s+[\w:-]+\s*=\s*(?:"[^"<>]*"|'[^'<>]*'|[^\s"'<>=`]+))*\s*\/?>/g,
      " ",
    )
    .split("\n")
    .map(speakableLine)
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
  return capAtSentence(text);
}

function speakableLine(line: string): string {
  const trimmed = line.trim();
  // Table separators and horizontal rules say nothing.
  if (trimmed.includes("-") && /^[\s:|-]+$/.test(trimmed)) return "";
  if (/^(\*\s*){3,}$|^(_\s*){3,}$/.test(trimmed)) return "";
  let out = trimmed
    .replace(/^#{1,6}\s+/, "")
    .replace(/^(>\s*)+/, "")
    .replace(/^([-*+]|\d+[.)])\s+/, "")
    .replace(/^\[[ xX]\]\s+/, "");
  if (out.startsWith("|")) {
    out = out
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(", ");
  }
  return out
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?!\w)/g, "$1$2")
    .replace(/(^|[^\w])_([^_\s][^_]*)_(?!\w)/g, "$1$2")
    .replace(/~~([^~]+)~~/g, "$1");
}

function capAtSentence(text: string): string {
  if (text.length <= SPEAKABLE_TEXT_LIMIT) return text;
  const head = text.slice(0, SPEAKABLE_TEXT_LIMIT);
  const sentenceEnd = Math.max(
    ...[". ", "! ", "? ", "。", "！", "？"].map((mark) => {
      const at = head.lastIndexOf(mark);
      return at < 0 ? -1 : at + 1;
    }),
  );
  if (sentenceEnd > SPEAKABLE_TEXT_LIMIT / 2) return head.slice(0, sentenceEnd).trim();
  const space = head.lastIndexOf(" ");
  return (space > SPEAKABLE_TEXT_LIMIT / 2 ? head.slice(0, space) : head).trim();
}

export function isSpeechAvailable(): boolean {
  return (
    typeof globalThis.speechSynthesis !== "undefined" &&
    typeof globalThis.SpeechSynthesisUtterance === "function"
  );
}

// The one read in progress, who started it, and what runs when it ends.
let current: {
  utterance: SpeechSynthesisUtterance;
  key: string;
  onEnd: (() => void) | undefined;
} | null = null;
const listeners = new Set<() => void>();

function setCurrent(next: typeof current): void {
  current = next;
  for (const listener of listeners) listener();
}

/** Ends the read in progress (if it is `only`, when given) and runs its onEnd once. */
function endCurrent(only?: SpeechSynthesisUtterance): void {
  const ended = current;
  if (!ended || (only !== undefined && ended.utterance !== only)) return;
  setCurrent(null);
  ended.onEnd?.();
}

export interface SpeakOptions {
  readonly voiceName?: string | null;
  readonly rate?: number;
  /** Who is reading, e.g. `${threadId}:${messageId}`; buttons use it to show Stop. */
  readonly key?: string;
  /**
   * Runs exactly once when this read is over for any reason: it finished, failed, was stopped,
   * or a newer read replaced it (then it runs before the newer read starts).
   */
  readonly onEnd?: () => void;
}

export function speak(text: string, options: SpeakOptions = {}): { stop(): void } {
  if (!isSpeechAvailable()) return { stop: () => {} };
  const synth = globalThis.speechSynthesis;
  synth.cancel();
  endCurrent();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = options.voiceName
    ? synth.getVoices().find((entry) => entry.name === options.voiceName)
    : undefined;
  if (voice) utterance.voice = voice;
  utterance.rate = Math.min(RATE_MAX, Math.max(RATE_MIN, options.rate ?? 1));
  // A cancelled read's end event arrives after the next read started; it must not end that one.
  const finish = () => endCurrent(utterance);
  utterance.addEventListener("end", finish);
  utterance.addEventListener("error", finish);
  setCurrent({ utterance, key: options.key ?? "", onEnd: options.onEnd });
  synth.speak(utterance);
  return {
    stop: () => {
      if (current?.utterance !== utterance) return;
      synth.cancel();
      endCurrent(utterance);
    },
  };
}

/** Stops the read in progress; with a prefix, only one whose key starts with it. */
export function stopSpeaking(keyPrefix?: string): void {
  if (!current) return;
  if (keyPrefix !== undefined && !current.key.startsWith(keyPrefix)) return;
  if (isSpeechAvailable()) globalThis.speechSynthesis.cancel();
  endCurrent();
}

/** The key reading one message of a chat uses; stopping `${threadId}:` stops that chat. */
export function messageSpeechKey(threadId: string, messageId: string): string {
  return `${threadId}:${messageId}`;
}

export function readSpeakingKey(): string | null {
  return current?.key ?? null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether `key` is reading now. A boolean, so only the buttons whose state flips re-render. */
export function useIsSpeaking(key: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => readSpeakingKey() === key,
    () => false,
  );
}

function readVoiceNames(): string[] {
  if (!isSpeechAvailable()) return [];
  return [...new Set(globalThis.speechSynthesis.getVoices().map((voice) => voice.name))];
}

/** The system's voice names. They often load late, so this follows `voiceschanged`. */
export function useSpeechVoiceNames(): readonly string[] {
  const [names, setNames] = useState(readVoiceNames);
  useEffect(() => {
    if (!isSpeechAvailable()) return;
    const synth = globalThis.speechSynthesis;
    const update = () => setNames(readVoiceNames());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, []);
  return names;
}
