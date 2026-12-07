/**
 * Where the user's local model servers answer. Ollama follows its own `OLLAMA_HOST` (as its CLI
 * does: `host`, `host:port` or a URL; default port 11434). LM Studio has no such variable, so
 * `DJL_LM_STUDIO_BASE_URL` moves it.
 */
const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_LM_STUDIO_BASE_URL = "http://127.0.0.1:1234";

function originOf(value: string | undefined, defaultPort: string): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const hasScheme = /^https?:\/\//i.test(raw);
    const url = new URL(hasScheme ? raw : `http://${raw}`);
    if (!hasScheme && !url.port) url.port = defaultPort;
    return url.origin;
  } catch {
    return null;
  }
}

export function ollamaBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return originOf(env.OLLAMA_HOST, "11434") ?? DEFAULT_OLLAMA_BASE_URL;
}

export function lmStudioBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return originOf(env.DJL_LM_STUDIO_BASE_URL, "1234") ?? DEFAULT_LM_STUDIO_BASE_URL;
}
