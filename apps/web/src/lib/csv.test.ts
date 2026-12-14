import { describe, expect, it } from "vitest";

import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("reads plain rows with CRLF or LF line breaks and a BOM", () => {
    expect(parseCsv("﻿name,score\r\nAda,92\nLin,87\n")).toEqual([
      ["name", "score"],
      ["Ada", "92"],
      ["Lin", "87"],
    ]);
  });

  it("keeps commas, quotes and line breaks inside quoted fields", () => {
    expect(parseCsv('city,note\n"Paris, FR","He said ""hi""\nthen left"')).toEqual([
      ["city", "note"],
      ["Paris, FR", 'He said "hi"\nthen left'],
    ]);
  });

  it("keeps empty cells and reads tab-separated files", () => {
    expect(parseCsv("a,,c\n,,\n")).toEqual([
      ["a", "", "c"],
      ["", "", ""],
    ]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("stops after maxRows", () => {
    expect(parseCsv("1\n2\n3\n4", 2)).toEqual([["1"], ["2"]]);
  });
});
