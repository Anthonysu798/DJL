// FILE: speechStream.ts
// Purpose: Cuts a reply into sentences while the brain is still writing it, so the first one can
// be voiced and played before the rest exists. Each sentence gets the same clean-up as a whole
// reply (no markdown, links, lists or stock assistant lines). A long first clause goes out on its
// own, so the voice starts sooner. Each part of the reply (before and after a search, say) has
// its own sentence cap, and the whole reply a larger one.

import { guardSentence } from "./speechGuard";

/**
 * Where a sentence ends: end punctuation (with any closing marks) before a space or a line break,
 * Chinese and Japanese end marks right away, or a line break. "3.50" and "v2.1" never match.
 */
const BOUNDARY = /[.!?…]+[*_"'”’)\]]*(?=\s)|[。！？]+[”’」』）]*|\n+/g;
const DONE_MARKER = /\[Done:[^\n]*?\]/gi;
/** A pause inside a sentence, where a first clause can end. */
const CLAUSE = /[,;:—–](?=\s)/g;
const FIRST_CLAUSE_WORDS = 4;

export interface SpeechSplitter {
  /** Adds what the brain wrote next; returns sentences now ready to say. */
  push: (text: string) => string[];
  /** The brain is done: returns whatever is left. */
  finish: () => string[];
}

export function speechSplitter(options: {
  /** Sentences per part of the reply; the whole reply gets twice as many. */
  readonly maxSentences: number;
}): SpeechSplitter {
  let buffer = "";
  let said = 0;
  let saidInPart = 0;

  const accept = (raw: string): string[] => {
    if (saidInPart >= options.maxSentences || said >= options.maxSentences * 2) return [];
    const sentence = guardSentence(raw);
    if (!sentence) return [];
    said += 1;
    saidInPart += 1;
    return [sentence];
  };

  /** Before anything is said, a first clause long enough to say on its own. */
  const firstClause = (text: string): number => {
    if (said > 0) return 0;
    for (const match of text.matchAll(CLAUSE)) {
      const end = (match.index ?? 0) + match[0].length;
      if (text.slice(0, end).trim().split(/\s+/).length >= FIRST_CLAUSE_WORDS) return end;
    }
    return 0;
  };

  const take = (final: boolean): string[] => {
    buffer = buffer.replace(DONE_MARKER, " ");
    // A [Done: …] marker still being written can hold a full stop; wait until it closes.
    const open = buffer.search(/\[Done:/i);
    const searchable = open >= 0 ? buffer.slice(0, open) : buffer;
    const out: string[] = [];
    let start = 0;
    for (const match of searchable.matchAll(BOUNDARY)) {
      const end = (match.index ?? 0) + match[0].length;
      out.push(...accept(searchable.slice(start, end)));
      start = end;
      if (match[0].includes("\n")) saidInPart = 0;
    }
    const clause = firstClause(searchable.slice(start));
    if (clause > 0) {
      out.push(...accept(searchable.slice(start, start + clause)));
      start += clause;
    }
    buffer = buffer.slice(start);
    if (final) {
      if (open < 0 || !buffer.trim().startsWith("[Done:")) out.push(...accept(buffer));
      buffer = "";
    }
    return out;
  };

  return {
    push: (text) => {
      buffer += text;
      return take(false);
    },
    finish: () => take(true),
  };
}
