// FILE: LocalMediaPlayer.tsx
// Purpose: Plays a local video or audio file (a chat's generated film, a soundtrack) with the
//          browser's own player, streamed through the local preview route, which answers the
//          byte ranges a player asks for. A file that will not play shows the shared error card.
// Layer: Web presentation component
// Exports: LocalMediaPlayer

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { buildLocalImageUrl, localImageFileName } from "~/lib/localImageUrls";
import { DownloadIcon, TriangleAlertIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";

export function LocalMediaPlayer(props: {
  readonly src: string;
  readonly kind: "video" | "audio";
  readonly cwd: string | null | undefined;
  readonly previewGrant?: string | null | undefined;
  /** What the player is called for screen readers; the file name when absent. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
}) {
  const { t } = useTranslation("workspace");
  const [failed, setFailed] = useState(false);
  const cwd = props.cwd ?? undefined;
  const url = buildLocalImageUrl({ src: props.src, cwd, grant: props.previewGrant });
  const fileName = localImageFileName(props.src);
  const label = props.label?.trim() || fileName;

  if (failed) {
    return (
      <span className={cn("local-image-error", props.className)}>
        <span className="local-image-error__icon" aria-hidden="true">
          <TriangleAlertIcon className="size-4" />
        </span>
        <span className="local-image-error__body">
          <span className="local-image-error__title">{t("preview.errors.media.title")}</span>
          <span className="local-image-error__subtitle">{t("preview.errors.media.summary")}</span>
        </span>
        <a
          href={buildLocalImageUrl({
            src: props.src,
            cwd,
            grant: props.previewGrant,
            download: true,
          })}
          download={fileName}
          className="local-image-error__action"
        >
          <DownloadIcon className="size-3.5" aria-hidden="true" />
          <span>{t("preview.actions.downloadMedia")}</span>
        </a>
      </span>
    );
  }

  return props.kind === "video" ? (
    <video
      src={url}
      controls
      preload="metadata"
      playsInline
      aria-label={label}
      onError={() => setFailed(true)}
      className={cn("block max-h-[70vh] w-full max-w-full rounded-lg bg-black", props.className)}
    />
  ) : (
    <audio
      src={url}
      controls
      preload="metadata"
      aria-label={label}
      onError={() => setFailed(true)}
      className={cn("block w-full max-w-md", props.className)}
    />
  );
}
