import { DEFAULT_SERVER_SETTINGS } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { accountLoginCommand } from "./cliCommands";

describe("djl account add", () => {
  it("runs the provider's own login, with a device code for Codex", () => {
    expect(accountLoginCommand("codex", DEFAULT_SERVER_SETTINGS)).toMatchObject({
      binary: "codex",
      args: ["login", "--device-auth"],
    });
    expect(accountLoginCommand("claude", DEFAULT_SERVER_SETTINGS)).toMatchObject({
      binary: "claude",
      args: ["auth", "login"],
    });
  });
});
