// FILE: KanbanTaskExpandedImageOverlay.tsx
// Purpose: Fullscreen image preview overlay for task composer attachments.
// Layer: Kanban UI component
// Exports: KanbanTaskExpandedImageOverlay

import type { ExpandedImagePreview } from "../chat/ExpandedImagePreview";
import { ImageLightbox } from "../chat/ImageLightbox";
import { useTranslation } from "react-i18next";

interface KanbanTaskExpandedImageOverlayProps {
  readonly expandedImage: ExpandedImagePreview | null;
  readonly onClose: () => void;
  readonly onNavigate: (direction: -1 | 1) => void;
}

export function KanbanTaskExpandedImageOverlay({
  expandedImage,
  onClose,
  onNavigate,
}: KanbanTaskExpandedImageOverlayProps) {
  const { t } = useTranslation("work");
  const expandedImageItem = expandedImage ? expandedImage.images[expandedImage.index] : null;
  if (!expandedImage || !expandedImageItem) {
    return null;
  }

  return (
    <ImageLightbox
      preview={expandedImage}
      onClose={onClose}
      onNavigate={onNavigate}
      labels={{
        dialog: t("kanban.imagePreview.dialogLabel"),
        close: t("kanban.imagePreview.close"),
        previous: t("kanban.imagePreview.previous"),
        next: t("kanban.imagePreview.next"),
      }}
    />
  );
}
