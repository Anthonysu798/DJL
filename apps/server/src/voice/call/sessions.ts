// FILE: sessions.ts
// Purpose: The memory of each open call: what was said (bounded), whether it is asleep, and its
// latest turn number, so a stale answer from an older turn can never speak.

import type { VoiceAction } from "@djl/contracts";

import type { BrainTurn } from "../brain/apiBrain";

const MAX_TURNS = 24;
const MAX_RECENT_LINES = 6;
const MAX_CALLS = 4;
const IDLE_MS = 30 * 60_000;

export interface CallSession {
  readonly id: string;
  history: BrainTurn[];
  recentLines: string[];
  asleep: boolean;
  latestTurn: number;
  lastActiveAt: number;
  /** Actions already done in this call, so a later turn can't redo them by mistake. */
  readonly done: Set<string>;
  /** Alphabets the person has spoken in this call (see heardFilter). */
  readonly spokenScripts: Set<string>;
  /** The turn in progress; a newer turn stops it and waits for it to put its words away. */
  running:
    | {
        readonly abort: AbortController;
        /** Settles once the turn has written what it will write to the history. */
        readonly settled: Promise<void>;
        readonly release: () => void;
        /** True while its brain runs, the only time it still writes after being stopped. */
        thinking: boolean;
        /** The newer turn stopped waiting for it: it must write nothing. */
        late: boolean;
      }
    | undefined;
  /** The last question was cut off before its answer was said. */
  unanswered: boolean;
}

export function callSessions(now: () => number = Date.now) {
  const calls = new Map<string, CallSession>();
  const prune = () => {
    for (const [id, call] of calls) {
      if (now() - call.lastActiveAt > IDLE_MS) calls.delete(id);
    }
    while (calls.size > MAX_CALLS) {
      const oldest = [...calls.values()].toSorted((a, b) => a.lastActiveAt - b.lastActiveAt)[0];
      if (!oldest) break;
      calls.delete(oldest.id);
    }
  };
  return {
    get: (id: string): CallSession => {
      prune();
      let call = calls.get(id);
      if (!call) {
        call = {
          id,
          history: [],
          recentLines: [],
          asleep: false,
          latestTurn: -1,
          lastActiveAt: now(),
          done: new Set(),
          spokenScripts: new Set(),
          running: undefined,
          unanswered: false,
        };
        calls.set(id, call);
      }
      call.lastActiveAt = now();
      return call;
    },
    end: (id: string) => {
      calls.delete(id);
    },
    /**
     * Adds what was said, and what DJL did, so the brain knows those requests are handled; keeps
     * the history short and starting with the user.
     */
    record: (
      call: CallSession,
      heard: string,
      said: string,
      actions: readonly VoiceAction[] = [],
    ) => {
      if (heard) call.history.push({ role: "user", text: heard });
      const did = actions
        .filter((action) => action.kind !== "failed")
        .map((action) => action.label)
        .join("; ");
      if (said || did) {
        call.history.push({
          role: "assistant",
          text: did ? `${said} [Done: ${did}]`.trim() : said,
        });
        if (said) call.recentLines = [...call.recentLines, said].slice(-MAX_RECENT_LINES);
      }
      call.history = call.history.slice(-MAX_TURNS);
      while (call.history[0]?.role === "assistant") call.history.shift();
    },
    size: () => calls.size,
  };
}
