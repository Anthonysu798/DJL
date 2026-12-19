// FILE: memory.ts
// Purpose: What the voice agent remembers about the person between calls, as short notes in one
// private file. Anything that looks like a key, password or card number is refused.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const MAX_NOTES = 100;
const MAX_NOTE_CHARS = 300;

const LOOKS_SECRET = [
  /\b(sk|pk|rk)-[A-Za-z0-9_-]{12,}/,
  /\b[A-Za-z0-9_-]{32,}\b/,
  /\b(?:\d[ -]?){13,19}\b/,
  /\b(password|passcode|api key|secret|token)\b/i,
];

export function looksSecret(text: string): boolean {
  return LOOKS_SECRET.some((pattern) => pattern.test(text));
}

export interface VoiceMemory {
  readonly notes: () => Promise<string[]>;
  /** Returns false when the note was refused. */
  readonly remember: (note: string) => Promise<boolean>;
  /** Removes notes that mention `about`; returns how many. */
  readonly forget: (about: string) => Promise<number>;
}

export function fileMemory(path: string): VoiceMemory {
  const load = async (): Promise<string[]> => {
    try {
      const parsed = JSON.parse(await readFile(path, "utf8")) as unknown;
      return Array.isArray(parsed) ? parsed.filter((note) => typeof note === "string") : [];
    } catch {
      return [];
    }
  };
  const save = async (notes: string[]) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(notes, null, 2), { mode: 0o600 });
  };
  return {
    notes: load,
    remember: async (raw) => {
      const note = raw.replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_CHARS);
      if (!note || looksSecret(note)) return false;
      const notes = (await load()).filter((existing) => existing !== note);
      await save([...notes, note].slice(-MAX_NOTES));
      return true;
    },
    forget: async (about) => {
      const needle = about.toLowerCase().trim();
      if (!needle) return 0;
      const notes = await load();
      const kept = notes.filter((note) => !note.toLowerCase().includes(needle));
      await save(kept);
      return notes.length - kept.length;
    },
  };
}
