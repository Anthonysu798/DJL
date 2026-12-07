import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ThreadId } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import { UnusableSavedSessionError } from "../../provider/Errors";
import { isUnusableSavedSessionError } from "../../provider/savedSession";
import { acpPluginServers, createNativeAcpDriver, readAcpCommands, readAcpModels } from "./acp";

describe("ACP plugin servers", () => {
  const plugins = {
    bearerToken: "session-token",
    servers: [{ name: "djl_linear", url: "http://127.0.0.1:5000/mcp/linear" }],
  };
  it("offers plugins over HTTP to an agent that supports it", () => {
    expect(
      acpPluginServers({ agentCapabilities: { mcpCapabilities: { http: true } } }, plugins),
    ).toEqual([
      {
        type: "http",
        name: "djl_linear",
        url: "http://127.0.0.1:5000/mcp/linear",
        headers: [{ name: "Authorization", value: "Bearer session-token" }],
      },
    ]);
  });
  it("offers DJL's work tools, computer use included, beside the plugins", () => {
    const work = {
      name: "djl_work_1",
      url: "http://127.0.0.1:6000/mcp",
      bearerToken: "work-token",
    };
    expect(
      acpPluginServers({ agentCapabilities: { mcpCapabilities: { http: true } } }, undefined, work),
    ).toEqual([
      {
        type: "http",
        name: "djl_work_1",
        url: "http://127.0.0.1:6000/mcp",
        headers: [{ name: "Authorization", value: "Bearer work-token" }],
      },
    ]);
    expect(acpPluginServers({ agentCapabilities: {} }, plugins, work)).toEqual([]);
  });
  it("offers nothing to an agent without HTTP tool servers, or when no plugin is connected", () => {
    expect(acpPluginServers({ agentCapabilities: {} }, plugins)).toEqual([]);
    expect(acpPluginServers({}, plugins)).toEqual([]);
    expect(
      acpPluginServers({ agentCapabilities: { mcpCapabilities: { http: true } } }, undefined),
    ).toEqual([]);
  });
});

describe("ACP model discovery", () => {
  it("reads grouped model configuration choices without confusing thinking controls for models", () => {
    expect(
      readAcpModels({
        configOptions: [
          { id: "thinking", category: "thought_level", options: [{ value: "high", name: "High" }] },
          {
            id: "model",
            category: "model",
            options: [
              {
                group: "kimi-code",
                name: "Kimi Code",
                options: [{ value: "kimi-code/k3", name: "Kimi K3" }],
              },
            ],
          },
        ],
      }),
    ).toEqual([{ slug: "kimi-code/k3", name: "Kimi K3" }]);
  });
  it("retains support for the legacy ACP model catalog", () => {
    expect(
      readAcpModels({ models: { availableModels: [{ modelId: "grok-test", name: "Grok" }] } }),
    ).toEqual([{ slug: "grok-test", name: "Grok" }]);
  });
  it("reads the iFlow catalog published under session _meta", () => {
    expect(
      readAcpModels({
        _meta: {
          models: {
            currentModelId: "glm-4.7",
            availableModels: [{ id: "glm-4.7", name: "GLM-4.7" }],
          },
        },
      }),
    ).toEqual([{ slug: "glm-4.7", name: "GLM-4.7" }]);
  });
  it("does not invent models when the runtime advertises no model controls", () => {
    expect(() => readAcpModels({})).toThrow("did not advertise models");
  });
});

describe("ACP command discovery", () => {
  it("reads advertised commands with their input hint", () => {
    expect(
      readAcpCommands({
        sessionUpdate: "available_commands_update",
        availableCommands: [
          { name: "goal", description: "Set a goal", input: { hint: "<objective>" } },
          { name: "simplify", description: "" },
          { name: "" },
        ],
      }),
    ).toEqual([
      { name: "goal", description: "Set a goal", argumentHint: "<objective>" },
      { name: "simplify" },
    ]);
  });
});

describe("ACP resume", () => {
  it("reports a saved session the agent cannot load as unusable saved state", async () => {
    // A minimal ACP agent that answers `initialize` without `loadSession`.
    const dir = mkdtempSync(join(tmpdir(), "djl-acp-"));
    const agent = join(dir, "agent.mjs");
    writeFileSync(
      agent,
      `process.stdin.on("data", (chunk) => {
        for (const line of String(chunk).split("\\n").filter(Boolean)) {
          const message = JSON.parse(line);
          if (message.method === "initialize")
            process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id,
              result: { protocolVersion: 1, agentCapabilities: {} } }) + "\\n");
        }
      });`,
    );
    const factory = createNativeAcpDriver({
      label: "Test ACP",
      source: "test.acp",
      command: () => ({ command: process.execPath, args: [agent] }),
      modeId: () => undefined,
    });
    const failure = await factory(
      {
        threadId: ThreadId.makeUnsafe("acp-resume"),
        provider: "gemini",
        cwd: dir,
        runtimeMode: "approval-required",
        resumeCursor: { nativeSessionId: "ended-session" },
      },
      { emit: () => {}, request: async () => "cancel", fail: () => {} },
    ).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UnusableSavedSessionError);
    expect(isUnusableSavedSessionError(failure)).toBe(true);
  });
});
