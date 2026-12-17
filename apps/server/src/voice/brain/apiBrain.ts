// FILE: apiBrain.ts
// Purpose: The brain on the person's own API key, Claude (through the Anthropic SDK) or OpenAI
// (the Responses API). No program to start, so a reply takes about a second. Runs the tool loop
// the call gives it and returns what to say. Keys are passed in, never logged.

import Anthropic from "@anthropic-ai/sdk";
import type { VoiceApiBrainProvider } from "@djl/contracts";

import { type FetchLike, VoiceProviderError, errorForStatus, send } from "../speaking/types";

export interface VoiceTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: {
    readonly type: "object";
    readonly properties: Record<string, unknown>;
    readonly required: readonly string[];
    readonly additionalProperties: false;
  };
  /** Returns plain text for the brain; throwing tells the brain the step failed. */
  readonly run: (input: Record<string, unknown>) => Promise<string>;
}

export interface BrainTurn {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface ApiBrainRequest {
  readonly provider: VoiceApiBrainProvider;
  readonly model: string;
  readonly key: string;
  readonly fetch: FetchLike;
  readonly system: string;
  readonly history: readonly BrainTurn[];
  readonly tools: readonly VoiceTool[];
  /** Lets the brain search the web itself (news, facts, places). */
  readonly webSearch: boolean;
  /** Called when the brain has read web results, so its tools can treat what follows with care. */
  readonly onUntrustedContent?: () => void;
  /**
   * Gets the reply as it is written, so it can be spoken sentence by sentence. A line break marks
   * the end of what it said before using a tool ("Let me check"). The returned text is then all
   * of it, not only the part after the last tool.
   */
  readonly onText?: (text: string) => void;
  /** Aborted when a newer turn takes over: the brain stops at once. */
  readonly signal?: AbortSignal;
}

/** Tool rounds per reply; a voice turn that needs more is doing too much at once. */
const MAX_ROUNDS = 6;
const MAX_OUTPUT_TOKENS = 1024;
const OPENAI_URL = "https://api.openai.com/v1";

async function runTool(tool: VoiceTool | undefined, input: unknown): Promise<string> {
  if (!tool) return "That tool does not exist.";
  try {
    const args = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return await tool.run(args);
  } catch (error) {
    return `Failed: ${error instanceof Error ? error.message : "unknown error"}`;
  }
}

// ---- Claude ----------------------------------------------------------------------------------

/** Models before Claude 4.6 take neither effort nor the newer web search. */
const isOlderClaude = (model: string) =>
  /claude-(?:3|opus-4-[015]|sonnet-4-[05]|haiku-4-5|opus-4$|sonnet-4$)/.test(model);

function anthropicClient(key: string, fetch: FetchLike) {
  return new Anthropic({
    apiKey: key,
    fetch: fetch as unknown as NonNullable<ConstructorParameters<typeof Anthropic>[0]>["fetch"],
    maxRetries: 1,
    timeout: 30_000,
  });
}

function anthropicError(error: unknown): VoiceProviderError {
  if (error instanceof VoiceProviderError) return error;
  if (error instanceof Anthropic.APIConnectionError) return new VoiceProviderError("network");
  if (error instanceof Anthropic.APIError) {
    if (error.status === 400 && /credit balance/i.test(error.message)) {
      return new VoiceProviderError("no_quota");
    }
    return (
      errorForStatus(error.status ?? 0) ??
      new VoiceProviderError("unknown", "Claude did not answer.")
    );
  }
  return new VoiceProviderError("unknown", "Claude did not answer.");
}

async function runClaude(request: ApiBrainRequest): Promise<string> {
  const client = anthropicClient(request.key, request.fetch);
  const older = isOlderClaude(request.model);
  const tools: Anthropic.ToolUnion[] = request.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters as unknown as Anthropic.Tool.InputSchema,
  }));
  if (request.webSearch) {
    tools.push(
      older
        ? { type: "web_search_20250305", name: "web_search", max_uses: 2 }
        : { type: "web_search_20260209", name: "web_search", max_uses: 2 },
    );
  }
  const messages: Anthropic.MessageParam[] = request.history.map((turn) => ({
    role: turn.role,
    content: turn.text,
  }));
  const onText = request.onText;
  const written: string[] = [];
  try {
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      const params = {
        model: request.model,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: request.system,
        messages,
        ...(tools.length > 0 ? { tools } : {}),
        ...(older ? {} : { output_config: { effort: "low" as const } }),
      };
      let response: Anthropic.Message;
      const signal = request.signal ? { signal: request.signal } : {};
      if (onText) {
        const stream = client.messages.stream(params, signal);
        stream.on("text", (delta) => onText(delta));
        // A finished text block can be said now, before a web search that may follow it.
        stream.on("contentBlock", (block) => {
          if (block.type === "text") onText("\n");
        });
        response = await stream.finalMessage();
      } else {
        response = await client.messages.create(params, signal);
      }
      if (response.stop_reason === "refusal") return onText ? written.join(" ").trim() : "";
      const text = response.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join(" ")
        .trim();
      if (text) written.push(text);
      if (response.content.some((block) => block.type === "web_search_tool_result")) {
        request.onUntrustedContent?.();
      }
      if (response.stop_reason === "tool_use" || response.stop_reason === "pause_turn") {
        // The whole reply goes back unchanged, thinking blocks included.
        messages.push({ role: "assistant", content: response.content });
        if (response.stop_reason === "pause_turn") continue;
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type !== "tool_use") continue;
          const tool = request.tools.find((candidate) => candidate.name === block.name);
          results.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: await runTool(tool, block.input),
          });
        }
        messages.push({ role: "user", content: results });
        continue;
      }
      return onText ? written.join(" ").trim() : text;
    }
    return onText ? written.join(" ").trim() : "";
  } catch (error) {
    throw anthropicError(error);
  }
}

