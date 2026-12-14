// FILE: SpreadsheetFilePreview.tsx
// Purpose: Read-only grid for .csv and .xlsx files in the in-app file viewer: one tab per
//          sheet, Excel-style column letters and row numbers, numbers aligned right.
//          .xlsx is parsed in the renderer with read-excel-file (MIT, loaded on demand);
//          .csv goes through the local RFC 4180 reader.
// Layer: Web file preview component
// Exports: SpreadsheetFilePreview

import { lowerCaseExtensionOf } from "@djl/shared/localPreviewFiles";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { basenameOfPath } from "~/file-icons";
import { parseCsv } from "~/lib/csv";
import { buildLocalImageUrl } from "~/lib/localImageUrls";
import { cn } from "~/lib/utils";
import { PanelStateMessage } from "./chat/PanelStateMessage";
import { Button } from "./ui/button";

/** Rows shown per sheet: enough to read the data, small enough to stay instant. */
const MAX_ROWS = 1000;
const MAX_COLUMNS = 60;

interface ParsedSheet {
  name: string;
  rows: string[][];
  /** Rows in the file, before the MAX_ROWS cut. */
  totalRows: number;
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return String(value);
}

/** A, B, …, Z, AA, AB, … */
function columnLetter(index: number): string {
  let letter = "";
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letter = String.fromCharCode(65 + ((rest - 1) % 26)) + letter;
  }
  return letter;
}

const NUMBER_PATTERN = /^-?[\d,]*\.?\d+(?:e[+-]?\d+)?%?$/i;

async function readSpreadsheet(url: string, filePath: string): Promise<ParsedSheet[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (lowerCaseExtensionOf(filePath) === ".csv") {
    const text = await response.text();
    const rows = parseCsv(text, MAX_ROWS + 1);
    return [
      {
        name: basenameOfPath(filePath),
        rows: rows.slice(0, MAX_ROWS),
        totalRows: rows.length,
      },
    ];
  }
  const { default: readExcelFile } = await import("read-excel-file/browser");
  const sheets = await readExcelFile(await response.blob());
  return sheets.map((sheet) => ({
    name: sheet.sheet,
    rows: sheet.data.slice(0, MAX_ROWS).map((row) => row.map(formatCell)),
    totalRows: sheet.data.length,
  }));
}

export function SpreadsheetFilePreview(props: {
  filePath: string;
  cwd: string | null;
  previewGrant: string | null;
}) {
  const { t } = useTranslation("workspace");
  const url = useMemo(
    () =>
      buildLocalImageUrl({
        src: props.filePath,
        cwd: props.cwd ?? undefined,
        grant: props.previewGrant,
      }),
    [props.cwd, props.filePath, props.previewGrant],
  );
  const sheetsQuery = useQuery({
    queryKey: ["spreadsheet-preview", url],
    queryFn: () => readSpreadsheet(url, props.filePath),
    staleTime: 30_000,
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const sheets = sheetsQuery.data ?? [];
  const sheet = sheets[Math.min(activeIndex, Math.max(0, sheets.length - 1))];
  const columnCount = Math.min(
    MAX_COLUMNS,
    sheet ? Math.max(0, ...sheet.rows.map((row) => row.length)) : 0,
  );

  if (sheetsQuery.isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-4" role="status">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="h-6 animate-pulse rounded bg-muted motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }
  if (sheetsQuery.error || !sheet) {
    return (
      <PanelStateMessage density="compact" fill="flex">
        <p>
          {sheetsQuery.error ? t("preview.spreadsheet.readError") : t("preview.spreadsheet.empty")}
        </p>
      </PanelStateMessage>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        {sheet.rows.length === 0 ? (
          <PanelStateMessage density="compact" fill="flex">
            <p>{t("preview.spreadsheet.empty")}</p>
          </PanelStateMessage>
        ) : (
          <table className="border-separate border-spacing-0 text-[12px] tabular-nums">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-20 min-w-10 border-r border-b border-border bg-muted" />
                {Array.from({ length: columnCount }, (_, column) => (
                  <th
                    key={column}
                    scope="col"
                    className="sticky top-0 z-10 min-w-20 border-r border-b border-border bg-muted px-2 py-1 text-center font-medium text-muted-foreground"
                  >
                    {columnLetter(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-[var(--sidebar-accent)]">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-b border-border bg-muted px-2 py-1 text-right font-normal text-muted-foreground"
                  >
                    {rowIndex + 1}
                  </th>
                  {Array.from({ length: columnCount }, (_, column) => {
                    const value = row[column] ?? "";
                    return (
                      <td
                        key={column}
                        title={value.length > 40 ? value : undefined}
                        className={cn(
                          "max-w-[22rem] truncate border-r border-b border-border px-2 py-1 whitespace-nowrap text-foreground",
                          NUMBER_PATTERN.test(value.trim()) && "text-right",
                        )}
                      >
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-border px-2 py-1.5">
        {sheets.length > 1
          ? sheets.map((entry, index) => (
              <Button
                key={entry.name}
                size="xs"
                variant={entry === sheet ? "secondary" : "ghost"}
                aria-pressed={entry === sheet}
                onClick={() => setActiveIndex(index)}
              >
                {entry.name}
              </Button>
            ))
          : null}
        {sheet.totalRows > MAX_ROWS ? (
          <span className="ml-auto shrink-0 px-1 text-[11px] text-muted-foreground">
            {t("preview.spreadsheet.truncated", { count: MAX_ROWS })}
          </span>
        ) : null}
      </div>
    </div>
  );
}
