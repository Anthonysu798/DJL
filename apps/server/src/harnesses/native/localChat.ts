/**
 * Local chat native driver: streams a text chat from the user's own Ollama (native `/api/chat`,
 * which honours `num_ctx`) or LM Studio (OpenAI-compatible `/v1/chat/completions`). No tools or
 * attachments in this cut. Building a driver never calls a runtime, so listing models is cheap.
 */
import type { ProviderListModelsResult, ProviderModelDescriptor } from "@djl/contracts";
import { randomUUID } from "node:crypto";
import { totalmem } from "node:os";

import type { NativeDriver, NativeDriverFactory, NativeSink } from "./types";

export interface LocalChatDriverDeps {
  readonly fetchImpl?: typeof fetch;
  readonly totalMemoryBytes?: number;
  readonly ollamaBaseUrl?: string;
  readonly lmStudioBaseUrl?: string;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

type Runtime = "ollama" | "lmStudio";

const OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const LM_STUDIO_BASE_URL = "http://127.0.0.1:1234";
const RUNTIME_NAMES: Record<Runtime, string> = { ollama: "Ollama", lmStudio: "LM Studio" };
const LIST_TIMEOUT_MS = 2_000;
const GiB = 1024 ** 3;

const SYSTEM_PROMPT =
  "You are a helpful assistant running locally inside the DJL desktop app. Answer directly and concisely.";

function parseLocalModel(slug: string | undefined): { runtime: Runtime; name: string } {
  const match = slug?.match(/^(ollama|lmstudio)\/(.+)$/);
  if (!match)
    throw new Error(slug ? `${slug} is not a local model.` : "Choose a local model first.");
  return { runtime: match[1] === "ollama" ? "ollama" : "lmStudio", name: match[2]! };
}

const localModel = (slug: string, name: string): ProviderModelDescriptor => ({
  slug,
  name,
  processingLocality: "local",
  supportsToolCalls: false,
  supportsAttachments: false,
});

async function errorMessage(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { error?: string | { message?: string } };
    return typeof body.error === "string" ? body.error : body.error?.message;
  } catch {
    return undefined;
  }
}

/** Lines of a streamed body. A dropped connection ends the lines early instead of throwing. */
async function* lines(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      let chunk: Awaited<ReturnType<typeof reader.read>>;
      try {
        chunk = await reader.read();
      } catch (error) {
        if (signal.aborted) throw error;
        return;
      }
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let index: number;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (line) yield line;
      }
    }
    if (buffer.trim()) yield buffer.trim();
  } finally {
    reader.releaseLock();
  }
}

