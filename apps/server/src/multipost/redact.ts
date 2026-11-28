// Keys that must never leave the computer in a MultiPost result: private paths,
// destinations and credentials.
// The workspaces list is exempt: its absolute roots go to the owner's own paired phone, which
// matches the chat's workspace by root and passes it back to open Accounts.
export const MULTIPOST_PRIVATE_KEYS: readonly string[] = [
  "homeUrl",
  "urls",
  "customInjectUrls",
  "authorizedRoot",
  "mediaRoot",
  "attachmentsRoot",
  "cookie",
  "token",
  "password",
  "secret",
  "authorization",
];

export function redactMultiPost<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (key, entry) =>
      MULTIPOST_PRIVATE_KEYS.includes(key) ? undefined : entry,
    ),
  ) as T;
}
