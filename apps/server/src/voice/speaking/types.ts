// FILE: types.ts
// Purpose: The one shape every speaking provider follows, and the error that says what went wrong
// in words the settings page can explain. Keys are passed in, never logged or echoed.

import type { MinimaxRegion, VoiceInfo, VoiceProviderErrorCode } from "@djl/contracts";

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export class VoiceProviderError extends Error {
  constructor(
    readonly code: VoiceProviderErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = "VoiceProviderError";
  }
}

export interface SpeakingContext {
  readonly key: string;
  readonly fetch: FetchLike;
  readonly region?: MinimaxRegion;
}

/** A voice as the provider lists it. `sampleUrl` is a free sample the provider hosts. */
export type ListedVoice = VoiceInfo & { readonly sampleUrl?: string };

export interface SpeakRequest {
  readonly voiceId: string;
  readonly text: string;
  /** Empty means the provider's fast model. */
  readonly model: string;
  readonly speed: number;
}

export interface SpokenAudio {
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}

export interface SpeakingAdapter {
  readonly checkKey: (context: SpeakingContext) => Promise<void>;
  readonly listVoices: (context: SpeakingContext) => Promise<ListedVoice[]>;
  readonly synthesize: (context: SpeakingContext, request: SpeakRequest) => Promise<SpokenAudio>;
}

export const REQUEST_TIMEOUT_MS = 20_000;

/** Runs one request; anything that never reached the provider is a network problem. */
export async function send(
  fetch: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  try {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return await fetch(url, { ...init, signal });
  } catch {
    throw new VoiceProviderError("network", "The provider could not be reached.");
  }
}

export function errorForStatus(status: number): VoiceProviderError | null {
  if (status === 401 || status === 403) return new VoiceProviderError("invalid_key");
  if (status === 402) return new VoiceProviderError("no_quota");
  if (status === 429) return new VoiceProviderError("rate_limited");
  if (status >= 500) return new VoiceProviderError("network");
  if (status >= 400) return new VoiceProviderError("unknown", `The provider answered ${status}.`);
  return null;
}
