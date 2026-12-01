import { type ModelSelection, type ProviderKind, type ServerProviderStatus } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import {
  buildThreadHandoffImportedMessages,
  canSwitchThreadProvider,
  resolveAvailableHandoffTargetProviders,
  resolveProviderSwitchTargets,
  resolveThreadHandoffBadgeLabel,
  resolveThreadHandoffModelSelection,
  resolveThreadProviderStack,
} from "./threadHandoff";

describe("threadHandoff", () => {
  it("preserves skill and mention references for the destination provider", () => {
    const skills = [{ name: "review", path: "/project/skills/review/SKILL.md" }];
    const mentions = [{ name: "README.md", path: "/project/README.md" }];
    const [imported] = buildThreadHandoffImportedMessages({
      messages: [
        {
          id: "source-message" as never,
          role: "user",
          text: "/review @README.md",
          skills,
          mentions,
          createdAt: "2026-09-08T00:00:00.000Z",
          streaming: false,
        },
      ],
    });
    expect(imported).toMatchObject({ skills, mentions });
  });
  it("does not import protocol-only assistant messages into a handoff", () => {
    const imported = buildThreadHandoffImportedMessages({
      messages: [
        {
          id: "message-1" as never,
          role: "assistant",
          text: '<tool_calls><invoke name="websearch"><parameter name="query">DJL</parameter></invoke></tool_calls>',
          createdAt: "2026-08-01T00:00:00.000Z",
          streaming: false,
        },
      ],
    });

    expect(imported).toEqual([]);
  });

  it("lists all supported handoff targets except the active provider", () => {
    expect(resolveAvailableHandoffTargetProviders("codex")).toEqual([
      "claudeAgent",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("claudeAgent")).toEqual([
      "codex",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("cursor")).toEqual([
      "codex",
      "claudeAgent",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("gemini")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("grok")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "gemini",
      "kimi",
      "droid",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("droid")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "kilo",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("kilo")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "opencode",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("opencode")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "pi",
    ]);
    expect(resolveAvailableHandoffTargetProviders("pi")).toEqual([
      "codex",
      "claudeAgent",
      "cursor",
      "gemini",
      "grok",
      "kimi",
      "droid",
      "kilo",
      "opencode",
    ]);
  });

  it("offers the composer's signed-in providers, in order, except the current one", () => {
    const status = (provider: ProviderKind, available = true) =>
      ({ provider, available, authStatus: "authenticated" }) as unknown as ServerProviderStatus;
    expect(
      resolveProviderSwitchTargets({
        currentProvider: "codex",
        providerOrder: ["cursor", "claudeAgent", "codex", "opencode"],
        statuses: [
          status("codex"),
          status("claudeAgent"),
          status("cursor"),
          status("opencode", false),
          // Not a composer provider: never offered even when installed.
          status("droid"),
        ],
      }),
    ).toEqual(["cursor", "claudeAgent"]);
    expect(
      resolveProviderSwitchTargets({
        currentProvider: "codex",
        providerOrder: [],
        hiddenProviders: ["cursor"],
        statuses: [status("claudeAgent"), status("cursor")],
      }),
    ).toEqual(["claudeAgent"]);
  });

  it("allows a switch only for an idle chat with a conversation", () => {
    const thread = {
      modelSelection: { provider: "codex", model: "gpt-5.5" },
      session: null,
      messages: [
        {
          id: "message-1" as never,
          role: "user" as const,
          text: "hi",
          createdAt: "2026-12-01T00:00:00.000Z",
          streaming: false,
        },
      ],
    } satisfies Parameters<typeof canSwitchThreadProvider>[0]["thread"];
    expect(canSwitchThreadProvider({ thread })).toBe(true);
    expect(canSwitchThreadProvider({ thread, isBusy: true })).toBe(false);
    expect(canSwitchThreadProvider({ thread, hasPendingApprovals: true })).toBe(false);
    expect(canSwitchThreadProvider({ thread: { ...thread, messages: [] } })).toBe(false);
    expect(
      canSwitchThreadProvider({
        thread: { ...thread, modelSelection: { provider: "group", model: "group" } },
      }),
    ).toBe(false);
    expect(
      canSwitchThreadProvider({ thread: { ...thread, parentThreadId: "parent" as never } }),
    ).toBe(false);
  });

  it("stacks the previous provider only after an in-place switch", () => {
    const handoff = {
      sourceThreadId: "thread" as never,
      sourceProvider: "codex" as const,
      importedAt: "2026-12-01T00:00:00.000Z",
      bootstrapStatus: "completed" as const,
      mode: "in-place" as const,
    };
    const modelSelection = { provider: "claudeAgent" as const, model: "claude-opus-4-6" };
    expect(resolveThreadProviderStack({ modelSelection, handoff })).toEqual({
      current: "claudeAgent",
      previous: "codex",
    });
    expect(
      resolveThreadProviderStack({ modelSelection, handoff: { ...handoff, mode: "new-thread" } }),
    ).toEqual({ current: "claudeAgent", previous: null });
    expect(resolveThreadProviderStack({ modelSelection, handoff: null })).toEqual({
      current: "claudeAgent",
      previous: null,
    });
    expect(resolveThreadHandoffBadgeLabel({ handoff })).toBe("Switched from Codex");
    expect(resolveThreadHandoffBadgeLabel({ handoff: { ...handoff, mode: "new-thread" } })).toBe(
      "Handoff from Codex",
    );
  });

  it("prefers sticky model selection for the chosen handoff target", () => {
    const stickySelection = {
      provider: "gemini",
      model: "gemini-2.5-pro",
    } satisfies ModelSelection;

    expect(
      resolveThreadHandoffModelSelection({
        sourceThread: {
          modelSelection: {
            provider: "claudeAgent",
            model: "claude-sonnet-4-6",
          },
        },
        targetProvider: "gemini",
        projectDefaultModelSelection: {
          provider: "gemini",
          model: "gemini-3.1-pro-preview",
        },
        stickyModelSelectionByProvider: {
          gemini: stickySelection,
        },
      }),
    ).toEqual(stickySelection);
  });

  it("falls back to the resolved provider default model when no sticky or project default exists", () => {
    expect(
      resolveThreadHandoffModelSelection({
        sourceThread: {
          modelSelection: {
            provider: "gemini",
            model: "gemini-2.5-pro",
          },
        },
        targetProvider: "codex",
        projectDefaultModelSelection: null,
        stickyModelSelectionByProvider: {},
      }),
    ).toEqual({
      provider: "codex",
      model: "gpt-5.5",
    });
  });
});
