import { describe, expect, it } from "vitest";

import type { WorkLogEntry } from "~/session-logic";

import { currentActionOf, readableStepName } from "./useBotCurrentAction";

const entry = (fields: Partial<WorkLogEntry>): WorkLogEntry => ({
  id: fields.id ?? "e",
  createdAt: "2026-12-13T10:00:00.000Z",
  label: "Step",
  tone: "tool",
  ...fields,
});

describe("readableStepName", () => {
  it("drops the tool server, the djl prefix and a done suffix", () => {
    expect(readableStepName("Djl Work C43879516856: Djl Report Result")).toBe("Report Result");
    expect(readableStepName("Edited App.tsx")).toBe("Edited App.tsx");
    expect(readableStepName("Ran command completed")).toBe("Ran command");
    expect(readableStepName("read file")).toBe("Read file");
  });
});

describe("currentActionOf", () => {
  it("names the newest tool step of the latest turn, with its command", () => {
    const action = currentActionOf(
      [
        entry({ id: "1", turnId: "t1" as never, label: "Old step" }),
        entry({ id: "2", turnId: "t2" as never, label: "Ran command", command: "npm test" }),
        entry({ id: "3", turnId: "t2" as never, tone: "info", label: "Goal cleared" }),
      ],
      "t2" as never,
    );
    expect(action).toEqual({ label: "Ran command", detail: "npm test" });
  });

  it("has nothing to say before the latest turn's first tool step", () => {
    expect(
      currentActionOf([entry({ turnId: "t1" as never, label: "Old step" })], "t2" as never),
    ).toBeNull();
  });
});
