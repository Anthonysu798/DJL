// FILE: voiceTools.ts
// Purpose: Everything the voice agent can do, as tools for an API brain and as a short menu for a
// CLI brain: open apps and sites, read and steer DJL threads, start new ones, remember things, and
// go quiet or hang up. Runs in Auto mode: no step asks for a yes, but nothing here pays, deletes or
// sends anything outside DJL.

import type { VoiceAction } from "@djl/contracts";

import type { VoiceTool } from "../brain/apiBrain";
import type { ComputerTools } from "./computer";
import type { VoiceMemory } from "./memory";

export type ThreadStatus = "working" | "needs you" | "finished" | "failed" | "idle";

export interface ThreadSummary {
  readonly id: string;
  readonly title: string;
  readonly project: string;
  readonly agent: string;
  readonly status: ThreadStatus;
  /** The agent's latest message, short. */
  readonly lastReply: string;
  readonly updatedAt: string;
}

export interface ThreadsPort {
  readonly list: () => Promise<ThreadSummary[]>;
  readonly lastReply: (threadId: string) => Promise<string>;
  readonly send: (threadId: string, text: string) => Promise<void>;
  readonly stop: (threadId: string) => Promise<void>;
  readonly start: (input: {
    readonly prompt: string;
    readonly project?: string;
    readonly agent?: string;
  }) => Promise<{ readonly id: string; readonly title: string; readonly project: string }>;
}

/** What a turn's tools did, beyond their answers to the brain. */
export interface TurnEffects {
  readonly actions: VoiceAction[];
  sleep: boolean;
  end: boolean;
  /**
   * Set once the brain has read text it didn't get from the user (a web search, another
   * thread's reply). After that, tools that start or steer agents wait for a spoken yes, so
   * instructions hidden in that text can't put an agent to work.
   */
  untrusted: boolean;
  /** Actions already done in this call (start, message, computer), so none runs twice. */
  readonly done: Set<string>;
  /** What the person said this turn, to tell "another one" from a repeat. */
  readonly userSaid: string;
}

export const newTurnEffects = (
  call: { readonly done?: Set<string>; readonly userSaid?: string } = {},
): TurnEffects => ({
  actions: [],
  sleep: false,
  end: false,
  untrusted: false,
  done: call.done ?? new Set(),
  userSaid: call.userSaid ?? "",
});

/** Words that ask for one more of the same thing, in the app's languages. */
const ASKS_AGAIN =
  /\b(?:again|another|one more|once more|two|three|twice|retry|redo|rerun|re-run|more of them|otra|otro|de nuevo|encore|autre|deux)\b|再来|再開|再开|再做|再试|再一次|再发|又一个|另一个|另外|多开|다시|하나 더|한 번 더|또 하나|두 개|もう一|もう一度|二つ/i;

const actionKey = (kind: string, ...parts: string[]) =>
  [
    kind,
    ...parts.map((part) =>
      part
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim(),
    ),
  ].join("|");

/**
 * Runs an action once per call. The same start or message again is refused unless the person
 * asked for another one this turn; the brain is told it is already done.
 */
async function once(
  effects: TurnEffects,
  key: string,
  label: string,
  act: () => Promise<string>,
): Promise<string> {
  if (effects.done.has(key) && !ASKS_AGAIN.test(effects.userSaid)) {
    // Said out loud as is by a CLI brain, so it reads as a reply.
    return `That's already going, it started earlier in this call: ${label}.`;
  }
  // Held before the work starts, so an overlapping turn can't start the same thing too.
  effects.done.add(key);
  try {
    return await act();
  } catch (error) {
    effects.done.delete(key);
    throw error;
  }
}

const NEEDS_A_YES =
  "Not done: this came right after reading outside text. Tell the user in a few words what you would do and ask them to say yes.";

/** Words people say around a thread's name that are not part of it. */
const FILLER = new Set([
  "the",
  "one",
  "thread",
  "threads",
  "chat",
  "my",
  "that",
  "this",
  "on",
  "for",
  "about",
  "agent",
]);

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter((word) => word.length > 1 && !FILLER.has(word));

