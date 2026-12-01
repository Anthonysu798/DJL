// FILE: speech.ts
// Purpose: Read text aloud with the browser's speechSynthesis (Electron uses the system voices).
//          One speaker at a time: a new read stops the one before. Also turns a markdown reply
//          into text worth hearing.
// Layer: Web utility
// Exports: toSpeakableText, speak, stopSpeaking, isSpeechAvailable, messageSpeechKey,
//          useSpeakingKey, readSpeakingKey, useSpeechVoiceNames

import { useEffect, useState, useSyncExternalStore } from "react";

export const SPEAKABLE_TEXT_LIMIT = 4000;
const RATE_MIN = 0.5;
const RATE_MAX = 2;

/**
 * Markdown to plain speech: code blocks become `codeOmitted`, links and images read as their
 * label, marks go, tables read row by row, whitespace collapses, and the result stops at
 * {@link SPEAKABLE_TEXT_LIMIT} characters, at a sentence end when there is one.
 */
export function toSpeakableText(
  markdown: string,
  options: { readonly codeOmitted?: string } = {},
): string {
  const codeOmitted = options.codeOmitted ?? "code omitted";
  const text = markdown
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^\1[^\n]*$|(?![\s\S]))/gm, ` ${codeOmitted}. `)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<((?:https?|mailto):[^>\s]+)>/g, "$1")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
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
  if (/^\|?[\s:|-]*-[\s:|-]*\|?$/.test(trimmed) && /[-|]/.test(trimmed)) return "";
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
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1$2")
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, "$1$2")
    .replace(/~~(.+?)~~/g, "$1");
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

// The one read in progress, and who started it.
let current: { utterance: SpeechSynthesisUtterance; key: string } | null = null;
const listeners = new Set<() => void>();

function setCurrent(next: typeof current): void {
  current = next;
  for (const listener of listeners) listener();
}

export interface SpeakOptions {
  readonly voiceName?: string | null;
  readonly rate?: number;
  /** Who is reading, e.g. `${threadId}:${messageId}`; buttons use it to show Stop. */
  readonly key?: string;
  readonly onEnd?: () => void;
}

export function speak(text: string, options: SpeakOptions = {}): { stop(): void } {
  if (!isSpeechAvailable()) return { stop: () => {} };
  const synth = globalThis.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = options.voiceName
    ? synth.getVoices().find((entry) => entry.name === options.voiceName)
    : undefined;
  if (voice) utterance.voice = voice;
  utterance.rate = Math.min(RATE_MAX, Math.max(RATE_MIN, options.rate ?? 1));
  const finish = () => {
    // A cancelled read ends after the next one started; only the read in progress clears.
    if (current?.utterance !== utterance) return;
    setCurrent(null);
    options.onEnd?.();
  };
  utterance.addEventListener("end", finish);
  utterance.addEventListener("error", finish);
  setCurrent({ utterance, key: options.key ?? "" });
  synth.speak(utterance);
  return {
    stop: () => {
      if (current?.utterance !== utterance) return;
      setCurrent(null);
      synth.cancel();
    },
  };
}

/** Stops the read in progress; with a prefix, only one whose key starts with it. */
export function stopSpeaking(keyPrefix?: string): void {
  if (!current) return;
  if (keyPrefix !== undefined && !current.key.startsWith(keyPrefix)) return;
  setCurrent(null);
  if (isSpeechAvailable()) globalThis.speechSynthesis.cancel();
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

/** The key of the read in progress, or null. */
export function useSpeakingKey(): string | null {
  return useSyncExternalStore(subscribe, readSpeakingKey, () => null);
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
