export const LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS = 16_384;

export interface LmStudioContextResolutionInput {
  readonly supportsToolCalls: boolean | null;
  readonly maxContextWindowTokens: number | null;
  readonly loadedContextWindowTokens: number | null;
}

export interface LmStudioContextResolution {
  readonly effectiveContextWindowTokens: number | null;
  readonly toolsUsable: boolean;
}

export function resolveLmStudioContext(
  input: LmStudioContextResolutionInput,
): LmStudioContextResolution {
  if (input.supportsToolCalls !== true) {
    return {
      effectiveContextWindowTokens: input.loadedContextWindowTokens,
      toolsUsable: false,
    };
  }
  if (
    input.maxContextWindowTokens === null ||
    input.maxContextWindowTokens < LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS
  ) {
    return {
      effectiveContextWindowTokens: input.loadedContextWindowTokens,
      toolsUsable: false,
    };
  }
  if (
    input.loadedContextWindowTokens !== null &&
    input.loadedContextWindowTokens >= LM_STUDIO_TOOL_CONTEXT_FLOOR_TOKENS
  ) {
    return {
      effectiveContextWindowTokens: input.loadedContextWindowTokens,
      toolsUsable: true,
    };
  }
  // DJL never reloads a model in the user's LM Studio, so an undersized instance stays chat-only.
  return {
    effectiveContextWindowTokens: input.loadedContextWindowTokens,
    toolsUsable: false,
  };
}
