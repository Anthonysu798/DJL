import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { AGENT_CURSOR_ICON_NAME, AGENT_CURSOR_PATH } from "./AgentCursorGlyph";

describe("agent cursor icon", () => {
  it("draws the same arrow on screen and in DJL's own icons", () => {
    const svg = readFileSync(
      path.resolve(
        import.meta.dirname,
        "../../../public/central-icons-reversed",
        `${AGENT_CURSOR_ICON_NAME}.svg`,
      ),
      "utf8",
    );
    expect(svg).toContain(`d="${AGENT_CURSOR_PATH}"`);
  });
});
