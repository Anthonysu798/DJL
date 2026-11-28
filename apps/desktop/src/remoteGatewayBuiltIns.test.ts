import { BUILT_IN_SKILLS, MULTIPOST_MCP_NAME, MULTIPOST_PLUGIN_MENTION } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { remoteGatewayComposerBuiltIns } from "./remoteGatewayBuiltIns";

describe("remoteGatewayComposerBuiltIns", () => {
  it("built-ins for the phone bridge are plain JSON without agent instructions", () => {
    const x = remoteGatewayComposerBuiltIns();
    expect(JSON.parse(JSON.stringify(x))).toEqual(x);
    expect(x.skills.some((skill) => "instructions" in skill)).toBe(false);
    expect(x.plugins.map((p) => p.mention)).toContainEqual(MULTIPOST_PLUGIN_MENTION);
    const multipost = x.plugins.find((p) => p.mention.path === MULTIPOST_PLUGIN_MENTION.path);
    expect(multipost?.mcpServers).toEqual([MULTIPOST_MCP_NAME]);
    expect(x.skills.length).toBe(BUILT_IN_SKILLS.length);
  });
});
