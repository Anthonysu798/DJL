import {
  CommandId,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  MessageId,
  PROVIDER_HANDOFF_ACTIVITY_KIND,
  ProjectId,
  ThreadId,
} from "@djl/contracts";
import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { describe, expect, it } from "vitest";

import { OrchestrationCommandReceiptRepositoryLive } from "../../persistence/Layers/OrchestrationCommandReceipts.ts";
import { OrchestrationEventStoreLive } from "../../persistence/Layers/OrchestrationEventStore.ts";
import { SqlitePersistenceMemory } from "../../persistence/Layers/Sqlite.ts";
import { ServerConfig } from "../../config.ts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { OrchestrationEngineLive } from "./OrchestrationEngine.ts";
import { OrchestrationProjectionPipelineLive } from "./ProjectionPipeline.ts";
import { OrchestrationProjectionSnapshotQueryLive } from "./ProjectionSnapshotQuery.ts";
import { OrchestrationEngineService } from "../Services/OrchestrationEngine.ts";
import { ProjectionSnapshotQuery } from "../Services/ProjectionSnapshotQuery.ts";

describe("in-thread provider switch projection", () => {
  it("persists the switch, its handoff record and the divider across reloads", async () => {
    const layer = OrchestrationEngineLive.pipe(
      Layer.provideMerge(OrchestrationProjectionPipelineLive),
      Layer.provideMerge(OrchestrationProjectionSnapshotQueryLive),
      Layer.provideMerge(OrchestrationEventStoreLive),
      Layer.provideMerge(OrchestrationCommandReceiptRepositoryLive),
      Layer.provideMerge(SqlitePersistenceMemory),
      Layer.provideMerge(
        ServerConfig.layerTest(process.cwd(), { prefix: "djl-provider-switch-test-" }),
      ),
      Layer.provideMerge(NodeServices.layer),
    );
    const runtime = ManagedRuntime.make(layer);
    const run = <A, E>(effect: Effect.Effect<A, E>) => runtime.runPromise(effect);
    const engine = await runtime.runPromise(Effect.service(OrchestrationEngineService));
    const query = await runtime.runPromise(Effect.service(ProjectionSnapshotQuery));
    const projectId = ProjectId.makeUnsafe("project-switch");
    const threadId = ThreadId.makeUnsafe("thread-switch");
    const createdAt = "2026-12-01T00:00:00.000Z";
    const codex = { provider: "codex", model: "gpt-5-codex" } as const;
    const claude = { provider: "claudeAgent", model: "claude-opus-4-6" } as const;
    const turn = (index: number, modelSelection: typeof codex | typeof claude) =>
      engine.dispatch({
        type: "thread.turn.start",
        commandId: CommandId.makeUnsafe(`cmd-turn-${index}`),
        threadId,
        message: {
          messageId: MessageId.makeUnsafe(`message-${index}`),
          role: "user",
          text: `message ${index}`,
          attachments: [],
        },
        modelSelection,
        interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
        runtimeMode: "full-access",
        createdAt: `2026-12-01T00:0${index}:00.000Z`,
      });

    try {
      await run(
        engine.dispatch({
          type: "project.create",
          commandId: CommandId.makeUnsafe("cmd-project"),
          projectId,
          title: "Switch",
          workspaceRoot: "/tmp/project-switch",
          defaultModelSelection: codex,
          createdAt,
        }),
      );
      await run(
        engine.dispatch({
          type: "thread.create",
          commandId: CommandId.makeUnsafe("cmd-thread"),
          threadId,
          projectId,
          title: "Switch",
          modelSelection: codex,
          interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
          runtimeMode: "full-access",
          branch: null,
          worktreePath: null,
          createdAt,
        }),
      );
      await run(turn(1, codex));
      await run(turn(2, claude));

      const thread = Option.getOrNull(await run(query.getThreadDetailById(threadId)));
      expect(thread?.modelSelection).toEqual(claude);
      expect(thread?.runtimeMode).toBe("bypass-permissions");
      expect(thread?.handoff).toMatchObject({
        sourceProvider: "codex",
        sourceModelSelection: codex,
        mode: "in-place",
        bootstrapStatus: "pending",
      });
      expect(
        thread?.activities.filter((activity) => activity.kind === PROVIDER_HANDOFF_ACTIVITY_KIND),
      ).toEqual([
        expect.objectContaining({
          payload: { from: codex, to: claude, messageId: "message-2" },
        }),
      ]);

      const shell = await run(query.getShellSnapshot());
      expect(shell.threads.find((candidate) => candidate.id === threadId)?.handoff).toMatchObject({
        mode: "in-place",
        sourceProvider: "codex",
      });
    } finally {
      await runtime.dispose();
    }
  });
});
