import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  prepareInstalledOpenCodeEnvironment,
  writeOpenCodeSessionPolicy,
} from "./openCodeInstalledEnvironment";

describe("installed OpenCode process environment", () => {
  it("adds DJL compatibility without local models, moved credentials, or mutated config", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-installed-env-"));
    try {
      const configDir = join(root, "config", "opencode");
      await mkdir(configDir, { recursive: true });
      await writeFile(
        join(configDir, "opencode.json"),
        JSON.stringify({
          provider: {
            ollama: { models: { qwen: { name: "Qwen" } } },
            openai: { options: { apiKey: "legacy-do-not-transfer" } },
          },
        }),
      );
      const baseEnv = {
        HOME: "/user",
        XDG_DATA_HOME: "/user/data",
        OPENAI_API_KEY: "shared",
        OPENCODE_CONFIG_CONTENT: JSON.stringify({
          plugin: ["user-plugin"],
          provider: { openai: { options: { baseURL: "https://example.test" } } },
        }),
      };
      const env = await prepareInstalledOpenCodeEnvironment(root, baseEnv);
      expect(env.HOME).toBe("/user");
      expect(env.XDG_DATA_HOME).toBe("/user/data");
      expect(env.OPENAI_API_KEY).toBe("shared");
      const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT!);
      expect(config.plugin[0]).toBe("user-plugin");
      expect(config.plugin[1]).toMatch(/^file:/);
      // DJL's old generated local providers and its local agent are no longer handed to OpenCode.
      expect(config.provider.ollama).toBeUndefined();
      expect(config.agent?.["djl-local"]).toBeUndefined();
      expect(config.provider.openai.options).toEqual({ baseURL: "https://example.test" });
      expect(baseEnv.OPENCODE_CONFIG_CONTENT).not.toContain("file:");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("atomically preserves policies for concurrent sessions and clears only the stopped session", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-installed-policy-"));
    try {
      await Promise.all([
        writeOpenCodeSessionPolicy(root, "ses_one", { instructionScope: "work-isolated" }),
        writeOpenCodeSessionPolicy(root, "ses_two", { instructionScope: "native" }),
      ]);
      await writeOpenCodeSessionPolicy(root, "ses_one", null);
      expect(
        JSON.parse(await readFile(join(root, "compatibility", "policies.json"), "utf8")),
      ).toEqual({ ses_two: { instructionScope: "native" } });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("loads custom relay definitions into the installed runtime without legacy credentials", async () => {
    const root = await mkdtemp(join(tmpdir(), "djl-relay-env-"));
    try {
      await writeFile(
        join(root, "custom-providers.json"),
        JSON.stringify([
          {
            providerId: "my-relay",
            name: "My relay",
            baseUrl: "https://relay.test/v1",
            protocol: "openai-chat",
            models: [{ id: "org/model", name: "Relay model" }],
          },
        ]),
      );
      const env = await prepareInstalledOpenCodeEnvironment(root, {});
      expect(JSON.parse(env.OPENCODE_CONFIG_CONTENT!).provider["my-relay"]).toMatchObject({
        npm: "@ai-sdk/openai-compatible",
        options: { baseURL: "https://relay.test/v1" },
        models: { "org/model": { name: "Relay model" } },
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
