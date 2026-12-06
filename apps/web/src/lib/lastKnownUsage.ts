// FILE: lastKnownUsage.ts
// Purpose: The last usage readings, kept across launches so the sidebar rings show them the
//          moment the app opens while fresh ones load.

import {
  CliAccountsUsageResult,
  ServerListProviderUsageResult,
  type ProviderKind,
} from "@djl/contracts";
import type * as Schema from "effect/Schema";

import { getLocalStorageItem, setLocalStorageItem } from "~/hooks/useLocalStorage";

const KEY_PREFIX = "djl:last-known-usage:v1:";

function lastKnown<T, E>(name: string, schema: Schema.Codec<T, E>) {
  const key = `${KEY_PREFIX}${name}`;
  return {
    /** Undefined when nothing was saved or the saved copy no longer reads. */
    read: (): T | undefined => {
      try {
        return getLocalStorageItem(key, schema) ?? undefined;
      } catch {
        return undefined;
      }
    },
    remember: (value: T): T => {
      try {
        setLocalStorageItem(key, value, schema);
      } catch {
        // Storage full or unavailable: the next launch just waits for the server.
      }
      return value;
    },
  };
}

export const lastKnownProviderUsage = (provider: ProviderKind) =>
  lastKnown(provider, ServerListProviderUsageResult);

export const lastKnownAiAccountsUsage = lastKnown("aiAccounts", CliAccountsUsageResult);
