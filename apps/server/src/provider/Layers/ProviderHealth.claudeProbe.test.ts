import { chmodSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Effect } from "effect";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The probe must start the user's own `claude`, never the SDK's bundled binary, which the desktop
// app no longer ships. The SDK is replaced so no real Claude process starts.
const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@anthropic-ai/claude-agent-sdk", () => ({ query }));

import { probeClaudeSubscription } from "./ProviderHealth";

beforeEach(() => {
  query.mockReset();
  query.mockReturnValue({
    initializationResult: async () => ({ account: { subscriptionType: "max" } }),
  });
});

describe("probeClaudeSubscription", () => {
  it("runs the user's claude executable", async () => {
    const directory = mkdtempSync(join(tmpdir(), "claude-probe-"));
    const executable = join(directory, "claude");
    writeFileSync(executable, "#!/bin/sh\n");
    chmodSync(executable, 0o755);

    const result = await Effect.runPromise(probeClaudeSubscription(executable));

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[0].options.pathToClaudeCodeExecutable).toBe(
      realpathSync(executable),
    );
    expect(result).toEqual({ subscriptionType: "max" });
  });

  it("reports no subscription when claude is not installed", async () => {
    const result = await Effect.runPromise(probeClaudeSubscription("/nonexistent/claude"));

    expect(result).toBeUndefined();
    expect(query).not.toHaveBeenCalled();
  });
});