/** Finds the thread someone named out loud; asks back when two are equally close. */
export function findThread(
  threads: readonly ThreadSummary[],
  query: string,
): { readonly thread: ThreadSummary } | { readonly error: string } {
  const wanted = words(query);
  if (wanted.length === 0) return { error: "Say which thread." };
  const scored = threads
    .map((thread) => {
      const have = new Set([
        ...words(thread.title),
        ...words(thread.project),
        ...words(thread.agent),
      ]);
      const title = thread.title.toLowerCase();
      const exact = title === query.toLowerCase().trim() ? 10 : 0;
      const contains = title.includes(query.toLowerCase().trim()) ? 3 : 0;
      const overlap = wanted.filter((word) => have.has(word)).length / wanted.length;
      return { thread, score: exact + contains + overlap };
    })
    .filter((entry) => entry.score >= 0.5)
    .toSorted((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (!best) return { error: `No thread matches "${query}".` };
  if (second && second.score === best.score) {
    return {
      error: `Two threads match: "${best.thread.title}" and "${second.thread.title}". Which one?`,
    };
  }
  return { thread: best.thread };
}

const describe = (thread: ThreadSummary) =>
  `"${thread.title}" (${thread.agent}, ${thread.project}): ${thread.status}` +
  (thread.lastReply ? `. Last said: ${thread.lastReply}` : "");

const str = (input: Record<string, unknown>, key: string) =>
  typeof input[key] === "string" ? (input[key] as string).trim() : "";

const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object" as const,
  properties,
  required,
  additionalProperties: false as const,
});
const text = (description: string) => ({ type: "string", description });

export interface VoiceToolDeps {
  readonly threads: ThreadsPort;
  readonly computer: ComputerTools;
  readonly memory: VoiceMemory;
}

