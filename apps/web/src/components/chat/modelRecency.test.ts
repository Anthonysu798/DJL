import { clearRuntimeModels, rememberRuntimeModels } from "@djl/shared/model";
import { describe, expect, it, onTestFinished } from "vitest";

import { orderModelsNewestFirst, shortClaudeModelName } from "./modelRecency";

const slugs = (values: string[]) => values.map((slug) => ({ slug }));

describe("orderModelsNewestFirst", () => {
  it("lists the newest model of each Claude family first, then each family's older ones", () => {
    // The order Claude Code itself reported on 2026-12-05, plus catalog-only Opus 4.5.
    const ordered = orderModelsNewestFirst(
      "claudeAgent",
      slugs([
        "claude-opus-5",
        "claude-sonnet-5",
        "claude-haiku-4-5-20251001",
        "claude-fable-5-1",
        "claude-haiku-5-5",
        "claude-sonnet-5-5",
        "claude-fable-5-2",
        "claude-opus-5-5",
        "claude-opus-4-8",
        "claude-opus-4-7",
        "claude-opus-4-6",
        "claude-sonnet-4-6",
        "claude-fable-5",
        "claude-opus-4-5",
      ]),
    ).map((option) => option.slug);
    expect(ordered).toEqual([
      "claude-fable-5-2",
      "claude-opus-5-5",
      "claude-sonnet-5-5",
      "claude-haiku-5-5",
      "claude-fable-5-1",
      "claude-opus-5",
      "claude-sonnet-5",
      "claude-haiku-4-5-20251001",
      "claude-fable-5",
      "claude-opus-4-8",
      "claude-sonnet-4-6",
      "claude-opus-4-7",
      "claude-opus-4-6",
      "claude-opus-4-5",
    ]);
  });

  it("puts a Mythos release ahead of Fable in the same wave", () => {
    expect(
      orderModelsNewestFirst(
        "claudeAgent",
        slugs(["claude-fable-5-2", "claude-opus-5-5", "claude-mythos-5-2"]),
      ).map((option) => option.slug),
    ).toEqual(["claude-mythos-5-2", "claude-fable-5-2", "claude-opus-5-5"]);
  });

  it("places a new version and a family Claude Code reports without knowing them in advance", () => {
    rememberRuntimeModels("claudeAgent", [
      { slug: "claude-sonata-6", name: "Sonata 6" },
      { slug: "claude-sonata-6-1", name: "Sonata 6.1" },
    ]);
    onTestFinished(() => clearRuntimeModels());
    expect(
      orderModelsNewestFirst(
        "claudeAgent",
        slugs([
          "claude-sonnet-5-5",
          "claude-opus-5-5",
          "claude-sonata-6",
          "claude-opus-6",
          "claude-sonata-6-1",
          "claude-opus-10",
        ]),
      ).map((option) => option.slug),
    ).toEqual([
      "claude-opus-10",
      "claude-sonnet-5-5",
      "claude-sonata-6-1",
      "claude-opus-6",
      "claude-sonata-6",
      "claude-opus-5-5",
    ]);
  });

  it("keeps the user's own claude-named models after the releases", () => {
    expect(
      orderModelsNewestFirst(
        "claudeAgent",
        slugs(["claude-custom-1", "claude-opus-4-8", "claude-opus-5-5"]),
      ).map((option) => option.slug),
    ).toEqual(["claude-opus-5-5", "claude-opus-4-8", "claude-custom-1"]);
  });

  it("keeps coding-plan and local models after the Claude releases, in their own order", () => {
    expect(
      orderModelsNewestFirst(
        "claudeAgent",
        slugs(["plan/glm/glm-5", "claude-opus-4-8", "ollama/qwen3", "claude-opus-5-5"]),
      ).map((option) => option.slug),
    ).toEqual(["claude-opus-5-5", "claude-opus-4-8", "plan/glm/glm-5", "ollama/qwen3"]);
  });

  it("leaves other providers as listed", () => {
    const codex = slugs(["gpt-5.4", "gpt-5.5"]);
    expect(orderModelsNewestFirst("codex", codex)).toEqual(codex);
  });
});

describe("shortClaudeModelName", () => {
  it("drops the Claude prefix only on the Claude tab", () => {
    expect(shortClaudeModelName("claudeAgent", "Claude Opus 4.5")).toBe("Opus 4.5");
    expect(shortClaudeModelName("claudeAgent", "Opus 5.5")).toBe("Opus 5.5");
    expect(shortClaudeModelName("cursor", "Claude Opus 5.5")).toBe("Claude Opus 5.5");
  });
});
