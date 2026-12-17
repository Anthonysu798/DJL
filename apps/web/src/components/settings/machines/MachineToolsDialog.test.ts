import { describe, expect, it } from "vitest";

import { missingTools } from "./MachineToolsDialog";

const report = {
  node: null,
  npm: null,
  git: null,
  claude: "2.1.350",
  codex: null,
  sudo: "password" as const,
  freeMb: 4096,
  skipped: [],
};

describe("missingTools", () => {
  it("offers what is missing, and git only when it can install without a password", () => {
    expect(missingTools(report)).toEqual(["node", "codex"]);
    expect(missingTools({ ...report, sudo: "nopasswd" })).toEqual(["node", "git", "codex"]);
    expect(missingTools({ ...report, node: "26.15.0", codex: "0.178.0" })).toEqual([]);
  });
});
