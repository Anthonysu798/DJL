// FILE: instant.ts
// Purpose: Commands that need no model: going quiet, waking on "Hey DJL", stopping, hanging up,
// and opening an app by name. Anything it is not sure about goes to the brain.

export type InstantMatch =
  | { readonly kind: "sleep" }
  | { readonly kind: "wake"; readonly rest: string }
  | { readonly kind: "ignore" }
  | { readonly kind: "end" }
  | { readonly kind: "stop" }
  | { readonly kind: "openApp"; readonly name: string };

const SLEEP =
  /^(?:(?:hey |ok |okay )?djl )?(?:please )?(?:shut (?:the (?:fuck|hell|heck) )?up|be quiet|quiet|go to sleep|sleep|stop talking|silence|hush|zip it|enough|cállate|callate|silencio|tais toi|taisez vous|chut|silence)(?: djl)?(?: please)?(?: now)?$/;
const SLEEP_CJK =
  /^(?:闭嘴|閉嘴|安静|安靜|别说了|別說了|睡吧|黙って|静かに|だまれ|조용히 해|조용히|닥쳐)/;
// Goodbye words only end the call with DJL's name ("bye DJL"): on their own they are what a
// transcriber most often makes up from noise. "Hang up" and "end the call" are clear enough.
const END =
  /^(?:ok |okay |alright )?(?:(?:bye|goodbye|good bye|bye bye|see you|see ya|adiós|adios|au revoir|さようなら|またね|안녕히 계세요|안녕) (?:djl|d j l|dee jay el|deejay el|dj el)(?: for now)?|hang up|end (?:the )?call|that'?s all(?: for now)?)$/;
const END_CJK = /^(?:再见|再見|拜拜)\s*(?:djl|d j l)/;
const STOP = new Set([
  "stop",
  "stop it",
  "wait",
  "hold on",
  "hang on",
  "停",
  "停下",
  "等一下",
  "等等",
  "espera",
  "para",
  "attends",
  "arrête",
  "待って",
  "止めて",
  "잠깐",
  "멈춰",
]);
const WAKE =
  /(?:^|\s)(?:hey|hi|hello|ok|okay|yo|嘿|喂)[\s,!.]*(?:d[\s.]*j[\s.]*l|dee ?jay ?el|dj el|deejay el|dj l)(?=$|[\s,!.?])[\s,!.?]*/i;
const OPEN =
  /^(?:please\s+)?(?:can you\s+)?(?:open|launch|start|run)\s+(?:up\s+)?(.+?)(?:\s+(?:please|for me|now))*$/i;
const OPEN_CJK = /^(?:打开|打開|开启|開啟|開いて|열어)\s*(.+)$/;
/** Words that make a request more than "open this app". */
const NOT_AN_APP =
  /\b(the|a|an|my|about|and|news|thread|threads|tab|file|files|folder|website|site|page|link|email|it|that|this|new)\b/i;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/'/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchInstant(
  text: string,
  state: { readonly asleep: boolean },
): InstantMatch | null {
  const said = text.trim();
  if (state.asleep) {
    const wake = WAKE.exec(said);
    if (!wake) return { kind: "ignore" };
    return { kind: "wake", rest: said.slice(wake.index + wake[0].length).trim() };
  }
  const plain = normalize(said);
  if (!plain) return null;
  if (SLEEP.test(plain) || SLEEP_CJK.test(plain)) return { kind: "sleep" };
  if (END.test(plain) || END_CJK.test(plain)) return { kind: "end" };
  if (STOP.has(plain)) return { kind: "stop" };
  const bare = said.replace(/[.!?。！？]+$/, "").trim();
  const open = OPEN.exec(bare) ?? OPEN_CJK.exec(bare);
  const name = open?.[1]?.trim();
  if (name && name.split(/\s+/).length <= 4 && !NOT_AN_APP.test(name)) {
    return { kind: "openApp", name };
  }
  return null;
}
