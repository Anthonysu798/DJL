// FILE: VoiceCallLineRow.tsx
// Purpose: One line from a voice call in the chat: what you said as your bubble, and DJL's
// answer with the voice mark, so a call reads like the rest of the conversation.

import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import type { VoiceCallLine } from "~/voice/voiceCallStore";
import { VoiceWaveIcon } from "../voice/VoiceWaveIcon";
import {
  USER_MESSAGE_BUBBLE_RADIUS_CLASS_NAME,
  USER_MESSAGE_BUBBLE_SHELL_CHROME_CLASS_NAME,
} from "./chatTypography";

export function VoiceCallLineRow(props: {
  readonly line: VoiceCallLine;
  readonly chatTypographyStyle: CSSProperties;
  readonly userMessageTypographyStyle: CSSProperties;
}) {
  const { t } = useTranslation("settings");
  if (props.line.who === "you") {
    return (
      <div className="flex w-full justify-end py-1">
        <div
          className={`max-w-[80%] bg-[var(--app-user-message-background)] whitespace-pre-wrap text-foreground ${USER_MESSAGE_BUBBLE_RADIUS_CLASS_NAME} ${USER_MESSAGE_BUBBLE_SHELL_CHROME_CLASS_NAME}`}
          style={props.userMessageTypographyStyle}
        >
          {props.line.text}
        </div>
      </div>
    );
  }
  if (props.line.written) {
    return (
      <p
        className="min-w-0 py-1 whitespace-pre-wrap text-foreground"
        style={props.chatTypographyStyle}
      >
        {props.line.text}
      </p>
    );
  }
  return (
    <div className="flex min-w-0 items-start gap-2.5 py-1">
      <span
        className="mt-[0.3em] shrink-0 text-muted-foreground"
        title={t(
          props.line.who === "claude"
            ? "voiceAgent.call.claude.saidOnCall"
            : "voiceAgent.call.saidOnCall",
        )}
      >
        <VoiceWaveIcon className="size-4" />
      </span>
      <p className="min-w-0 whitespace-pre-wrap text-foreground" style={props.chatTypographyStyle}>
        {props.line.text}
      </p>
    </div>
  );
}