export const createLocalChatDriverFactory =
  (deps: LocalChatDriverDeps): NativeDriverFactory =>
  async (input, sink: NativeSink): Promise<NativeDriver> => {
    const fetchImpl = deps.fetchImpl ?? fetch;
    const baseUrls: Record<Runtime, string> = {
      ollama: deps.ollamaBaseUrl ?? OLLAMA_BASE_URL,
      lmStudio: deps.lmStudioBaseUrl ?? LM_STUDIO_BASE_URL,
    };
    const history: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }];
    const contextByModel = new Map<string, number>();
    let model = input.modelSelection?.model;
    let controller: AbortController | null = null;

    const post = async (runtime: Runtime, path: string, body: unknown, signal: AbortSignal) => {
      try {
        return await fetchImpl(`${baseUrls[runtime]}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal,
        });
      } catch (error) {
        if (signal.aborted) throw error;
        throw new Error(`${RUNTIME_NAMES[runtime]} isn't running. Start it, then try again.`, {
          cause: error,
        });
      }
    };

    // The model's trained context, capped at what DJL used for its own Ollama: 64k, or 32k on a
    // computer with less than 16 GB of memory. Ollama otherwise uses a small default window.
    const ollamaContext = async (name: string, signal: AbortSignal) => {
      const cap = (deps.totalMemoryBytes ?? totalmem()) < 16 * GiB ? 32_768 : 65_536;
      const known = contextByModel.get(name);
      if (known) return known;
      let trained: number | undefined;
      try {
        const response = await fetchImpl(`${baseUrls.ollama}/api/show`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: name }),
          signal,
        });
        if (response.ok) {
          const info = ((await response.json()) as { model_info?: Record<string, unknown> })
            .model_info;
          const value = Object.entries(info ?? {}).find(([key]) =>
            key.endsWith(".context_length"),
          )?.[1];
          if (typeof value === "number" && value > 0) trained = value;
        }
      } catch {
        // No trained length: the cap alone.
      }
      const context = trained ? Math.min(trained, cap) : cap;
      if (trained) contextByModel.set(name, context);
      return context;
    };

    const openStream = async (
      runtime: Runtime,
      name: string,
      numCtx: number,
      signal: AbortSignal,
    ) => {
      const response =
        runtime === "ollama"
          ? await post(
              runtime,
              "/api/chat",
              { model: name, messages: history, stream: true, options: { num_ctx: numCtx } },
              signal,
            )
          : await post(
              runtime,
              "/v1/chat/completions",
              { model: name, messages: history, stream: true },
              signal,
            );
      if (response.status === 404)
        throw new Error(
          runtime === "ollama"
            ? `Download ${name} in Settings › Local Models.`
            : `Load ${name} in LM Studio.`,
        );
      if (!response.ok)
        throw new Error(
          (await errorMessage(response)) ??
            `${RUNTIME_NAMES[runtime]} returned an error (HTTP ${response.status}).`,
        );
      if (!response.body) throw new Error(`${RUNTIME_NAMES[runtime]} returned an empty reply.`);
      return response.body;
    };

    return {
      id: randomUUID(),
      async send(request) {
        if (request.modelSelection?.model) model = request.modelSelection.model;
        const { runtime, name } = parseLocalModel(model);
        history.push({ role: "user", content: request.input ?? "" });
        const requestController = new AbortController();
        controller = requestController;
        const { signal } = requestController;
        const itemId = `assistant-${randomUUID()}`;
        let reply = "";
        const emitText = (delta: string) => {
          reply += delta;
          sink.emit({
            type: "content.delta",
            itemId,
            payload: { streamKind: "assistant_text", delta },
          });
        };
        try {
          const numCtx = runtime === "ollama" ? await ollamaContext(name, signal) : 0;
          const body = await openStream(runtime, name, numCtx, signal);
          let finished = false;
          for await (const line of lines(body, signal)) {
            if (runtime === "ollama") {
              const chunk = JSON.parse(line) as {
                message?: { content?: string };
                done?: boolean;
                error?: string;
                prompt_eval_count?: number;
                eval_count?: number;
              };
              if (chunk.error) throw new Error(chunk.error);
              if (chunk.message?.content) emitText(chunk.message.content);
              if (!chunk.done) continue;
              finished = true;
              const input = chunk.prompt_eval_count;
              const output = chunk.eval_count;
              if (typeof input === "number" && typeof output === "number")
                sink.emit({
                  type: "thread.token-usage.updated",
                  payload: {
                    usage: {
                      usedTokens: input + output,
                      inputTokens: input,
                      outputTokens: output,
                      maxTokens: numCtx,
                    },
                  },
                });
              continue;
            }
            if (!line.startsWith("data:")) continue;
            const data = line.slice("data:".length).trim();
            if (data === "[DONE]") {
              finished = true;
              continue;
            }
            const chunk = JSON.parse(data) as {
              choices?: { delta?: { content?: string } }[];
              error?: string | { message?: string };
            };
            if (chunk.error)
              throw new Error(
                typeof chunk.error === "string"
                  ? chunk.error
                  : (chunk.error.message ?? "LM Studio returned an error."),
              );
            const delta = chunk.choices?.[0]?.delta?.content;
            if (delta) emitText(delta);
          }
          if (!finished)
            throw new Error(`${RUNTIME_NAMES[runtime]} stopped before finishing the reply.`);
        } catch (error) {
          if (signal.aborted) {
            sink.emit({ type: "turn.completed", payload: { state: "interrupted" } });
            if (reply) history.push({ role: "assistant", content: reply });
            return;
          }
          // Keep a partial reply; a turn that produced nothing leaves no trace, so a retry
          // does not send the same message twice.
          if (reply) history.push({ role: "assistant", content: reply });
          else history.pop();
          throw error;
        } finally {
          if (controller === requestController) controller = null;
        }
        if (reply) history.push({ role: "assistant", content: reply });
      },
      async interrupt() {
        controller?.abort();
      },
      close() {
        controller?.abort();
      },
      models: () => listLocalChatModels(deps),
    };
  };

/** Models from whichever runtimes answer; a runtime that does not answer lists nothing. */
export async function listLocalChatModels(
  deps: LocalChatDriverDeps,
): Promise<ProviderListModelsResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const get = async <T>(url: string): Promise<T | undefined> => {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(LIST_TIMEOUT_MS) });
      return response.ok ? ((await response.json()) as T) : undefined;
    } catch {
      return undefined;
    }
  };
  const [ollama, lmStudio] = await Promise.all([
    get<{ models?: { name?: string }[] }>(`${deps.ollamaBaseUrl ?? OLLAMA_BASE_URL}/api/tags`),
    get<{ data?: { id?: string }[] }>(`${deps.lmStudioBaseUrl ?? LM_STUDIO_BASE_URL}/v1/models`),
  ]);
  return {
    models: [
      ...(ollama?.models ?? []).flatMap((entry) =>
        entry.name ? [localModel(`ollama/${entry.name}`, entry.name)] : [],
      ),
      ...(lmStudio?.data ?? []).flatMap((entry) =>
        entry.id ? [localModel(`lmstudio/${entry.id}`, entry.id)] : [],
      ),
    ],
    source: "local",
  };
}
