import {
  DEFAULT_MODEL_BY_PROVIDER,
  type ModelSelection,
  type ServerSettings,
  type ServerSettingsPatch,
} from "@djl/contracts";
import { deepMerge, type DeepPartial } from "./Struct";

function shouldReplaceTextGenerationModelSelection(
  patch: ServerSettingsPatch["textGenerationModelSelection"] | undefined,
): boolean {
  return Boolean(patch && (patch.provider !== undefined || patch.model !== undefined));
}

/** A new brain replaces the old one whole (no options left over from another provider). */
/** The voice brains replace whole (two providers' options must never mix); null removes one. */
function replaceVoiceBrain(next: ServerSettings, patch: ServerSettingsPatch): ServerSettings {
  let result = next;
  for (const field of ["brain", "apiBrain"] as const) {
    const value = patch.voiceAgent?.[field];
    if (value === undefined) continue;
    const { [field]: _old, ...voiceAgent } = result.voiceAgent;
    result = {
      ...result,
      voiceAgent: value === null ? voiceAgent : { ...voiceAgent, [field]: value },
    };
  }
  return result;
}

export function applyServerSettingsPatch(
  current: ServerSettings,
  patch: ServerSettingsPatch,
): ServerSettings {
  const selectionPatch = patch.textGenerationModelSelection;
  const next = replaceVoiceBrain(deepMerge(current, patch as DeepPartial<ServerSettings>), patch);
  if (!selectionPatch) {
    return next;
  }

  const provider = selectionPatch.provider ?? current.textGenerationModelSelection.provider;
  const model =
    selectionPatch.model ??
    (selectionPatch.provider &&
    selectionPatch.provider !== "pi" &&
    selectionPatch.provider !== "localChat" &&
    selectionPatch.provider !== current.textGenerationModelSelection.provider
      ? DEFAULT_MODEL_BY_PROVIDER[selectionPatch.provider]
      : current.textGenerationModelSelection.model);
  const options = shouldReplaceTextGenerationModelSelection(selectionPatch)
    ? selectionPatch.options
    : (selectionPatch.options ?? current.textGenerationModelSelection.options);

  return {
    ...next,
    textGenerationModelSelection: {
      provider,
      model,
      ...(options !== undefined ? { options } : {}),
    } as ModelSelection,
  };
}
