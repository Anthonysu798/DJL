// FILE: speechGuard.ts
// Purpose: Makes a brain's reply sound like a person talking: two sentences at most, no markdown,
// code, paths, links or lists, no stock assistant phrases, and never the same line twice in a row.

const MAX_SENTENCES = 2;
const MAX_WORDS = 40;

const STOCK_SENTENCES = [
  /^(certainly|absolutely|of course|sure thing|great question|good question|happy to help)[!.,]*$/i,
  /\b(i'?d be (happy|glad) to help|i hope (this|that) helps|feel free to|let me know if|is there anything else)\b/i,
  /\b(as an (ai|assistant|language model))\b/i,
];
const STOCK_OPENERS = /^(certainly|absolutely|of course|sure thing|great question)[!,.]\s+/i;

function stripTrailingPunctuation(match: string, replacement: string): string {
  const trailing = /[.,!?)]+$/.exec(match)?.[0] ?? "";
  return replacement + trailing;
}

function plainText(text: string): string {
  return (
    text
      .replace(/```[\s\S]*?```/g, " ")
      // The call history marks what DJL did; a brain copying that marker must not read it out.
      .replace(/\[Done:[^\n]*\]/gi, " ")
      .replace(/`[^`]*`/g, "it")
      .replace(/https?:\/\/\S+/g, (match) => stripTrailingPunctuation(match, "the link"))
      .replace(/(^|\s)(~\/|\/)[\w.\-/]+/g, (match, lead: string) =>
        stripTrailingPunctuation(match, `${lead}your project`),
      )
      .replace(/\*\*|__|^#+\s*/gm, "")
      .replace(/[*_~]/g, "")
      // Emoji and pictographs are never read aloud well.
      .replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "")
  );
}

const isItem = (line: string) => /^\s*([-*•]|\d+[.)])\s+/.test(line);

function withoutLists(text: string): string {
  const lines = text.split("\n");
  const prose = lines.filter((line) => !isItem(line) && line.trim()).join(" ");
  if (prose.trim()) return prose;
  return lines
    .filter(isItem)
    .map((line) => line.replace(/^\s*([-*•]|\d+[.)])\s+/, "").replace(/[.;]+$/, ""))
    .join(", ");
}

function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|(?<=[。！？])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function withoutStock(sentence: string): string {
  if (/^as an (ai|assistant|language model)\b/i.test(sentence)) {
    const after = sentence.split(/,\s+but\s+/i).at(-1);
    if (after && after !== sentence) return after.charAt(0).toUpperCase() + after.slice(1);
    return "";
  }
  if (STOCK_SENTENCES.some((pattern) => pattern.test(sentence))) return "";
  return sentence.replace(STOCK_OPENERS, "");
}

function capWords(sentence: string): string {
  const words = sentence.split(/\s+/);
  if (words.length <= MAX_WORDS) return sentence;
  return `${words
    .slice(0, MAX_WORDS)
    .join(" ")
    .replace(/[,;:]+$/, "")}.`;
}

const normalize = (line: string) =>
  line
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** One sentence made fit to say, for a reply spoken while it is written; "" when nothing is left. */
export function guardSentence(sentence: string): string {
  const plain = plainText(sentence)
    .replace(/^\s*([-*•]|\d+[.)])\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain ? capWords(withoutStock(plain)).trim() : "";
}

/** `recent` is what it said lately, newest last. */
export function guardSpeech(text: string, recent: readonly string[]): string {
  const sentences = sentencesOf(withoutLists(plainText(text)).replace(/\s+/g, " "))
    .map(withoutStock)
    .filter(Boolean)
    .slice(0, MAX_SENTENCES)
    .map(capWords);
  let spoken = sentences.join(" ").trim();
  if (spoken && recent.some((line) => normalize(line) === normalize(spoken))) {
    spoken = spoken.replace(/([.!?。！？]?)$/, (end) => `, again${end || "."}`);
  }
  return spoken;
}
