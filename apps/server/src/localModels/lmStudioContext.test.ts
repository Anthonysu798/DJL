import { describe, expect, it } from "vitest";

import { resolveLmStudioContext } from "./lmStudioContext";

describe("resolveLmStudioContext", () => {
  it("uses a larger verified loaded context without shrinking it", () => {
    expect(
      resolveLmStudioContext({
        supportsToolCalls: true,
        maxContextWindowTokens: 131_072,
        loadedContextWindowTokens: 32_768,
      }),
    ).toEqual({
      effectiveContextWindowTokens: 32_768,
      toolsUsable: true,
    });
  });

  it("does not evict an undersized external instance", () => {
    expect(
      resolveLmStudioContext({
        supportsToolCalls: true,
        maxContextWindowTokens: 131_072,
        loadedContextWindowTokens: 8_192,
      }),
    ).toEqual({
      effectiveContextWindowTokens: 8_192,
      toolsUsable: false,
    });
  });

  it("keeps a model whose maximum is too small available as chat-only", () => {
    expect(
      resolveLmStudioContext({
        supportsToolCalls: true,
        maxContextWindowTokens: 8_192,
        loadedContextWindowTokens: null,
      }),
    ).toEqual({
      effectiveContextWindowTokens: null,
      toolsUsable: false,
    });
  });

  it("does not force-load a model already classified as chat-only", () => {
    expect(
      resolveLmStudioContext({
        supportsToolCalls: false,
        maxContextWindowTokens: 40_960,
        loadedContextWindowTokens: null,
      }),
    ).toEqual({
      effectiveContextWindowTokens: null,
      toolsUsable: false,
    });
  });
});
