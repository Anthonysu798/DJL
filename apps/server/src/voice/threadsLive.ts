// FILE: threadsLive.ts
// Purpose: The voice agent's view of DJL threads, from the orchestration engine: list them with a
// short status, read the latest reply, and send, stop or start work as the user would.

import { randomUUID } from "node:crypto";
import {
  CommandId,
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_RUNTIME_MODE,
  MessageId,
  type ModelSelection,
  type OrchestrationReadModel,
  type OrchestrationThread,
  ProjectId,
  ThreadId,
} from "@djl/contracts";
import { Effect } from "effect";

import type { OrchestrationEngineShape } from "../orchestration/Services/OrchestrationEngine";
import type { ThreadStatus, ThreadSummary, ThreadsPort } from "./tools/voiceTools";

const SHORT_REPLY = 240;
const LONG_REPLY = 2_000;

function statusOf(thread: OrchestrationThread): ThreadStatus {
  if (thread.hasPendingApprovals || thread.hasPendingUserInput) return "needs you";
  const session = thread.session?.status;
  if (session === "running" || session === "starting" || thread.latestTurn?.state === "running") {
    return "working";
  }
  if (session === "error" || thread.latestTurn?.state === "error") return "failed";
  if (thread.latestTurn?.state === "completed") return "finished";
  return "idle";
}

const lastAssistantText = (thread: OrchestrationThread) =>
  thread.messages.findLast((message) => message.role === "assistant")?.text.trim() ?? "";

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;

const live = (thread: OrchestrationThread) => !thread.deletedAt && !thread.archivedAt;

const projectTitle = (model: OrchestrationReadModel, projectId: string) =>
  model.projects.find((project) => project.id === projectId)?.title ?? "a project";
const now = () => new Date().toISOString();

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function threadsLive(
  engine: OrchestrationEngineShape,
  fallbackModel: () => Promise<ModelSelection | undefined>,
): ThreadsPort {
  const readModel = () => Effect.runPromise(engine.getReadModel());
  const dispatch = (command: Parameters<OrchestrationEngineShape["dispatch"]>[0]) =>
    Effect.runPromise(engine.dispatch(command));
  const threadById = async (id: string) => {
    const thread = (await readModel()).threads.find((entry) => entry.id === id);
    if (!thread || !live(thread)) throw new Error("That thread is gone.");
    return thread;
  };

  return {
    list: async () => {
      const model = await readModel();
      return model.threads
        .filter(live)
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 40)
        .map(
          (thread): ThreadSummary => ({
            id: thread.id,
            title: thread.title,
            project: projectTitle(model, thread.projectId),
            agent: thread.modelSelection.provider,
            status: statusOf(thread),
            lastReply: clip(lastAssistantText(thread), SHORT_REPLY),
            updatedAt: thread.updatedAt,
          }),
        );
    },
    lastReply: async (threadId) => clip(lastAssistantText(await threadById(threadId)), LONG_REPLY),
    send: async (threadId, text) => {
      const thread = await threadById(threadId);
      await dispatch({
        type: "thread.turn.start",
        commandId: CommandId.makeUnsafe(`voice:${randomUUID()}`),
        threadId: thread.id,
        message: {
          messageId: MessageId.makeUnsafe(`voice:${randomUUID()}`),
          role: "user",
          text,
          attachments: [],
        },
        modelSelection: thread.modelSelection,
        dispatchMode: "queue",
        dispatchOrigin: "user",
        runtimeMode: thread.runtimeMode,
        interactionMode: thread.interactionMode,
        createdAt: now(),
      });
    },
    stop: async (threadId) => {
      const thread = await threadById(threadId);
      await dispatch({
        type: "thread.turn.interrupt",
        commandId: CommandId.makeUnsafe(`voice:${randomUUID()}`),
        threadId: thread.id,
        ...(thread.latestTurn ? { turnId: thread.latestTurn.turnId } : {}),
        createdAt: now(),
      });
    },
    start: async ({ prompt, project, agent }) => {
      const model = await readModel();
      const recent = model.threads
        .filter(live)
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const projects = model.projects.filter((entry) => !("deletedAt" in entry && entry.deletedAt));
      const wanted = project ? words(project) : "";
      const target = wanted
        ? (projects.find((entry) => words(entry.title) === wanted) ??
          projects.find((entry) => words(entry.title).includes(wanted)))
        : (projects.find((entry) => entry.id === recent[0]?.projectId) ?? projects[0]);
      if (!target)
        throw new Error(project ? `No project called ${project}.` : "There are no projects yet.");
      const sameProject = recent.find((thread) => thread.projectId === target.id);
      const agentModel =
        agent && agent in DEFAULT_MODEL_BY_PROVIDER
          ? ({
              provider: agent,
              model: DEFAULT_MODEL_BY_PROVIDER[agent as keyof typeof DEFAULT_MODEL_BY_PROVIDER],
            } as ModelSelection)
          : undefined;
      const modelSelection: ModelSelection = agentModel ??
        sameProject?.modelSelection ??
        target.defaultModelSelection ??
        (await fallbackModel()) ?? { provider: "codex", model: DEFAULT_MODEL_BY_PROVIDER.codex };
      // New work runs the way the user's own latest thread in that project runs (full access
      // or asking first), never with more access than they chose there.
      const runtimeMode = sameProject?.runtimeMode ?? DEFAULT_RUNTIME_MODE;
      const threadId = ThreadId.makeUnsafe(randomUUID());
      const title = clip(prompt.replace(/\s+/g, " ").trim(), 60) || "Voice task";
      const createdAt = now();
      await dispatch({
        type: "thread.create",
        commandId: CommandId.makeUnsafe(`voice:${randomUUID()}`),
        threadId,
        projectId: ProjectId.makeUnsafe(target.id),
        title,
        modelSelection,
        runtimeMode,
        interactionMode: "default",
        envMode: "local",
        branch: null,
        worktreePath: null,
        createdAt,
      });
      await dispatch({
        type: "thread.turn.start",
        commandId: CommandId.makeUnsafe(`voice:${randomUUID()}`),
        threadId,
        message: {
          messageId: MessageId.makeUnsafe(`voice:${randomUUID()}`),
          role: "user",
          text: prompt,
          attachments: [],
        },
        modelSelection,
        dispatchMode: "queue",
        dispatchOrigin: "user",
        runtimeMode,
        interactionMode: "default",
        createdAt,
      });
      return { id: threadId, title, project: target.title };
    },
  };
}
