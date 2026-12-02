// FILE: timeline.ts
// Purpose: Records each renderer startup stage once, locally and on the desktop timeline.
// Layer: Renderer startup

const marked = new Set<string>();

export function markStartup(name: string): void {
  if (marked.has(name)) return;
  marked.add(name);
  performance.mark(`djl.startup.${name}`);
  globalThis.window?.desktopBridge?.markStartup?.(name);
}
