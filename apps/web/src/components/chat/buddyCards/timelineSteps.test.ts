import { describe, expect, it } from "vitest";

import type { WorkLogEntry } from "~/session-logic";

import { countLookups, describeWorkStep, searchQueryOf } from "./timelineSteps";

const entry = (fields: Partial<WorkLogEntry>): WorkLogEntry => ({
  id: fields.id ?? "e1",
  createdAt: "2026-12-13T10:00:00.000Z",
  label: "Tool call",
  tone: "tool",
  ...fields,
});

describe("searchQueryOf", () => {
  it("reads Claude's WebSearch arguments and plain details", () => {
    expect(searchQueryOf(entry({ detail: 'WebSearch: {"query":"ICN to BKK fares"}' }))).toBe(
      "ICN to BKK fares",
    );
    expect(searchQueryOf(entry({ detail: "best time to book" }))).toBe("best time to book");
  });
});

describe("describeWorkStep", () => {
  it("tells searches, page reads, thoughts and tool steps apart", () => {
    expect(
      describeWorkStep(
        entry({ itemType: "web_search", detail: 'WebSearch: {"query":"pricing pages"}' }),
      ),
    ).toMatchObject({ kind: "search", query: "pricing pages" });
    expect(
      describeWorkStep(
        entry({
          toolName: "WebFetch",
          detail: 'WebFetch: {"url":"https://www.kayak.com/flights"}',
        }),
      ),
    ).toMatchObject({ kind: "read", url: "https://www.kayak.com/flights" });
    expect(
      describeWorkStep(entry({ tone: "thinking", detail: "Compare the two plans" })),
    ).toMatchObject({ kind: "thought", text: "Compare the two plans" });
    expect(
      describeWorkStep(
        entry({ label: "Ran command", command: "npm test", itemType: "command_execution" }),
      ),
    ).toMatchObject({ kind: "tool", title: "Ran command", detail: "npm test", status: "running" });
  });

  it("drops a raw JSON detail from a tool step", () => {
    expect(describeWorkStep(entry({ label: "Edit", detail: '{"path":"a.ts"}' }))).toMatchObject({
      kind: "tool",
      detail: null,
    });
  });

  it("counts searches and reads as lookups", () => {
    const steps = [
      describeWorkStep(entry({ id: "1", itemType: "web_search", detail: "a" })),
      describeWorkStep(entry({ id: "2", toolName: "WebFetch", detail: "https://a.com" })),
      describeWorkStep(entry({ id: "3", label: "Ran command", command: "ls" })),
    ];
    expect(countLookups(steps)).toBe(2);
  });
});
