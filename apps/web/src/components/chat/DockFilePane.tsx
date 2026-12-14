// FILE: DockFilePane.tsx
// Purpose: Right-dock pane that previews one workspace file through the shared
//          WorkspaceFilePreview, with annotation tools over it. Markdown opens already
//          parsed (rendered); the shared header carries the source toggle and
//          open-in-editor controls.
// Layer: Chat right-dock UI
// Exports: DockFilePane

import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { ThreadId } from "@djl/contracts";
import { isLocalAbsolutePath, joinWorkspaceRelativePath } from "@djl/shared/path";

import type { ChatFileReference } from "~/lib/chatReferences";
import type { FileCommentSelection } from "~/lib/fileComments";
import { WorkspaceFilePreview } from "../WorkspaceFilePreview";
import { FileAnnotationLayer } from "./FileAnnotationLayer";
import { PanelStateMessage } from "./PanelStateMessage";

export const DockFilePane = memo(function DockFilePane(props: {
  threadId: ThreadId;
  workspaceRoot: string | null;
  filePath: string | null;
  onReferenceInChat?: ((reference: ChatFileReference) => void) | undefined;
  onAskWhyInChat?: ((reference: ChatFileReference) => void) | undefined;
  onCommentInChat?: ((comment: FileCommentSelection) => void) | undefined;
}) {
  const { t } = useTranslation("chat");
  const preview = (
    <WorkspaceFilePreview
      threadId={props.threadId}
      workspaceRoot={props.workspaceRoot}
      filePath={props.filePath}
      markdownPreviewDefault
      emptyState={
        <PanelStateMessage density="compact" fill="flex">
          <p>{t("dock.clickFile")}</p>
        </PanelStateMessage>
      }
      onReferenceInChat={props.onReferenceInChat}
      onAskWhyInChat={props.onAskWhyInChat}
      onCommentInChat={props.onCommentInChat}
    />
  );
  if (!props.filePath) return preview;
  const absolutePath =
    isLocalAbsolutePath(props.filePath) || !props.workspaceRoot
      ? props.filePath
      : joinWorkspaceRelativePath(props.workspaceRoot, props.filePath);
  // Any file in the pane can be marked up and sent back to the chat.
  return (
    <FileAnnotationLayer
      threadId={props.threadId}
      filePath={props.filePath}
      absolutePath={absolutePath}
    >
      {preview}
    </FileAnnotationLayer>
  );
});