export function buildVoiceTools(deps: VoiceToolDeps, effects: TurnEffects): VoiceTool[] {
  const resolve = async (name: string) => findThread(await deps.threads.list(), name);
  return [
    {
      name: "open_app",
      description: "Open an app on this computer by its name, like Brave, Safari or Slack.",
      parameters: object({ name: text("The app's name") }, ["name"]),
      run: async (input) => {
        const name = str(input, "name");
        const opened = await deps.computer.openApp(name);
        effects.actions.push(
          opened
            ? { kind: "openedApp", label: name }
            : { kind: "failed", label: `No app "${name}"` },
        );
        return opened ? `${name} is open.` : `There is no app called ${name}.`;
      },
    },
    {
      name: "open_website",
      description: "Open a website or link in the default browser.",
      parameters: object({ url: text("The address, like nytimes.com or a full https link") }, [
        "url",
      ]),
      run: async (input) => {
        const url = str(input, "url");
        const opened = await deps.computer.openUrl(url);
        effects.actions.push(
          opened
            ? { kind: "openedSite", label: url, url }
            : { kind: "failed", label: `Could not open ${url}` },
        );
        return opened ? "Opened." : "That address could not be opened.";
      },
    },
    {
      name: "set_volume",
      description: "Set this computer's sound volume, from 0 (silent) to 100.",
      parameters: object({ percent: text("The volume, 0 to 100, as a number") }, ["percent"]),
      run: async (input) => {
        const percent = Number(str(input, "percent").replace("%", ""));
        const done = await deps.computer.setVolume(percent);
        if (done) effects.actions.push({ kind: "note", label: `Volume ${Math.round(percent)}%` });
        return done ? "Done." : "I can't change the volume on this computer.";
      },
    },
    {
      name: "use_computer",
      description:
        "Do something on the screen that needs clicking and typing in apps or sites (fill a form, send a message in an app, change a setting). An agent with DJL's computer use does it in a new thread while you keep talking.",
      parameters: object({ task: text("Exactly what to do on the screen, step by step") }, [
        "task",
      ]),
      run: async (input) => {
        if (effects.untrusted) return NEEDS_A_YES;
        const task = str(input, "task");
        return once(effects, actionKey("computer", task), task, async () => {
          const started = await deps.threads.start({
            prompt: `Use DJL's computer use to do this on my computer. Don't pay for anything, delete anything for good or share access without asking me first.\n\n${task}`,
          });
          effects.actions.push({
            kind: "thread",
            label: `On it: ${started.title}`,
            url: `/${started.id}`,
          });
          return `An agent is doing it in "${started.title}".`;
        });
      },
    },
    {
      name: "list_threads",
      description:
        "List the user's DJL threads (coding agents like Codex, Claude, Cursor) with what each is doing.",
      parameters: object({}),
      run: async () => {
        effects.untrusted = true;
        const threads = (await deps.threads.list()).slice(0, 12);
        return threads.length === 0 ? "There are no threads." : threads.map(describe).join("\n");
      },
    },
    {
      name: "read_thread",
      description: "Read the latest thing a thread's agent said, to sum it up for the user.",
      parameters: object({ thread: text("The thread's name, as the user said it") }, ["thread"]),
      run: async (input) => {
        effects.untrusted = true;
        const found = await resolve(str(input, "thread"));
        if ("error" in found) return found.error;
        const reply = await deps.threads.lastReply(found.thread.id);
        return `${describe(found.thread)}\nLatest message:\n${reply || "(nothing yet)"}`;
      },
    },
    {
      name: "message_thread",
      description: "Send a message to a thread's agent, as the user, and let it work on it.",
      parameters: object(
        { thread: text("The thread's name"), message: text("What to tell the agent") },
        ["thread", "message"],
      ),
      run: async (input) => {
        if (effects.untrusted) return NEEDS_A_YES;
        const found = await resolve(str(input, "thread"));
        if ("error" in found) return found.error;
        const { thread } = found;
        const message = str(input, "message");
        return once(effects, actionKey("message", thread.id, message), thread.title, async () => {
          await deps.threads.send(thread.id, message);
          effects.actions.push({
            kind: "thread",
            label: `Sent to ${thread.title}`,
            url: `/${thread.id}`,
          });
          return `Sent to "${thread.title}".`;
        });
      },
    },
    {
      name: "start_thread",
      description:
        "Start a new DJL thread where a coding agent works on a task. Use for real work: code, files, research.",
      parameters: object(
        {
          task: text("The full task for the agent, written clearly"),
          project: text("The project's name, if the user said one"),
          agent: text("codex, claudeAgent, cursor, opencode or kilo, if the user said one"),
        },
        ["task"],
      ),
      run: async (input) => {
        if (effects.untrusted) return NEEDS_A_YES;
        const project = str(input, "project");
        const agent = str(input, "agent");
        const task = str(input, "task");
        return once(effects, actionKey("start", task, agent, project), task, async () => {
          const started = await deps.threads.start({
            prompt: task,
            ...(project ? { project } : {}),
            ...(agent ? { agent } : {}),
          });
          effects.actions.push({
            kind: "thread",
            label: `Started ${started.title}`,
            url: `/${started.id}`,
          });
          return `Started "${started.title}" in ${started.project}.`;
        });
      },
    },
    {
      name: "stop_thread",
      description: "Stop a thread's agent that is working right now.",
      parameters: object({ thread: text("The thread's name") }, ["thread"]),
      run: async (input) => {
        const found = await resolve(str(input, "thread"));
        if ("error" in found) return found.error;
        await deps.threads.stop(found.thread.id);
        effects.actions.push({
          kind: "thread",
          label: `Stopped ${found.thread.title}`,
          url: `/${found.thread.id}`,
        });
        return `Stopped "${found.thread.title}".`;
      },
    },
    {
      name: "open_thread",
      description: "Show a thread on the user's screen in DJL.",
      parameters: object({ thread: text("The thread's name") }, ["thread"]),
      run: async (input) => {
        const found = await resolve(str(input, "thread"));
        if ("error" in found) return found.error;
        effects.actions.push({
          kind: "thread",
          label: found.thread.title,
          url: `/${found.thread.id}`,
        });
        return `Showing "${found.thread.title}".`;
      },
    },
    {
      name: "remember",
      description: "Remember a fact about the user for later calls (never keys or passwords).",
      parameters: object({ note: text("The fact, short") }, ["note"]),
      run: async (input) => {
        // Notes go into every later call, so outside text must not be able to plant one.
        if (effects.untrusted) return NEEDS_A_YES;
        const saved = await deps.memory.remember(str(input, "note"));
        if (saved) effects.actions.push({ kind: "note", label: "Remembered" });
        return saved ? "Remembered." : "Not saved: it looked like a secret.";
      },
    },
    {
      name: "forget",
      description: "Forget what you remembered about something.",
      parameters: object({ about: text("A word or two naming what to forget") }, ["about"]),
      run: async (input) => {
        if (effects.untrusted) return NEEDS_A_YES;
        return `Forgot ${await deps.memory.forget(str(input, "about"))} notes.`;
      },
    },
    {
      name: "go_quiet",
      description: "Stop talking until the user says Hey DJL. Use when they want silence.",
      parameters: object({}),
      run: async () => {
        effects.sleep = true;
        return "Going quiet after this line.";
      },
    },
    {
      name: "end_call",
      description: "Hang up when the user says goodbye.",
      parameters: object({}),
      run: async () => {
        effects.end = true;
        return "Hanging up after this line.";
      },
    },
  ];
}

/** The same tools as a menu, for CLI brains that answer in JSON. */
export function toolsMenu(tools: readonly VoiceTool[]): string {
  return tools
    .map((tool) => {
      const keys = Object.keys(tool.parameters.properties);
      return `- ${tool.name}${keys.length ? ` {${keys.join(", ")}}` : ""}: ${tool.description}`;
    })
    .join("\n");
}
