// Integration test for the routine link route (spec D14), through a real HTTP listener on
// 127.0.0.1, the way `localImageRoute.test.ts` boots its route layers.
import http from "node:http";

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  AutomationId,
  type AutomationRunNowInput,
  type AutomationRunNowResult,
} from "@djl/contracts";
import { Effect, Exit, Layer, Option, Scope } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { afterEach, describe, expect, it } from "vitest";

import {
  AutomationService,
  type AutomationServiceShape,
} from "./automation/Services/AutomationService";
import { WEBHOOK_BODY_MAX_BYTES, wrapExternalInput } from "./automation/automationWebhooks";
import { makeAutomationWebhookRouteLayer } from "./http";

const TOKEN = "k".repeat(43);
const automationId = AutomationId.makeUnsafe("routine-1");

const hooks = new Map<string, { automationId: AutomationId; enabled: boolean }>();
const runNowCalls: Array<AutomationRunNowInput & { readonly externalInput?: string }> = [];

afterEach(() => {
  hooks.clear();
  runNowCalls.length = 0;
});

const automationService = {
  resolveWebhookToken: (token: string) => Effect.succeed(Option.fromNullishOr(hooks.get(token))),
  runNow: (input: AutomationRunNowInput & { readonly externalInput?: string }) =>
    Effect.sync(() => {
      runNowCalls.push(input);
      return { run: { id: `run-${runNowCalls.length}` } } as unknown as AutomationRunNowResult;
    }),
} as unknown as AutomationServiceShape;

async function withWebhookServer(run: (origin: string) => Promise<void>): Promise<void> {
  const scope = await Effect.runPromise(Scope.make("sequential"));
  let nodeServer: http.Server | null = null;
  try {
    await Effect.runPromise(
      Scope.provide(
        Effect.gen(function* () {
          const httpServer = yield* NodeHttpServer.make(
            () => {
              nodeServer = http.createServer();
              return nodeServer;
            },
            { port: 0, host: "127.0.0.1" },
          );
          const httpApp = yield* HttpRouter.toHttpEffect(makeAutomationWebhookRouteLayer());
          yield* httpServer.serve(httpApp);
        }).pipe(
          Effect.provide(
            Layer.mergeAll(Layer.succeed(AutomationService, automationService), NodeServices.layer),
          ),
        ),
        scope,
      ),
    );
    const address = (nodeServer as http.Server | null)?.address();
    if (!address || typeof address !== "object") throw new Error("Expected a server address");
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await Effect.runPromise(Scope.close(scope, Exit.void));
  }
}

const post = (origin: string, token: string, body: string) =>
  fetch(`${origin}/hooks/automation/${token}`, { method: "POST", body });

describe("routine link route", () => {
  it("unknown token → 404, with the same response as no token at all", async () => {
    await withWebhookServer(async (origin) => {
      const unknown = await post(origin, TOKEN, "hello");
      const missing = await fetch(`${origin}/hooks/automation/`, { method: "POST" });
      expect(unknown.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(await unknown.text()).toBe(await missing.text());
      expect(runNowCalls).toHaveLength(0);
    });
  });

  it("valid token → 202 with runId and runNow called with wrapped input", async () => {
    hooks.set(TOKEN, { automationId, enabled: true });
    await withWebhookServer(async (origin) => {
      const response = await post(origin, TOKEN, "build failed on main");
      expect(response.status).toBe(202);
      expect(await response.json()).toEqual({ runId: "run-1" });
      expect(runNowCalls).toEqual([{ automationId, externalInput: "build failed on main" }]);
      // The service wraps it; this is what the run's prompt becomes.
      expect(wrapExternalInput("Prompt.", runNowCalls[0]!.externalInput!)).toContain(
        "```text\nbuild failed on main\n```",
      );
    });
  });

  it("body over 16 KB is truncated, not rejected", async () => {
    hooks.set(TOKEN, { automationId, enabled: true });
    await withWebhookServer(async (origin) => {
      const response = await post(origin, TOKEN, "x".repeat(WEBHOOK_BODY_MAX_BYTES * 4));
      expect(response.status).toBe(202);
      expect(runNowCalls[0]?.externalInput).toHaveLength(WEBHOOK_BODY_MAX_BYTES);
    });
  });

  it("31st call within a minute → 429", async () => {
    hooks.set(TOKEN, { automationId, enabled: true });
    await withWebhookServer(async (origin) => {
      for (let call = 0; call < 30; call += 1) {
        expect((await post(origin, TOKEN, `call ${call}`)).status).toBe(202);
      }
      const limited = await post(origin, TOKEN, "one too many");
      expect(limited.status).toBe(429);
      expect(limited.headers.get("retry-after")).toBe("60");
      expect(runNowCalls).toHaveLength(30);
    });
  });

  it("disable removes the hook → 404", async () => {
    hooks.set(TOKEN, { automationId, enabled: true });
    await withWebhookServer(async (origin) => {
      expect((await post(origin, TOKEN, "first")).status).toBe(202);
      hooks.delete(TOKEN);
      expect((await post(origin, TOKEN, "second")).status).toBe(404);
      expect(runNowCalls).toHaveLength(1);
    });
  });

  it("a paused routine does not run from its link → 409", async () => {
    hooks.set(TOKEN, { automationId, enabled: false });
    await withWebhookServer(async (origin) => {
      const response = await post(origin, TOKEN, "hello");
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: "This routine is paused." });
      expect(runNowCalls).toHaveLength(0);
    });
  });

  it("only POST starts a run", async () => {
    hooks.set(TOKEN, { automationId, enabled: true });
    await withWebhookServer(async (origin) => {
      const response = await fetch(`${origin}/hooks/automation/${TOKEN}`);
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("POST");
      expect(runNowCalls).toHaveLength(0);
    });
  });
});
