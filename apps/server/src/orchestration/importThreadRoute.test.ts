import { ThreadId } from "@djl/contracts";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import { makeNativeAdapter } from "../harnesses/native/adapter";
import { providerResumeCursorForImport } from "./importThreadRoute";

describe("providerResumeCursorForImport", () => {
  it("builds a cursor the native harness resumes the imported session from", async () => {
    for (const provider of ["claudeAgent", "codex"] as const) {
      const resumed: unknown[] = [];
      const session = await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const adapter = yield* makeNativeAdapter(provider, async (input) => {
              resumed.push(input.resumeCursor);
              return {
                id: (input.resumeCursor as { nativeSessionId: string }).nativeSessionId,
                send: async () => {},
                interrupt: async () => {},
                close: () => {},
                models: async () => ({ models: [] }),
              };
            });
            return yield* adapter.startSession({
              threadId: ThreadId.makeUnsafe(`imported-${provider}`),
              cwd: "/tmp",
              runtimeMode: "approval-required",
              resumeCursor: providerResumeCursorForImport(provider, "external-session-1"),
            });
          }),
        ),
      );
      expect(resumed).toEqual([{ nativeSessionId: "external-session-1" }]);
      expect(session.resumeCursor).toEqual({ nativeSessionId: "external-session-1" });
    }
  });
});
