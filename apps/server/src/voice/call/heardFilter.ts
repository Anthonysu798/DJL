// FILE: heardFilter.ts
// Purpose: Throws away what a transcriber made up. Given noise, a short mumble or silence,
// speech-to-text models often return filler ("Hmm"), stock phrases from the videos they learned
// on ("Thanks for watching!", "감사합니다"), a stray word in some other language ("그리고"), or far
// more words than anyone could have said in the time. None of that should reach the brain.

export type HeardJudgement =
  | { readonly keep: true; readonly text: string }
  | {
      readonly keep: false;
      readonly reason: "empty" | "filler" | "madeUp" | "otherLanguage" | "tooMany" | "unasked";
    };

/** Sounds people make between words, in the app's languages. */
const FILLERS = new Set([
  "um",
  "umm",
  "uh",
  "uhh",
  "uhm",
  "hmm",
  "hm",
  "mm",
  "mmm",
  "mhm",
  "ah",
  "oh",
  "er",
  "erm",
  "eh",
  "huh",
  "ha",
  "euh",
  "bah",
  "ehm",
  "嗯",
  "啊",
  "呃",
  "哦",
  "额",
  "음",
  "어",
  "아",
  "으",
  "흠",
  "えー",
  "えっと",
  "あの",
  "あ",
  "ん",
]);

/** Whole results that are, in a call, almost always made up from noise. */
const MADE_UP = new Set([
  "thank you",
  "thanks",
  "thank you very much",
  "thanks for watching",
  "thank you for watching",
  "thank you so much for watching",
  "please subscribe",
  "like and subscribe",
  "you",
  "so",
  "bye",
  "bye bye",
  "goodbye",
  "good bye",
  "ok bye",
  "okay bye",
  "the end",
  "subtitles by the amaraorg community",
  "그리고",
  "감사합니다",
  "고맙습니다",
  "시청해주셔서 감사합니다",
  "구독과 좋아요 부탁드립니다",
  "안녕",
  "안녕히 계세요",
  "ご視聴ありがとうございました",
  "ありがとうございました",
  "ありがとう",
  "またね",
  "谢谢观看",
  "谢谢",
  "谢谢大家",
  "再见",
  "拜拜",
  "字幕由amaraorg社区提供",
  "gracias",
  "gracias por ver",
  "merci",
  "merci davoir regardé",
  "sous-titres réalisés par la communauté damaraorg",
]);

type Script = "latin" | "hangul" | "han" | "kana";

/** One-word replies and commands in the app's languages, always worth hearing. */
const SHORT_REPLIES = new Set([
  "yes",
  "no",
  "ok",
  "okay",
  "stop",
  "wait",
  "sure",
  "cancel",
  "yeah",
  "nope",
  "thanks",
  "hey",
  "네",
  "예",
  "아니",
  "아니요",
  "응",
  "그래",
  "잠깐",
  "멈춰",
  "好",
  "好的",
  "是",
  "不",
  "对",
  "不是",
  "停",
  "等等",
  "行",
  "はい",
  "いいえ",
  "うん",
  "ちょっと",
  "止めて",
  "sí",
  "si",
  "vale",
  "para",
  "oui",
  "non",
  "arrête",
  "attends",
  "daccord",
]);
/** A word from less voice than this, unasked, is most likely a hum or a click made into a word. */
const SHORT_SOUND_MS = 400;

/** Short English words people say to an assistant whatever their app's language. */
const COMMON_ENGLISH = new Set([
  "yes",
  "no",
  "ok",
  "okay",
  "stop",
  "wait",
  "sure",
  "cancel",
  "hello",
  "hi",
  "hey",
  "yeah",
  "nope",
]);

const SCRIPTS: ReadonlyArray<readonly [Script, RegExp]> = [
  ["latin", /\p{Script=Latin}/u],
  ["hangul", /\p{Script=Hangul}/u],
  ["kana", /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ["han", /\p{Script=Han}/u],
];

/** Alphabets each app language is written in. */
function scriptsFor(language: string): ReadonlySet<Script> | null {
  const base = language.toLowerCase().split(/[-_]/)[0] ?? "";
  if (base === "zh") return new Set(["han"]);
  if (base === "ja") return new Set(["kana", "han"]);
  if (base === "ko") return new Set(["hangul", "han"]);
  if (["en", "es", "fr", "de", "pt", "it", "nl"].includes(base)) return new Set(["latin"]);
  return null;
}

export function mainScript(text: string): Script | null {
  const counts = new Map<Script, number>();
  for (const char of text) {
    for (const [script, pattern] of SCRIPTS) {
      if (pattern.test(char)) {
        counts.set(script, (counts.get(script) ?? 0) + 1);
        break;
      }
    }
  }
  let best: Script | null = null;
  let bestCount = 0;
  for (const [script, count] of counts) {
    if (count > bestCount) {
      best = script;
      bestCount = count;
    }
  }
  return best;
}

/** Words, counting Chinese and Japanese characters as about half a word each. */
export function wordCount(text: string): number {
  const cjk = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
  const rest = text
    .replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return rest + cjk / 2;
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * `voicedMs` is how long the app heard a voice in the clip; without it (typed text, older apps)
 * only the empty, filler and made-up checks apply. `spokenScripts` are alphabets the person has
 * already used in this call: someone with an English app who speaks Chinese is heard after their
 * first real sentence.
 */
export function judgeHeard(
  heard: string,
  context: {
    readonly voicedMs?: number | undefined;
    readonly language?: string | undefined;
    readonly spokenScripts?: ReadonlySet<string>;
    /** DJL's last line asked something, so a one-word answer is expected. */
    readonly djlAsked?: boolean;
  },
): HeardJudgement {
  const text = heard.replace(/\s+/g, " ").trim();
  const words = plain(text);
  if (!words) return { keep: false, reason: "empty" };
  const tokens = words.split(/[\s,]+/).filter(Boolean);
  if (tokens.flatMap((token) => token.split("-")).every((part) => !part || FILLERS.has(part))) {
    return { keep: false, reason: "filler" };
  }
  if (MADE_UP.has(words.replace(/-/g, " ").replace(/\s+/g, " "))) {
    return { keep: false, reason: "madeUp" };
  }
  const count = wordCount(text);
  const expected = context.language ? scriptsFor(context.language) : null;
  const script = mainScript(text);
  // A lone word in another alphabet is the typical made-up result; anything longer is kept, as
  // people often speak another language than their app's.
  if (
    expected &&
    script &&
    !expected.has(script) &&
    !context.spokenScripts?.has(script) &&
    count <= 1 &&
    !COMMON_ENGLISH.has(words)
  ) {
    return { keep: false, reason: "otherLanguage" };
  }
  if (
    count <= 1 &&
    context.voicedMs !== undefined &&
    context.voicedMs < SHORT_SOUND_MS &&
    !context.djlAsked &&
    !SHORT_REPLIES.has(words)
  ) {
    return { keep: false, reason: "unasked" };
  }
  // Fast talkers say about four words a second, and the detector hears only the voiced part.
  const voicedMs = context.voicedMs;
  if (voicedMs !== undefined && voicedMs >= 300 && count > (voicedMs / 1000) * 12 + 4) {
    return { keep: false, reason: "tooMany" };
  }
  return { keep: true, text };
}
