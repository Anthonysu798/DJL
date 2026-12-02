// FILE: backend.ts
// Purpose: Route a Claude Code / Codex model slug to its backend (Anthropic or a coding plan)
// and build the env that backend needs for ONE session. Nothing here touches the user's global
// CLI config files.

import { CODING_PLAN_SLUG_PREFIX, type CodingPlanDefinition, findCodingPlan } from "@djl/contracts";

/** Local models now run only in Local chat; older Claude Code and Codex chats may still use one. */
export const LOCAL_MODEL_MOVED_MESSAGE =
  "This chat used a local model. Continue in a new Local chat.";

export type ModelBackend =
  | { readonly kind: "default"; readonly model: string | undefined }
  | { readonly kind: "plan"; readonly plan: CodingPlanDefinition; readonly model: string };

/** Splits on the first segments only: model ids may themselves contain `/` or `:`. */
export function parseModelBackend(slug: string | undefined): ModelBackend {
  if (slug?.startsWith(CODING_PLAN_SLUG_PREFIX)) {
    const rest = slug.slice(CODING_PLAN_SLUG_PREFIX.length);
    const separator = rest.indexOf("/");
    const plan = separator > 0 ? findCodingPlan(rest.slice(0, separator)) : undefined;
    const model = separator > 0 ? rest.slice(separator + 1) : "";
    if (!plan || !model) throw new Error(`Unknown coding plan model: ${slug}`);
    return { kind: "plan", plan, model };
  }
  if (slug?.startsWith("ollama/")) throw new Error(LOCAL_MODEL_MOVED_MESSAGE);
  return { kind: "default", model: slug };
}

/** Stable identity of a backend; a running session can only switch models inside one. */
export function modelBackendKey(backend: ModelBackend): string {
  switch (backend.kind) {
    case "default":
      return "default";
    case "plan":
      return `plan:${backend.plan.id}`;
  }
}

export function modelBackendLabel(backend: ModelBackend): string {
  switch (backend.kind) {
    case "default":
      return "the default provider";
    case "plan":
      return backend.plan.name;
  }
}

/** Readable name for a stored backend key (see `modelBackendKey`). */
export function backendKeyLabel(key: string): string {
  if (key.startsWith("plan:")) return findCodingPlan(key.slice(5))?.name ?? "a coding plan";
  return "the default provider";
}

// Inherited auth/routing that would otherwise send a plan session elsewhere.
const ROUTING_ENV_KEYS = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_MODEL",
  "ANTHROPIC_DEFAULT_FABLE_MODEL",
  "ANTHROPIC_DEFAULT_OPUS_MODEL",
  "ANTHROPIC_DEFAULT_SONNET_MODEL",
  "ANTHROPIC_DEFAULT_HAIKU_MODEL",
  "ANTHROPIC_SMALL_FAST_MODEL",
  "CLAUDE_CODE_SUBAGENT_MODEL",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_ANTHROPIC_AWS",
] as const;

export interface ClaudeBackendEnv {
  /** Full process env for the Claude Code subprocess. */
  readonly env: Record<string, string | undefined>;
  /**
   * Same routing values for the SDK's flag settings, which outrank an `env` block in the
   * user's ~/.claude/settings.json without writing to it. Cleared keys are sent as "".
   */
  readonly settingsEnv: Record<string, string>;
}

/**
 * Env for a Claude Code session on a non-default backend. Returns `undefined` for the
 * default backend so normal Anthropic sessions keep the inherited env untouched.
 */
export function buildClaudeBackendEnv(
  baseEnv: Readonly<Record<string, string | undefined>>,
  backend: ModelBackend,
  planKey?: string,
): ClaudeBackendEnv | undefined {
  if (backend.kind === "default") return undefined;
  const routing: Record<string, string> = Object.fromEntries(
    ROUTING_ENV_KEYS.map((key) => [key, ""]),
  );
  if (!planKey) throw new Error(`${backend.plan.name} is not connected. Add its key in Accounts.`);
  routing.ANTHROPIC_BASE_URL = backend.plan.baseUrl;
  routing[backend.plan.authEnv] = planKey;
  Object.assign(routing, backend.plan.extraEnv);
  routing.ANTHROPIC_MODEL = backend.model;
  const env: Record<string, string | undefined> = { ...baseEnv };
  for (const [key, value] of Object.entries(routing)) {
    if (value === "" && key !== "ANTHROPIC_API_KEY") delete env[key];
    else env[key] = value;
  }
  return { env, settingsEnv: routing };
}
