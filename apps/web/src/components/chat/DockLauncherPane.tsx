// FILE: DockLauncherPane.tsx
// Purpose: The right dock's "New tab" page, laid out like Codex's: one search box that
//          finds workspace files or opens a URL, then an "Open" row of shortcuts that turn
//          this tab into a side chat, terminal, browser, or files pane.
// Layer: Chat right-dock UI
// Exports: DockLauncherPane, resolveLauncherUrl

import { memo, useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

import { splitRepoRelativePath } from "~/lib/diffRendering";
import { EllipsisIcon, GlobeIcon, SearchIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { RightDockPaneKind } from "~/rightDockStore.logic";
import { Menu, MenuTrigger } from "../ui/menu";
import { Skeleton } from "../ui/skeleton";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import { FileEntryIcon } from "./FileEntryIcon";
import { DOCK_LAUNCHER_TILE_KINDS, getRightDockPaneMeta } from "./rightDockPaneMeta";
import { RightDockPaneMenuItems, type RightDockPaneMenuItem } from "./RightDockPaneMenuItems";
import { useWorkspaceFileSearch } from "./workspaceExplorer";

const MAX_FILE_RESULTS = 6;

const HOST_PATTERN =
  /^(?<host>localhost|\d{1,3}(\.\d{1,3}){3}|([a-z0-9-]+\.)+(?<tld>[a-z]{2,}))(?<port>:\d+)?(?<path>\/\S*)?$/iu;

// Endings that read as a website when typed bare. File extensions such as .md, .ts or
// .rs are real top-level domains too, so a bare "README.md" stays a file search.
const COMMON_WEB_TLDS = new Set([
  "com",
  "org",
  "net",
  "io",
  "dev",
  "app",
  "ai",
  "co",
  "cn",
  "uk",
  "de",
  "jp",
  "fr",
  "ca",
  "edu",
  "gov",
  "me",
  "so",
  "site",
  "xyz",
  "tech",
  "info",
  "us",
  "eu",
  "tv",
  "page",
]);

/**
 * Reads the search box as a web address, or returns null when it is a file search.
 * "example.com/x" gains https://, "localhost:3000" gains http://.
 */
export function resolveLauncherUrl(raw: string): string | null {
  const value = raw.trim();
  if (value.length === 0 || /\s/u.test(value)) {
    return null;
  }
  if (/^https?:\/\/\S+$/iu.test(value)) {
    return value;
  }
  const match = HOST_PATTERN.exec(value);
  if (!match?.groups) {
    return null;
  }
  const { host = "", tld, port, path } = match.groups;
  const local = /^(localhost|127\.|0\.0\.0\.0)/iu.test(host);
  const looksLikeSite =
    local ||
    tld === undefined ||
    port !== undefined ||
    path !== undefined ||
    /^www\./iu.test(host) ||
    COMMON_WEB_TLDS.has(tld.toLowerCase());
  if (!looksLikeSite) {
    return null;
  }
  return `${local ? "http" : "https"}://${value}`;
}

type LauncherResult =
  | { kind: "url"; key: string; url: string }
  | { kind: "file"; key: string; path: string };

export const DockLauncherPane = memo(function DockLauncherPane(props: {
  workspaceRoot: string | null;
  /** Kinds the "…" menu offers beyond the four tiles. */
  moreKinds: readonly RightDockPaneMenuItem[];
  /** Kinds that cannot open here, with the reason shown on the tile. */
  unavailable?: Partial<Record<RightDockPaneKind, string>>;
  onOpenKind: (kind: RightDockPaneKind) => void;
  onOpenFile: (path: string) => void;
  onOpenUrl: (url: string) => void;
}) {
  const { t } = useTranslation("chat");
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const listId = useId();
  const search = useWorkspaceFileSearch(props.workspaceRoot, query);

  const url = resolveLauncherUrl(query);
  const results: LauncherResult[] = [];
  if (url) {
    results.push({ kind: "url", key: `url:${url}`, url });
  }
  for (const entry of search.fileMatches.slice(0, MAX_FILE_RESULTS)) {
    results.push({ kind: "file", key: `file:${entry.path}`, path: entry.path });
  }
  const showResults = search.inputQuery.length > 0;
  const activeIndex = Math.min(highlighted, Math.max(0, results.length - 1));

  const choose = (result: LauncherResult | undefined) => {
    if (!result) return;
    if (result.kind === "url") {
      props.onOpenUrl(result.url);
    } else {
      props.onOpenFile(result.path);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((activeIndex + step + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // A file match is only chosen once results caught up with the typing.
      const result = results[activeIndex];
      if (result?.kind === "file" && !search.searchResultsCurrent) return;
      choose(result);
    } else if (event.key === "Escape" && query.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
    }
  };

  return (
    <div className="@container flex h-full min-h-0 w-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[36rem] flex-col px-6 pt-[max(3rem,24vh)] pb-10 @[28rem]:px-8">
        <div className="relative">
          <label className="flex h-12 items-center gap-3 rounded-full border border-[var(--app-surface-divider)] bg-background px-4 shadow-[0_8px_24px_-16px_rgb(17_17_20/0.28)] transition-[border-color,box-shadow] focus-within:border-foreground/20 focus-within:shadow-[0_10px_28px_-16px_rgb(17_17_20/0.34)]">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              // The New tab exists to type into, as in a browser.
              autoFocus
              value={query}
              role="combobox"
              aria-expanded={showResults}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-label={t("panels.launcher.search")}
              placeholder={t("panels.launcher.search")}
              spellCheck={false}
              // The global `input { font-family: mono }` reset is unlayered, so a
              // utility class cannot beat it; this is UI chrome, not code.
              style={{ fontFamily: "var(--font-ui-family)" }}
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-muted-foreground/75"
              onChange={(event) => {
                setQuery(event.target.value);
                setHighlighted(0);
              }}
              onKeyDown={handleKeyDown}
            />
          </label>
          {showResults ? (
            <div
              id={listId}
              role="listbox"
              aria-label={t("panels.launcher.search")}
              className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-2xl border border-[var(--app-surface-divider)] bg-popover p-1.5 text-popover-foreground shadow-[0_16px_36px_-18px_rgb(17_17_20/0.32)]"
            >
              {results.map((result, index) => (
                <LauncherResultRow
                  key={result.key}
                  result={result}
                  active={index === activeIndex}
                  label={
                    result.kind === "url" ? t("panels.launcher.openUrl", { url: result.url }) : null
                  }
                  onHover={() => setHighlighted(index)}
                  onChoose={() => choose(result)}
                />
              ))}
              {results.length === 0 && (search.searchResultsPending || search.isFetching) ? (
                <div aria-hidden className="flex flex-col gap-1">
                  {[60, 44].map((width) => (
                    <div key={width} className="flex h-9 items-center gap-2.5 px-2.5">
                      <Skeleton className="size-3.5 rounded" />
                      <Skeleton className="h-2.5 rounded-full" style={{ width: `${width}%` }} />
                    </div>
                  ))}
                </div>
              ) : results.length === 0 ? (
                <p className="px-3 py-2.5 text-[13px] text-muted-foreground">
                  {t("panels.launcher.noFiles")}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-11 flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-muted-foreground">
            {t("panels.launcher.open")}
          </h2>
          {props.moreKinds.length > 0 ? (
            <Menu modal={false}>
              <MenuTrigger
                aria-label={t("panels.launcher.more")}
                title={t("panels.launcher.more")}
                className="-mr-1.5 grid size-7 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-[var(--dock-fill)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <EllipsisIcon className="size-4" />
              </MenuTrigger>
              <ComposerPickerMenuPopup align="end" side="bottom" className="w-52 min-w-52">
                <RightDockPaneMenuItems items={props.moreKinds} onSelect={props.onOpenKind} />
              </ComposerPickerMenuPopup>
            </Menu>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 @[30rem]:grid-cols-4">
          {DOCK_LAUNCHER_TILE_KINDS.map((kind) => {
            const { Icon, labelKey } = getRightDockPaneMeta(kind);
            const reason = props.unavailable?.[kind];
            return (
              <button
                key={kind}
                type="button"
                data-launcher-tile={kind}
                disabled={reason !== undefined}
                title={reason}
                className="flex h-[5.5rem] flex-col items-start justify-between rounded-[14px] bg-[var(--dock-fill)] px-4 py-3.5 text-left text-[13.5px] text-foreground outline-none transition-[background-color,transform] duration-150 hover:bg-[var(--dock-fill-hover)] focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
                onClick={() => props.onOpenKind(kind)}
              >
                <Icon className="size-[1.125rem]" aria-hidden />
                <span className="truncate">{t(labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

function LauncherResultRow(props: {
  result: LauncherResult;
  active: boolean;
  label: string | null;
  onHover: () => void;
  onChoose: () => void;
}) {
  const { result } = props;
  const file = result.kind === "file" ? splitRepoRelativePath(result.path) : null;
  return (
    <button
      type="button"
      role="option"
      aria-selected={props.active}
      tabIndex={-1}
      title={result.kind === "file" ? result.path : result.url}
      className={cn(
        "flex h-9 w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 text-left text-[13px]",
        props.active && "bg-[var(--dock-fill)]",
      )}
      onPointerMove={props.onHover}
      // Keep focus in the search box so typing continues after a hover.
      onMouseDown={(event) => event.preventDefault()}
      onClick={props.onChoose}
    >
      {file ? (
        <>
          <FileEntryIcon
            pathValue={result.kind === "file" ? result.path : ""}
            kind="file"
            className="size-3.5 shrink-0 opacity-75"
          />
          <span className="shrink-0 truncate text-foreground">{file.name}</span>
          {file.dir ? (
            <span className="min-w-0 truncate text-[12px] text-muted-foreground/70">
              {file.dir}
            </span>
          ) : null}
        </>
      ) : (
        <>
          <GlobeIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 truncate text-foreground">{props.label}</span>
        </>
      )}
    </button>
  );
}

export default DockLauncherPane;
