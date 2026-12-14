// FILE: csv.ts
// Purpose: Small RFC 4180 CSV reader for the in-app spreadsheet viewer: quoted fields,
//          escaped quotes, embedded commas and line breaks, CRLF or LF rows, a UTF-8 BOM.
// Exports: parseCsv

/**
 * Splits CSV text into rows of cells, stopping after `maxRows` rows so a huge export never
 * blocks the viewer. Tabs are used as the separator when the first line has tabs and no commas.
 */
export function parseCsv(text: string, maxRows = Number.POSITIVE_INFINITY): string[][] {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const separator = /\t/.test(firstLine) && !/,/.test(firstLine) ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let index = 0;

  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = "";
  };

  while (index < source.length && rows.length < maxRows) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      endRow();
    } else {
      cell += char;
    }
    index += 1;
  }
  // A last row without a trailing line break.
  if (rows.length < maxRows && (cell.length > 0 || row.length > 0)) endRow();
  return rows;
}
