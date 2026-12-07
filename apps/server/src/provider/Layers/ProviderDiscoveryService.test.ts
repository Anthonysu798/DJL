// FILE: ProviderDiscoveryService.test.ts
// Purpose: Verifies the discovery service merges provider-native skills with the
//          unified DJL catalog, filters user-disabled skills, and reports
//          skill support consistently with adapter metadata acceptance.
// Layer: Server provider tests

import { mkdtempSync, rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import type {
  ProviderComposerCapabilities,
  ProviderKind,
  ProviderListSkillsResult,
} from "@djl/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer } from "effect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deriveServerPaths,
  resolveDefaultChatWorkspaceRoot,
  resolveDefaultStudioWorkspaceRoot,
  ServerConfig,
  type ServerConfigShape,
} from "../../config.ts";
import { ServerSettingsService } from "../../serverSettings.ts";
import type { ProviderAdapterError } from "../Errors.ts";
import { ProviderAdapterRequestError } from "../Errors.ts";
import type { ProviderAdapterShape } from "../Services/ProviderAdapter.ts";
import { ProviderAdapterRegistry } from "../Services/ProviderAdapterRegistry.ts";
import { ProviderDiscoveryService } from "../Services/ProviderDiscoveryService.ts";
import { makeNativeAdapter } from "../../harnesses/native/adapter";
import { ThreadId } from "@djl/contracts";
import { clearRuntimeModels, getModelCapabilities } from "@djl/shared/model";
import { clearSkillsCatalogCacheForTests } from "../skillsCatalog.ts";
import { ProviderDiscoveryServiceLive } from "./ProviderDiscoveryService.ts";

let root: string;
let homeDir: string;
let baseDir: string;
let cwd: string;

