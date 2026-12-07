// FILE: providerFailurePresentation.ts
// Purpose: Classifies noisy provider diagnostics into stable actionable UI categories.
// Layer: Pure web presentation logic

export type ProviderFailureKind =
  | "workspaceMissing"
  | "worktree"
  | "git"
  | "authentication"
  | "commandMissing"
  | "permission"
  | "connection"
  | "rateLimit"
  | "modelUnavailable"
  | "generic";

// File paths and links are not the failure's words: a folder named `lan-connection-x` must not
// read as a network error. Matches URLs, POSIX absolute paths and Windows drive paths.
const PATH_OR_URL_PATTERN =
  /\b[a-z][a-z0-9+.-]*:\/\/\S+|(?:\b[a-z]:)?(?:[\\/][^\s"'`()[\]{}<>]+)+/g;

// A model name is quoted ('gpt-6-astra', `gpt-4.1`, (claude-opus-5)) or carries a digit (gpt-5.5),
// so "model provider" and "model context protocol server" are not read as names.
const MODEL_NAME = String.raw`(?:['"\`(][^'"\`)\s]+['"\`)]|[\w.:/-]*\d[\w.:/-]*)`;
const MODEL_REFUSED = String.raw`(?:is\s+)?(?:not supported|not available|does not exist)\b`;
const MODEL_UNAVAILABLE_PATTERN = new RegExp(
  [
    String.raw`\bmodel_not_found\b`,
    String.raw`\bunsupported model\b`,
    // Claude Code: "There's an issue with the selected model (x). It may not exist ..."
    String.raw`\bselected model\b.{0,80}\bmay not exist\b`,
    String.raw`\bmodel\s+${MODEL_NAME}\s+${MODEL_REFUSED}`,
    String.raw`${MODEL_NAME}\s+model\s+${MODEL_REFUSED}`,
  ].join("|"),
);

export function classifyProviderFailure(detail: string | null | undefined): ProviderFailureKind {
  const lowered = detail?.toLowerCase() ?? "";
  if (lowered.includes("working folder is unavailable")) return "workspaceMissing";
  // Git failures reach the chat as "Git command failed in GitCore.<operation>: ..." or git's own
  // "fatal:" text. They are about the project, never the network or the AI provider.
  if (/\bgit command failed in gitcore\.createworktree\b|\bgit worktree add\b/.test(lowered)) {
    return "worktree";
  }
  if (/\bgit command failed\b|(?:^|\s)fatal: |\bnot a git repository\b/.test(lowered)) {
    return "git";
  }
  const normalized = lowered.replace(PATH_OR_URL_PATTERN, " ");
  if (
    /\b(unauthori[sz]ed|authentication|credentials?|api[ _-]?key|sign[ -]?in|login)\b/.test(
      normalized,
    )
  ) {
    return "authentication";
  }
  // The provider refused the chosen model for this account, e.g. Codex with a ChatGPT login and an
  // API-only model. Retrying never helps; picking another model does. Model names keep their dots
  // and slashes, so this reads the text before paths are stripped.
  if (MODEL_UNAVAILABLE_PATTERN.test(lowered)) return "modelUnavailable";
  if (
    /\b(command not found|enoent|executable not found|binary not found|not installed|spawn .* failed)\b/.test(
      normalized,
    )
  ) {
    return "commandMissing";
  }
  if (/\b(eacces|permission denied|operation not permitted|access denied)\b/.test(normalized)) {
    return "permission";
  }
  if (
    /\b(rate limit|too many requests|quota|429|usage limit|hit your (?:usage )?limit|limit reached)\b/.test(
      normalized,
    )
  ) {
    return "rateLimit";
  }
  if (
    // Hyphens count as part of a word here, so names like `lan-tailscale-connection` don't match.
    /(?<![\w-])(econnrefused|econnreset|socket|connection|network|timed? out|unreachable|disconnected)(?![\w-])/.test(
      normalized,
    )
  ) {
    return "connection";
  }
  // DJL's own link to its background service dropping mid-request (Effect interruption text).
  if (/\b(fibers interrupted|transport disposed|reconnect superseded)\b/.test(normalized)) {
    return "connection";
  }
  return "generic";
}
