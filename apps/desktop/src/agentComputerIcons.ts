// FILE: agentComputerIcons.ts
// Purpose: The app icon the floating preview shows, looked up once per app. A lookup that found
//          nothing is not remembered, so the icon can still turn up next time.

export function cachedIconLookup(
  lookup: (bundleId: string, pid?: number) => Promise<string | null>,
): (bundleId: string, pid?: number) => Promise<string | null> {
  const found = new Map<string, Promise<string | null>>();
  return (bundleId, pid) => {
    const cached = found.get(bundleId);
    if (cached) return cached;
    const icon = lookup(bundleId, pid).catch(() => null);
    found.set(bundleId, icon);
    void icon.then((value) => {
      if (value === null && found.get(bundleId) === icon) found.delete(bundleId);
    });
    return icon;
  };
}
