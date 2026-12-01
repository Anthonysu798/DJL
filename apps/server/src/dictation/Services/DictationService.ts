import type {
  DictationEvent,
  DictationInstallInput,
  DictationRemoveModelInput,
  DictationStatus,
  DictationTranscribeInput,
  DictationTranscribeResult,
} from "@djl/contracts";
import { Schema, ServiceMap, type Effect, type Stream } from "effect";

import type { CodexTranscriber, DictationContext } from "../DictationManager";

export class DictationServiceError extends Schema.TaggedErrorClass<DictationServiceError>()(
  "DictationServiceError",
  {
    code: Schema.String,
    detail: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {
  override get message(): string {
    return this.detail;
  }
}

/**
 * Callers pass the dictation context (settings + Codex readiness) on every call so this service
 * stays independent of provider health and settings layers.
 */
export interface DictationServiceShape {
  readonly getStatus: (
    context: DictationContext,
  ) => Effect.Effect<DictationStatus, DictationServiceError>;
  readonly transcribe: (
    input: DictationTranscribeInput,
    context: DictationContext,
    codexTranscribe: CodexTranscriber,
  ) => Effect.Effect<DictationTranscribeResult, DictationServiceError>;
  readonly install: (
    input: DictationInstallInput,
    context: DictationContext,
  ) => Effect.Effect<DictationStatus, DictationServiceError>;
  readonly cancelInstall: (
    input: DictationInstallInput,
    context: DictationContext,
  ) => Effect.Effect<DictationStatus, DictationServiceError>;
  readonly removeModel: (
    input: DictationRemoveModelInput,
    context: DictationContext,
  ) => Effect.Effect<DictationStatus, DictationServiceError>;
  readonly events: Stream.Stream<DictationEvent>;
}

export class DictationService extends ServiceMap.Service<DictationService, DictationServiceShape>()(
  "djl/dictation/DictationService",
) {}
