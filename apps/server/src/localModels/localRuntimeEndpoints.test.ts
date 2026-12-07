import { describe, expect, it } from "vitest";

import { lmStudioBaseUrl, ollamaBaseUrl } from "./localRuntimeEndpoints";

describe("local runtime endpoints", () => {
  it("defaults to the standard local ports", () => {
    expect(ollamaBaseUrl({})).toBe("http://127.0.0.1:11434");
    expect(lmStudioBaseUrl({})).toBe("http://127.0.0.1:1234");
  });

  it("follows OLLAMA_HOST the way the Ollama CLI reads it", () => {
    expect(ollamaBaseUrl({ OLLAMA_HOST: "127.0.0.1:59999" })).toBe("http://127.0.0.1:59999");
    expect(ollamaBaseUrl({ OLLAMA_HOST: "localhost" })).toBe("http://localhost:11434");
    expect(ollamaBaseUrl({ OLLAMA_HOST: "http://10.0.0.5:8080/" })).toBe("http://10.0.0.5:8080");
    expect(ollamaBaseUrl({ OLLAMA_HOST: "  " })).toBe("http://127.0.0.1:11434");
    expect(ollamaBaseUrl({ OLLAMA_HOST: "http://[bad" })).toBe("http://127.0.0.1:11434");
  });

  it("moves LM Studio with DJL_LM_STUDIO_BASE_URL", () => {
    expect(lmStudioBaseUrl({ DJL_LM_STUDIO_BASE_URL: "127.0.0.1:59998" })).toBe(
      "http://127.0.0.1:59998",
    );
  });
});