async function writeSkill(skillDir: string, name: string): Promise<void> {
  await mkdir(skillDir, { recursive: true });
  await writeFile(
    path.join(skillDir, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${name} description\n---\n\n# ${name}\n`,
  );
}

const makeConfigLayer = () =>
  Layer.effect(
    ServerConfig,
    Effect.gen(function* () {
      const derived = yield* deriveServerPaths(baseDir, undefined);
      return {
        mode: "web",
        port: 0,
        host: undefined,
        cwd,
        homeDir,
        chatWorkspaceRoot: resolveDefaultChatWorkspaceRoot({ homeDir }),
        studioWorkspaceRoot: resolveDefaultStudioWorkspaceRoot({ homeDir }),
        baseDir,
        ...derived,
        staticDir: undefined,
        devUrl: undefined,
        noBrowser: true,
        authToken: undefined,
        autoBootstrapProjectFromCwd: false,
        logProviderEvents: false,
        logWebSocketEvents: false,
      } satisfies ServerConfigShape;
    }),
  );

const makeRegistryLayer = (adapter: Partial<ProviderAdapterShape<ProviderAdapterError>>) =>
  Layer.succeed(ProviderAdapterRegistry, {
    getByProvider: () => Effect.succeed(adapter as ProviderAdapterShape<ProviderAdapterError>),
    listProviders: () => Effect.succeed([]),
  });

const runListSkills = (input: {
  adapter: Partial<ProviderAdapterShape<ProviderAdapterError>>;
  disabled?: string[];
  provider: ProviderKind;
}) => {
  const baseLayer = Layer.mergeAll(
    makeConfigLayer(),
    ServerSettingsService.layerTest({ skills: { disabled: input.disabled ?? [] } }),
    makeRegistryLayer(input.adapter),
  ).pipe(Layer.provideMerge(NodeServices.layer));
  const testLayer = ProviderDiscoveryServiceLive.pipe(Layer.provideMerge(baseLayer));
  const program = Effect.gen(function* () {
    const discovery = yield* ProviderDiscoveryService;
    return yield* discovery.listSkills({ provider: input.provider, cwd });
  }).pipe(Effect.provide(testLayer));
  return Effect.runPromise(
    program as unknown as Effect.Effect<ProviderListSkillsResult, never, never>,
  );
};

beforeEach(async () => {
  clearSkillsCatalogCacheForTests();
  // These tests count the user's own skills; DJL's bundled starter skills are tested elsewhere.
  vi.stubEnv("DJL_STARTER_SKILLS_DIR", "");
  root = mkdtempSync(path.join(os.tmpdir(), "discovery-service-"));
  homeDir = path.join(root, "home");
  baseDir = path.join(homeDir, ".djl");
  cwd = path.join(root, "repo");
  await mkdir(cwd, { recursive: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

describe("ProviderDiscoveryService.listSkills", () => {
  it("serves the unified catalog for providers without native skill discovery", async () => {
    await writeSkill(path.join(baseDir, "skills", "portable"), "portable");

    const result = await runListSkills({ adapter: {}, provider: "gemini" });

    expect(result.skills.map((skill) => skill.name)).toEqual(["portable"]);
  });

  it("prefers provider-native entries and appends catalog-only skills", async () => {
    await writeSkill(path.join(baseDir, "skills", "shared"), "shared");
    await writeSkill(path.join(baseDir, "skills", "portable"), "portable");

    const nativeShared = {
      name: "shared",
      path: path.join(homeDir, ".codex", "skills", "shared", "SKILL.md"),
      enabled: true,
      scope: "user",
    };
    const result = await runListSkills({
      adapter: {
        listSkills: () =>
          Effect.succeed({ skills: [nativeShared], source: "codex-app-server", cached: false }),
      },
      provider: "codex",
    });

    const shared = result.skills.find((skill) => skill.name === "shared");
    expect(shared?.path).toBe(nativeShared.path);
    expect(result.skills.some((skill) => skill.name === "portable")).toBe(true);
  });

  it("filters user-disabled skills from merged results", async () => {
    await writeSkill(path.join(baseDir, "skills", "portable"), "portable");
    await writeSkill(path.join(baseDir, "skills", "muted"), "muted");

    const result = await runListSkills({
      adapter: {},
      disabled: ["Muted"],
      provider: "opencode",
    });

    expect(result.skills.map((skill) => skill.name)).toEqual(["portable"]);
  });

  it("falls back to the catalog when native discovery fails", async () => {
    await writeSkill(path.join(baseDir, "skills", "portable"), "portable");

    const result = await runListSkills({
      adapter: {
        listSkills: () =>
          Effect.fail(
            new ProviderAdapterRequestError({
              provider: "codex",
              method: "skills/list",
              detail: "codex binary missing",
            }),
          ),
      },
      provider: "codex",
    });

    expect(result.skills.map((skill) => skill.name)).toEqual(["portable"]);
  });
});

describe("ProviderDiscoveryService.getComposerCapabilities", () => {
  it.each(["codex", "claudeAgent", "cursor"] as const)(
    "keeps skill metadata off but accepts inlined skill references on fresh %s sends",
    async (provider) => {
      await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const adapter = yield* makeNativeAdapter(provider, async () => ({
              id: "native",
              send: async () => {},
              close: () => {},
              interrupt: async () => {},
              models: async () => ({ models: [] }),
            }));
            const layer = ProviderDiscoveryServiceLive.pipe(
              Layer.provideMerge(
                Layer.mergeAll(
                  makeConfigLayer(),
                  ServerSettingsService.layerTest(),
                  makeRegistryLayer(adapter),
                ).pipe(Layer.provideMerge(NodeServices.layer)),
              ),
            );
            const capabilities = yield* Effect.gen(function* () {
              const discovery = yield* ProviderDiscoveryService;
              return yield* discovery.getComposerCapabilities({ provider });
            }).pipe(Effect.provide(layer));
            expect(capabilities.supportsSkillMentions).toBe(false);
            expect(capabilities.supportsSkillDiscovery).toBe(false);
            expect(capabilities.supportsRuntimeModelList).toBe(true);
            const threadId = ThreadId.makeUnsafe("skill-contract");
            yield* adapter.startSession({ threadId, cwd, runtimeMode: "approval-required" });
            const sent = yield* adapter
              .sendTurn({
                threadId,
                input: "hello",
                skills: [{ name: "review", path: "/tmp/SKILL.md" }],
              })
              .pipe(Effect.result);
            // The reactor inlines picked skills into the prompt, so the bridge just ignores
            // the references instead of failing the turn.
            expect(sent._tag).toBe("Success");
          }),
        ),
      );
    },
  );

  it("reports skill discovery as supported even when the adapter declines it", async () => {
    const baseLayer = Layer.mergeAll(
      makeConfigLayer(),
      ServerSettingsService.layerTest(),
      makeRegistryLayer({}),
    ).pipe(Layer.provideMerge(NodeServices.layer));
    const testLayer = ProviderDiscoveryServiceLive.pipe(Layer.provideMerge(baseLayer));

    const program = Effect.gen(function* () {
      const discovery = yield* ProviderDiscoveryService;
      return yield* discovery.getComposerCapabilities({ provider: "grok" });
    }).pipe(Effect.provide(testLayer));
    const capabilities = await Effect.runPromise(
      program as unknown as Effect.Effect<ProviderComposerCapabilities, never, never>,
    );

    expect(capabilities.supportsSkillDiscovery).toBe(true);
    expect(capabilities.supportsSkillMentions).toBe(true);
  });
});

it("does not invoke provider-native skill discovery in Computer QA", async () => {
  vi.stubEnv("DJL_COMPUTER_QA_PROFILE", "1");
  const native = vi.fn(() => Effect.succeed({ skills: [], source: "fixture", cached: false }));
  const result = await runListSkills({ adapter: { listSkills: native }, provider: "opencode" });
  expect(native).not.toHaveBeenCalled();
  expect(result).toEqual({ skills: [], source: "qa.builtin-only", cached: false });
});

describe("ProviderDiscoveryService.listModels", () => {
  const discoveryLayer = (adapter: Partial<ProviderAdapterShape<ProviderAdapterError>>) =>
    ProviderDiscoveryServiceLive.pipe(
      Layer.provideMerge(
        Layer.mergeAll(
          makeConfigLayer(),
          ServerSettingsService.layerTest(),
          makeRegistryLayer(adapter),
        ).pipe(Layer.provideMerge(NodeServices.layer)),
      ),
    );
  const efforts = (model: string) =>
    getModelCapabilities("claudeAgent", model).reasoningEffortLevels.map((level) => level.value);

  afterEach(() => clearRuntimeModels());

  it("keeps the models Claude Code reports, across a server restart", async () => {
    const reported = {
      models: [
        {
          slug: "claude-opus-6",
          name: "Opus 6",
          supportedReasoningEfforts: [{ value: "low" }, { value: "high" }, { value: "max" }],
        },
      ],
      source: "claude.agent-sdk",
    };
    await Effect.runPromise(
      Effect.gen(function* () {
        const discovery = yield* ProviderDiscoveryService;
        yield* discovery.listModels({ provider: "claudeAgent", cwd });
      }).pipe(
        Effect.provide(discoveryLayer({ listModels: () => Effect.succeed(reported) })),
      ) as Effect.Effect<void, never, never>,
    );
    expect(efforts("claude-opus-6")).toEqual(["low", "high", "max"]);

    // A restarted server knows the model before Claude Code reports again.
    clearRuntimeModels();
    await Effect.runPromise(
      Effect.gen(function* () {
        yield* ProviderDiscoveryService;
      }).pipe(Effect.provide(discoveryLayer({}))) as Effect.Effect<void, never, never>,
    );
    expect(efforts("claude-opus-6")).toEqual(["low", "high", "max"]);
  });

  it("replaces an account's saved report, so a model Claude Code dropped stays dropped", async () => {
    const list = (slug: string) =>
      Effect.gen(function* () {
        const discovery = yield* ProviderDiscoveryService;
        yield* discovery.listModels({ provider: "claudeAgent", cwd });
      }).pipe(
        Effect.provide(
          discoveryLayer({
            listModels: () =>
              Effect.succeed({
                models: [{ slug, name: slug, supportedReasoningEfforts: [{ value: "high" }] }],
              }),
          }),
        ),
      ) as Effect.Effect<void, never, never>;
    await Effect.runPromise(list("claude-opus-6"));
    await Effect.runPromise(list("claude-opus-6-1"));

    clearRuntimeModels();
    await Effect.runPromise(
      Effect.gen(function* () {
        yield* ProviderDiscoveryService;
      }).pipe(Effect.provide(discoveryLayer({}))) as Effect.Effect<void, never, never>,
    );
    expect(efforts("claude-opus-6")).toEqual([]);
    expect(efforts("claude-opus-6-1")).toEqual(["high"]);
  });
});
