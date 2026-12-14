// FILE: PastChatsSyncButton.tsx
// Purpose: "Sync now" for past chats: brings chats made in other coding apps (Codex, Claude
//          Code, Cursor, OpenCode, DeepSeek, Gemini, Kimi, CodeBuddy) into their DJL projects
//          right away, then says what came in.
// Layer: Settings UI

import type { PastChatsSyncResult } from "@djl/contracts";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { ensureNativeApi } from "~/nativeApi";

export function describePastChatsSync(
  result: PastChatsSyncResult,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  if (result.imported === 0 && result.updated === 0 && result.projectsCreated === 0) {
    return t("pastChats.upToDate");
  }
  const parts = result.sources
    .filter((source) => source.imported > 0)
    .map((source) => `${source.source} ${source.imported}`);
  const imported =
    result.imported > 0
      ? t("pastChats.imported", { count: result.imported, sources: parts.join(", ") })
      : "";
  const updated = result.updated > 0 ? t("pastChats.updated", { count: result.updated }) : "";
  const projects =
    result.projectsCreated > 0 ? t("pastChats.projects", { count: result.projectsCreated }) : "";
  return [projects, imported, updated].filter(Boolean).join(" ");
}

export function PastChatsSyncButton() {
  const { t } = useTranslation("settings");
  const sync = useMutation({ mutationFn: () => ensureNativeApi().history.syncPastChats() });
  return (
    <div className="flex items-center gap-3">
      {sync.data ? (
        <span role="status" className="text-[12px] text-muted-foreground">
          {describePastChatsSync(sync.data, (key, values) => t(key, values ?? {}))}
        </span>
      ) : sync.isError ? (
        <span role="alert" className="text-[12px] text-destructive">
          {t("pastChats.failed")}
        </span>
      ) : null}
      <Button size="sm" variant="outline" disabled={sync.isPending} onClick={() => sync.mutate()}>
        {sync.isPending ? t("pastChats.syncing") : t("pastChats.syncNow")}
      </Button>
    </div>
  );
}
