import type { DictationEvent } from "@djl/contracts";
import { Effect, Layer, PubSub, Stream } from "effect";

import { ServerConfig } from "../../config";
import { DictationError } from "../audio";
import { DictationManager } from "../DictationManager";
import {
  DictationService,
  DictationServiceError,
  type DictationServiceShape,
} from "../Services/DictationService";

function serviceError(cause: unknown): DictationServiceError {
  return new DictationServiceError({
    code: cause instanceof DictationError ? cause.code : "failed",
    detail: cause instanceof Error ? cause.message : String(cause),
    cause,
  });
}

function systemLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || "en-US";
  } catch {
    return "en-US";
  }
}

const make = Effect.gen(function* () {
  const config = yield* ServerConfig;
  const events = yield* PubSub.unbounded<DictationEvent>();
  const manager = new DictationManager({
    stateDir: config.stateDir,
    platform: process.platform,
    arch: process.arch,
    // Set by the desktop app to its bundled Apple speech helper (macOS only).
    helperPath: process.env.DJL_DICTATION_HELPER_PATH?.trim() || null,
    systemLocale: systemLocale(),
    onStatus: async (status) => {
      const event: DictationEvent = { type: "status.updated", status };
      await Effect.runPromise(PubSub.publish(events, event));
    },
  });
  const run = <A>(promise: () => Promise<A>) =>
    Effect.tryPromise({ try: promise, catch: serviceError });
  return {
    getStatus: (context) => run(() => manager.getStatus(context)),
    transcribe: (input, context, codexTranscribe) =>
      run(() => manager.transcribe(input, context, codexTranscribe)),
    install: (input, context) => run(() => manager.install(input, context)),
    cancelInstall: (input, context) => run(() => manager.cancelInstall(input, context)),
    removeModel: (input, context) => run(() => manager.removeModel(input, context)),
    events: Stream.fromPubSub(events),
  } satisfies DictationServiceShape;
});

export const DictationServiceLive = Layer.effect(DictationService, make);
