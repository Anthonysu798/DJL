// FILE: MessageReadAloudButton.tsx
// Purpose: Reads one reply aloud from the message footer; while it reads, it becomes Stop.
// Layer: Web chat presentation component
// Exports: MessageReadAloudButton, MessageReadAloudContext

import type { BotVoice } from "@djl/contracts";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { SpeakerIcon, StopReadingIcon } from "~/lib/icons";
import {
  isSpeechAvailable,
  speak,
  stopSpeaking,
  toSpeakableText,
  useSpeakingKey,
} from "~/lib/speech";
import { cn } from "~/lib/utils";

import { MESSAGE_ACTION_ICON_CLASS_NAME, MessageActionButton } from "./MessageActionButton";

/** What a chat's footer needs to read its replies: whose chat it is, and a bot's voice if any. */
export interface MessageReadAloudContext {
  readonly threadId: string;
  readonly voice: Pick<BotVoice, "voiceName" | "rate"> | null;
}

export const MessageReadAloudButton = memo(function MessageReadAloudButton({
  text,
  speechKey,
  voice,
  className,
}: {
  text: string;
  /** Names this read, e.g. `${threadId}:${messageId}`. */
  speechKey: string;
  /** A bot's voice and speed; the system voice at normal speed when left out. */
  voice?: Pick<BotVoice, "voiceName" | "rate"> | null;
  /** Applied while idle (e.g. hover reveal); a reading button always shows. */
  className?: string;
}) {
  const { t } = useTranslation("shell");
  const speaking = useSpeakingKey() === speechKey;
  if (!isSpeechAvailable()) return null;

  const label = speaking ? t("bots.speech.stopReading") : t("bots.speech.readAloud");
  return (
    <MessageActionButton
      label={label}
      tooltip={label}
      className={speaking ? "text-muted-foreground/80" : className}
      onClick={() => {
        if (speaking) {
          stopSpeaking(speechKey);
          return;
        }
        speak(toSpeakableText(text, { codeOmitted: t("bots.speech.codeOmitted") }), {
          voiceName: voice?.voiceName ?? null,
          rate: voice?.rate ?? 1,
          key: speechKey,
        });
      }}
    >
      {speaking ? (
        <StopReadingIcon
          className={cn(MESSAGE_ACTION_ICON_CLASS_NAME, "motion-safe:animate-pulse")}
        />
      ) : (
        <SpeakerIcon className={MESSAGE_ACTION_ICON_CLASS_NAME} />
      )}
    </MessageActionButton>
  );
});
