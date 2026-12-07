// FILE: modelRecency.ts
// Purpose: Orders a provider's models newest first for the composer model panel.
// Layer: Chat composer logic

import type { ProviderKind } from "@djl/contracts";
import { getRuntimeModel } from "@djl/shared/model";

import type { ProviderModelOption } from "../../providerModelOptions";

// Claude families from the strongest tier down, so a release wave reads Fable, Opus, Sonnet, Haiku.
// A family Claude Code reports that is not listed here follows them.
const CLAUDE_FAMILY_TIER = ["mythos", "fable", "opus", "sonnet", "haiku"];
const CLAUDE_SLUG = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/u;

function parseClaudeModel(slug: string) {
  const match = CLAUDE_SLUG.exec(
    slug
      .trim()
      .toLowerCase()
      .replace(/\[[^\]]*\]$/u, ""),
  );
  if (!match) return null;
  // A family DJL doesn't know counts as a release only when Claude Code reported the model;
  // otherwise it is the user's own model (`claude-custom-1`) and stays after the releases.
  if (!CLAUDE_FAMILY_TIER.includes(match[1]!) && !getRuntimeModel("claudeAgent", slug)) {
    return null;
  }
  return {
    family: match[1]!,
    version: Number(match[2]) * 100 + Number(match[3] ?? 0),
  };
}

/**
 * Claude models newest first: the newest model of every family (Fable 5.2, Opus 5.5, Sonnet 5.5,
 * Haiku 5.5), then each family's next-newest, and so on. Models that are not plain Claude releases
 * (coding plans, local models) keep their order after them. Other providers are left as listed.
 */
export function orderModelsNewestFirst<T extends Pick<ProviderModelOption, "slug">>(
  provider: ProviderKind,
  options: ReadonlyArray<T>,
): T[] {
  if (provider !== "claudeAgent") return [...options];
  const families = [...CLAUDE_FAMILY_TIER];
  const parsed = options.map((option, index) => {
    const model = parseClaudeModel(option.slug);
    if (model && !families.includes(model.family)) families.push(model.family);
    return { option, index, model: model && { ...model, tier: families.indexOf(model.family) } };
  });
  // Rank 0 is a family's newest version, rank 1 the one before it.
  const rank = new Map<T, number>();
  for (const tier of families.keys()) {
    parsed
      .filter((entry) => entry.model?.tier === tier)
      .toSorted((left, right) => right.model!.version - left.model!.version)
      .forEach((entry, position) => rank.set(entry.option, position));
  }
  return parsed
    .toSorted((left, right) => {
      if (!left.model || !right.model) {
        if (left.model) return -1;
        if (right.model) return 1;
        return left.index - right.index;
      }
      return (
        rank.get(left.option)! - rank.get(right.option)! ||
        left.model.tier - right.model.tier ||
        left.index - right.index
      );
    })
    .map((entry) => entry.option);
}

/** The Claude tab already says Claude; its rows read "Opus 4.5", like the CLI's own names. */
export function shortClaudeModelName(provider: ProviderKind, name: string): string {
  return provider === "claudeAgent" ? name.replace(/^Claude\s+(?=\S)/u, "") : name;
}
