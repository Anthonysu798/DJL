// FILE: useBotAutoRead.ts
// Purpose: Speaks a bot's new final answers when its voice.autoRead is on, and stops this chat's
//          reading when the chat closes or switches.
// Layer: Web bots hook

import type { BotVoice } from "@djl/contracts";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import {
  isSpeechAvailable,
  messageSpeechKey,
  speak,
  stopSpeaking,
  toSpeakableText,
} from "~/lib/speech";

import { type AutoReadInput, createAutoReadTracker, nextAutoRead } from "./botAutoRead";

export function useBotAutoRead(
  input: AutoReadInput & {
    readonly threadId: string;
    /** The bot's voice, or null when the chat is not a bot chat. */
    readonly voice: BotVoice | null;
  },
): void {
  const { t } = useTranslation("shell");
  const { threadId, voice, latestTurn, settled, messages } = input;
  const trackerRef = useRef({ threadId, tracker: createAutoReadTracker() });
  if (trackerRef.current.threadId !== threadId) {
    trackerRef.current = { threadId, tracker: createAutoReadTracker() };
  }

  useEffect(() => () => stopSpeaking(`${threadId}:`), [threadId]);

  useEffect(() => {
    // Track every chat, so turning auto-read on later never reads a turn that ended before.
    const next = nextAutoRead(trackerRef.current.tracker, { latestTurn, settled, messages });
    if (!next || !voice?.autoRead || !isSpeechAvailable()) return;
    speak(toSpeakableText(next.text, { codeOmitted: t("bots.speech.codeOmitted") }), {
      voiceName: voice.voiceName,
      rate: voice.rate,
      key: messageSpeechKey(threadId, next.messageId),
    });
  }, [latestTurn, settled, messages, voice, threadId, t]);
}