// ---- OpenAI ----------------------------------------------------------------------------------

interface OpenAiOutputItem {
  readonly type: string;
  readonly call_id?: string;
  readonly name?: string;
  readonly arguments?: string;
  readonly content?: ReadonlyArray<{ readonly type: string; readonly text?: string }>;
}

async function openAiError(response: Response): Promise<VoiceProviderError> {
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; type?: string };
  } | null;
  const code = body?.error?.code ?? body?.error?.type;
  if (code === "insufficient_quota") return new VoiceProviderError("no_quota");
  return (
    errorForStatus(response.status) ?? new VoiceProviderError("unknown", "OpenAI did not answer.")
  );
}

const isReasoningOpenAi = (model: string) => /^(gpt-[5-9]|o\d)/.test(model);

async function runOpenAi(request: ApiBrainRequest): Promise<string> {
  const tools: unknown[] = request.tools.map((tool) => ({
    type: "function",
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));
  if (request.webSearch) tools.push({ type: "web_search" });
  let input: unknown[] = request.history.map((turn) => ({ role: turn.role, content: turn.text }));
  let previousResponseId: string | undefined;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const response = await send(
      request.fetch,
      `${OPENAI_URL}/responses`,
      {
        method: "POST",
        ...(request.signal ? { signal: request.signal } : {}),
        headers: {
          authorization: `Bearer ${request.key}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: request.model,
          instructions: request.system,
          input,
          ...(tools.length > 0 ? { tools } : {}),
          ...(previousResponseId ? { previous_response_id: previousResponseId } : {}),
          ...(isReasoningOpenAi(request.model) ? { reasoning: { effort: "low" } } : {}),
          max_output_tokens: MAX_OUTPUT_TOKENS,
        }),
      },
      30_000,
    );
    if (!response.ok) throw await openAiError(response);
    const body = (await response.json()) as { id: string; output?: OpenAiOutputItem[] };
    const output = body.output ?? [];
    if (output.some((item) => item.type === "web_search_call")) request.onUntrustedContent?.();
    const calls = output.filter((item) => item.type === "function_call");
    if (calls.length === 0) {
      return output
        .flatMap((item) =>
          item.type === "message"
            ? (item.content ?? []).flatMap((part) =>
                part.type === "output_text" && part.text ? [part.text] : [],
              )
            : [],
        )
        .join(" ")
        .trim();
    }
    const results: unknown[] = [];
    for (const call of calls) {
      const tool = request.tools.find((candidate) => candidate.name === call.name);
      let args: unknown = {};
      try {
        args = JSON.parse(call.arguments ?? "{}");
      } catch {
        args = null;
      }
      results.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: args === null ? "The arguments were not valid JSON." : await runTool(tool, args),
      });
    }
    previousResponseId = body.id;
    input = results;
  }
  return "";
}

export async function runApiBrain(request: ApiBrainRequest): Promise<string> {
  if (request.provider === "anthropic") return runClaude(request);
  // OpenAI's reply arrives whole; it is still spoken sentence by sentence from here.
  const text = await runOpenAi(request);
  if (text) request.onText?.(text);
  return text;
}

// ---- Keys and models -------------------------------------------------------------------------

const OPENAI_CHAT = /^(gpt-|o\d|chatgpt-)/;
const OPENAI_NOT_CHAT =
  /(audio|realtime|transcribe|tts|image|embedding|search|instruct|codex|dall)/;
const PREFERRED: Record<VoiceApiBrainProvider, readonly string[]> = {
  anthropic: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
  openai: ["gpt-6.1-terra", "gpt-6-luna", "gpt-6.3-astra"],
};

function preferredFirst(provider: VoiceApiBrainProvider, models: string[]): string[] {
  const rank = (model: string) => {
    const index = PREFERRED[provider].indexOf(model);
    return index === -1 ? PREFERRED[provider].length : index;
  };
  return [...new Set(models)].toSorted((a, b) => rank(a) - rank(b) || b.localeCompare(a));
}

/** Lists the models the key can use; this is also how a key is checked. */
export async function listBrainModels(input: {
  readonly provider: VoiceApiBrainProvider;
  readonly key: string;
  readonly fetch: FetchLike;
}): Promise<string[]> {
  if (input.provider === "anthropic") {
    try {
      const ids: string[] = [];
      for await (const model of anthropicClient(input.key, input.fetch).models.list()) {
        ids.push(model.id);
      }
      return preferredFirst("anthropic", ids);
    } catch (error) {
      throw anthropicError(error);
    }
  }
  const response = await send(input.fetch, `${OPENAI_URL}/models`, {
    method: "GET",
    headers: { authorization: `Bearer ${input.key}` },
  });
  if (!response.ok) throw await openAiError(response);
  const body = (await response.json()) as { data?: Array<{ id?: string }> };
  const ids = (body.data ?? [])
    .map((model) => model.id ?? "")
    .filter((id) => OPENAI_CHAT.test(id) && !OPENAI_NOT_CHAT.test(id));
  return preferredFirst("openai", ids);
}
