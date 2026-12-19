import { describe, expect, it } from "vitest";

import { VoiceProviderError } from "../speaking/types";
import { listBrainModels, runApiBrain, type VoiceTool } from "./apiBrain";

type Call = { url: string; init: RequestInit; body: any };

function fakeFetch(replies: Array<{ status?: number; json: unknown }>) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: RequestInit) => {
    calls.push({ url, init, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const reply = replies.shift();
    if (!reply) throw new Error("no more replies");
    return new Response(JSON.stringify(reply.json), {
      status: reply.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, fetch };
}

const header = (call: Call, name: string) => new Headers(call.init.headers).get(name);

function openAppTool(opened: string[]): VoiceTool {
  return {
    name: "open_app",
    description: "Open an app",
    parameters: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
      additionalProperties: false,
    },
    run: async (input) => {
      opened.push(String(input.name));
      return "Opened.";
    },
  };
}

const anthropicMessage = (content: unknown[], stop_reason: string) => ({
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "claude-opus-5-5",
  content,
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 5 },
});

describe("Claude brain", () => {
  it("runs a tool, then answers in words", async () => {
    const { calls, fetch } = fakeFetch([
      {
        json: anthropicMessage(
          [{ type: "tool_use", id: "tu_1", name: "open_app", input: { name: "Brave" } }],
          "tool_use",
        ),
      },
      { json: anthropicMessage([{ type: "text", text: "Brave is open." }], "end_turn") },
    ]);
    const opened: string[] = [];
    const text = await runApiBrain({
      provider: "anthropic",
      model: "claude-opus-5-5",
      key: "sk-ant-test-1234",
      fetch,
      system: "Be brief.",
      history: [{ role: "user", text: "open brave" }],
      tools: [openAppTool(opened)],
      webSearch: true,
    });
    expect(text).toBe("Brave is open.");
    expect(opened).toEqual(["Brave"]);
    expect(calls[0]!.url).toBe("https://api.anthropic.com/v1/messages");
    expect(header(calls[0]!, "x-api-key")).toBe("sk-ant-test-1234");
    expect(calls[0]!.body.model).toBe("claude-opus-5-5");
    expect(calls[0]!.body.output_config).toEqual({ effort: "low" });
    expect(calls[0]!.body.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "open_app",
      "web_search",
    ]);
    // The tool's answer goes back in one user message after the assistant's turn, kept whole.
    expect(calls[1]!.body.messages.at(-2).content[0].type).toBe("tool_use");
    expect(calls[1]!.body.messages.at(-1).content[0]).toMatchObject({
      type: "tool_result",
      tool_use_id: "tu_1",
      content: "Opened.",
    });
  });

  it("explains a wrong key instead of throwing a raw error", async () => {
    const { fetch } = fakeFetch([
      {
        status: 401,
        json: {
          type: "error",
          error: { type: "authentication_error", message: "invalid x-api-key" },
        },
      },
    ]);
    const run = runApiBrain({
      provider: "anthropic",
      model: "claude-opus-5-5",
      key: "bad",
      fetch,
      system: "",
      history: [{ role: "user", text: "hi" }],
      tools: [],
      webSearch: false,
    });
    await expect(run).rejects.toMatchObject({ code: "invalid_key" });
    await expect(run).rejects.toBeInstanceOf(VoiceProviderError);
  });

  it("lists Claude models for the picker", async () => {
    const { calls, fetch } = fakeFetch([
      {
        json: {
          data: [
            { id: "claude-sonnet-5-5", type: "model", display_name: "S", created_at: "2026-01-01" },
            { id: "claude-opus-5-5", type: "model", display_name: "O", created_at: "2026-01-01" },
          ],
          has_more: false,
          first_id: "a",
          last_id: "b",
        },
      },
    ]);
    const models = await listBrainModels({ provider: "anthropic", key: "k", fetch });
    expect(models[0]).toBe("claude-opus-5-5");
    expect(models).toContain("claude-sonnet-5-5");
    expect(calls[0]!.url).toContain("/v1/models");
  });
});

describe("OpenAI brain", () => {
  it("runs a function call, then answers in words", async () => {
    const { calls, fetch } = fakeFetch([
      {
        json: {
          id: "resp_1",
          output: [
            {
              type: "function_call",
              call_id: "call_1",
              name: "open_app",
              arguments: '{"name":"Safari"}',
            },
          ],
        },
      },
      {
        json: {
          id: "resp_2",
          output: [{ type: "message", content: [{ type: "output_text", text: "Safari's up." }] }],
        },
      },
    ]);
    const opened: string[] = [];
    const text = await runApiBrain({
      provider: "openai",
      model: "gpt-6.1-terra",
      key: "sk-test-9999",
      fetch,
      system: "Be brief.",
      history: [
        { role: "user", text: "hi" },
        { role: "assistant", text: "Hey." },
        { role: "user", text: "open safari" },
      ],
      tools: [openAppTool(opened)],
      webSearch: true,
    });
    expect(text).toBe("Safari's up.");
    expect(opened).toEqual(["Safari"]);
    expect(calls[0]!.url).toBe("https://api.openai.com/v1/responses");
    expect(header(calls[0]!, "authorization")).toBe("Bearer sk-test-9999");
    expect(calls[0]!.body.instructions).toBe("Be brief.");
    expect(calls[0]!.body.tools.map((tool: { type: string }) => tool.type)).toEqual([
      "function",
      "web_search",
    ]);
    expect(calls[1]!.body.previous_response_id).toBe("resp_1");
    expect(calls[1]!.body.input).toEqual([
      { type: "function_call_output", call_id: "call_1", output: "Opened." },
    ]);
  });

  it("tells no quota apart from a rate limit", async () => {
    const { fetch } = fakeFetch([
      { status: 429, json: { error: { code: "insufficient_quota", message: "quota" } } },
    ]);
    await expect(
      runApiBrain({
        provider: "openai",
        model: "gpt-6.1-terra",
        key: "k",
        fetch,
        system: "",
        history: [{ role: "user", text: "hi" }],
        tools: [],
        webSearch: false,
      }),
    ).rejects.toMatchObject({ code: "no_quota" });
  });

  it("lists only chat models, the fast default first", async () => {
    const { fetch } = fakeFetch([
      {
        json: {
          data: [
            { id: "gpt-6.3-astra" },
            { id: "gpt-4o-mini-transcribe" },
            { id: "gpt-6.1-terra" },
            { id: "text-embedding-3-small" },
            { id: "tts-1" },
          ],
        },
      },
    ]);
    const models = await listBrainModels({ provider: "openai", key: "k", fetch });
    expect(models).toEqual(["gpt-6.1-terra", "gpt-6.3-astra"]);
  });
});
