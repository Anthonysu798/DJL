import { describe, expect, it } from "vitest";

import { formatReleaseVersion } from "./releaseVersion";

describe("formatReleaseVersion", () => {
  it.each([
    ["0.6.0", "0.6"],
    ["1.0.0", "1.0"],
    ["2.10.0", "2.10"],
    ["0.6.1", "0.6.1"],
    ["0.5.16", "0.5.16"],
    ["0.7.0-rc.1", "0.7.0-rc.1"],
  ])("shows %s as %s", (version, expected) => {
    expect(formatReleaseVersion(version)).toBe(expected);
  });
});
