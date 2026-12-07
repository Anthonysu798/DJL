// FILE: lastKnownUsage.ts
// Purpose: The last usage readings, kept across launches so the sidebar rings show them the
//          moment the app opens while fresh ones load. Only what the rings need is kept: no
//          token totals, credits, spend or vendor messages.

import {
  CliAccountsUsageResult,
  ServerListProviderUsageResult,
  type ProviderKind,
  type ServerProviderUsageSnapshot,
} from "@djl/contracts";
import type * as Schema from "effect/Schema";

import {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from "~/hooks/useLocalStorage";

const KEY_PREFIX = "djl:last-known-usage:v1:";

// `updatedAt` stays: a saved reading must lose to a newer one reported mid-turn.
function slimSnapshot(snapshot: ServerProviderUsageSnapshot): ServerProviderUsageSnapshot {
  return {
    provider: snapshot.provider,
    updatedAt: snapshot.updatedAt,
    limits: snapshot.limits,
    usageLines: [],
    source: "last-known",
    ...(snapshot.status ? { status: snapshot.status } : {}),
    ...(snapshot.planName ? { planName: snapshot.planName } : {}),
  };
}

function lastKnown<T, E>(name: string, schema: Schema.Codec<T, E>, slim: (value: T) => T) {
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
        setLocalStorageItem(key, slim(value), schema);
      } catch {
        // Storage full or unavailable: the next launch just waits for the server.
      }
      return value;
    },
    forget: () => removeLocalStorageItem(key),
  };
}

export const lastKnownProviderUsage = (provider: ProviderKind) =>
  lastKnown(provider, ServerListProviderUsageResult, (snapshots) => snapshots.map(slimSnapshot));

export const lastKnownAiAccountsUsage = lastKnown(
  "aiAccounts",
  CliAccountsUsageResult,
  (result) => ({
    usage: result.usage.map((row) => ({
      accountId: row.accountId,
      provider: row.provider,
      snapshot: row.snapshot ? slimSnapshot(row.snapshot) : null,
      ...(row.signedIn !== undefined ? { signedIn: row.signedIn } : {}),
    })),
  }),
);
