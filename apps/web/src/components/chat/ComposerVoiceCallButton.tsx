// FILE: ComposerVoiceCallButton.tsx
// Purpose: Starts a voice call with DJL from the composer, and turns into "End call" while one
// runs. A call started here shows its words in this chat.

import { memo } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "~/lib/utils";
import { useVoiceCallStore } from "~/voice/voiceCallStore";
import { VoiceWaveIcon } from "../voice/VoiceWaveIcon";
import { Button } from "../ui/button";

export const ComposerVoiceCallButton = memo(function ComposerVoiceCallButton(props: {
  readonly threadId: string;
  readonly disabled?: boolean;
}) {
  const { t } = useTranslation("settings");
  const open = useVoiceCallStore((state) => state.open);
  const phase = useVoiceCallStore((state) => state.phase);
  const startCall = useVoiceCallStore((state) => state.startCall);
  const closeCall = useVoiceCallStore((state) => state.closeCall);

  if (open) {
    const busy = phase !== "asleep" && phase !== "ended";
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 shrink-0 gap-1.5 rounded-full bg-[var(--glass-control-fill)] px-3 [:hover,[data-pressed]]:bg-[var(--glass-control-fill-hover)]"
        onClick={closeCall}
        title={t(`voiceAgent.call.phase.${phase}`, { name: "DJL" })}
      >
        <span aria-hidden="true" className="flex items-center gap-0.5">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className={cn("block size-1 rounded-full bg-sky-500", busy && "voice-call-dot")}
              style={busy ? { animationDelay: `${dot * 160}ms` } : undefined}
            />
          ))}
        </span>
        {t("voiceAgent.call.end")}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      className="shrink-0 rounded-full bg-[var(--glass-control-fill)] transition-[background-color,color,scale] duration-150 active:scale-[0.96] [:hover,[data-pressed]]:bg-[var(--glass-control-fill-hover)] data-pressed:bg-[var(--glass-control-fill-pressed)]"
      disabled={props.disabled}
      aria-label={t("voiceAgent.call.talk")}
      title={t("voiceAgent.call.talk")}
      onClick={() => startCall({ threadId: props.threadId })}
    >
      <VoiceWaveIcon className="size-4" />
    </Button>
  );
});
