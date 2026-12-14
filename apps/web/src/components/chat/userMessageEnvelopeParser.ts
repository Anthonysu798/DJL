// FILE: userMessageEnvelopeParser.ts
// Purpose: Finds the wrappers coding tools put around parts of a user turn (Claude Code's pasted
//          text and `!` shell runs, an agent team's teammate messages, CI notices, Codex voice
//          requests, element picks) so the transcript can show each as what it is instead of raw
//          `<tag>` markup. Chats brought in from those tools carry them.
// Layer: Web chat presentation logic (pure)
// Exports: parseUserMessageEnvelopes, UserMessageSegment

export type UserMessageNoteKind = "teammate" | "ci" | "voice" | "answer" | "element";

export type UserMessageSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "pasted"; readonly text: string }
  | {
      readonly kind: "shell";
      readonly command: string | null;
      readonly output: string;
      readonly error: string;
    }
  | {
      readonly kind: "note";
      readonly note: UserMessageNoteKind;
      readonly text: string;
      /** Who or what it is from, when the wrapper says (a teammate's name). */
      readonly label: string | null;
      /** A colour the tool gave it (a teammate's colour), as a plain CSS colour name. */
      readonly color: string | null;
    };

const ENVELOPE_TAGS = [
  "pasted_content",
  "teammate-message",
  "ci-monitor-event",
  "bash-input",
  "bash-stdout",
  "bash-stderr",
  "launch-selected-element",
  "realtime_delegation",
  "send_user_message_question_reply",
] as const;

type EnvelopeTag = (typeof ENVELOPE_TAGS)[number];

const TAG_ALTERNATION = ENVELOPE_TAGS.join("|");
// A closing tag may repeat the opening's attributes (`</pasted_content id="c90a">`).
const ENVELOPE = new RegExp(
  `<(${TAG_ALTERNATION})((?:\\s+[a-zA-Z_:-]+="[^"]*")*)\\s*>([\\s\\S]*?)<\\/\\1(?:\\s[^>]*)?>`,
  "g",
);
const MIGHT_HAVE_ENVELOPE = new RegExp(`<(?:${TAG_ALTERNATION})[\\s>]`);
const NESTED_TAG = /<\/?[a-zA-Z_][\w:-]*(?:\s[^>]*)?>/g;
function noteKindOf(tag: EnvelopeTag): UserMessageNoteKind | null {
  switch (tag) {
    case "teammate-message":
      return "teammate";
    case "ci-monitor-event":
      return "ci";
    case "realtime_delegation":
      return "voice";
    case "send_user_message_question_reply":
      return "answer";
    case "launch-selected-element":
      return "element";
    default:
      return null;
  }
}

function attributes(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of raw.matchAll(/([a-zA-Z_:-]+)="([^"]*)"/g)) {
    result[match[1]!] = match[2]!;
  }
  return result;
}

// Claude Code stores a shell run's output HTML-escaped (`->` as `-&gt;`).
const ENTITIES: Readonly<Record<string, string>> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&amp;": "&",
};

function unescapeEntities(text: string): string {
  return text.replace(/&(?:lt|gt|quot|#39|apos|amp);/g, (entity) => ENTITIES[entity] ?? entity);
}

/** Drops blank lines a wrapper leaves at its edges, keeping the text's own layout. */
function trimBlankEdges(text: string): string {
  return text
    .replace(/^\s*\n/, "")
    .replace(/\n\s*$/, "")
    .replace(/^\n+|\n+$/g, "");
}

/**
 * The message as text and wrapped parts, in order, or null when it has no wrapper (the
 * transcript then shows it as before). Unknown tags, like HTML a person pasted, stay text.
 */
export function parseUserMessageEnvelopes(text: string): UserMessageSegment[] | null {
  if (!MIGHT_HAVE_ENVELOPE.test(text)) return null;
  const segments: UserMessageSegment[] = [];
  let cursor = 0;
  let found = false;
  const pushText = (value: string) => {
    if (value.trim()) segments.push({ kind: "text", text: trimBlankEdges(value) });
  };
  for (const match of text.matchAll(ENVELOPE)) {
    found = true;
    const index = match.index ?? 0;
    const between = text.slice(cursor, index);
    cursor = index + match[0].length;
    const tag = match[1] as EnvelopeTag;
    const body = match[3] ?? "";
    const previous = segments.at(-1);
    // A shell run is its command followed by what it printed: one block.
    if (
      (tag === "bash-stdout" || tag === "bash-stderr") &&
      previous?.kind === "shell" &&
      !between.trim()
    ) {
      segments[segments.length - 1] = {
        ...previous,
        ...(tag === "bash-stdout"
          ? { output: unescapeEntities(trimBlankEdges(body)) }
          : { error: unescapeEntities(trimBlankEdges(body)) }),
      };
      continue;
    }
    pushText(between);
    if (tag === "pasted_content") {
      segments.push({ kind: "pasted", text: trimBlankEdges(body) });
    } else if (tag === "bash-input") {
      segments.push({
        kind: "shell",
        command: unescapeEntities(body.trim()),
        output: "",
        error: "",
      });
    } else if (tag === "bash-stdout" || tag === "bash-stderr") {
      segments.push({
        kind: "shell",
        command: null,
        output: tag === "bash-stdout" ? unescapeEntities(trimBlankEdges(body)) : "",
        error: tag === "bash-stderr" ? unescapeEntities(trimBlankEdges(body)) : "",
      });
    } else {
      const note = noteKindOf(tag);
      if (!note) continue;
      const attrs = attributes(match[2] ?? "");
      segments.push({
        kind: "note",
        note,
        // A picked element's markup is the point; anywhere else nested tags are just framing.
        text: trimBlankEdges(
          note === "element" ? body : unescapeEntities(body.replace(NESTED_TAG, "")),
        ),
        label: attrs.teammate_id ?? null,
        color: /^[a-z]{3,20}$/i.test(attrs.color ?? "") ? attrs.color! : null,
      });
    }
  }
  if (!found) return null;
  pushText(text.slice(cursor));
  return segments;
}
