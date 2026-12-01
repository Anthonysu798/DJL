// FILE: dictationStatus.ts
// Purpose: Live composer dictation status (which engine is ready) from the server, kept current
// by its event stream.

import type { DictationStatus } from "@djl/contracts";
import { useEffect, useState } from "react";

import { readNativeApi } from "../nativeApi";

export function useDictationStatus(): DictationStatus | null {
  const [status, setStatus] = useState<DictationStatus | null>(null);
  useEffect(() => {
    const api = readNativeApi();
    if (!api) return;
    let cancelled = false;
    void api.dictation.getStatus().then(
      (next) => {
        if (!cancelled) setStatus(next);
      },
      () => undefined,
    );
    const unsubscribe = api.dictation.onEvent((event) => setStatus(event.status));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
  return status;
}
