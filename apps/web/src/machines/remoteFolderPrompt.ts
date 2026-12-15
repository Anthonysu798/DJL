// FILE: remoteFolderPrompt.ts
// Purpose: While the window shows a remote DJL machine, the system folder picker cannot browse
//          that machine (the desktop refuses it), so "choose folder" asks for a typed path on
//          that machine instead (absolute: starts with "/" or "~"). Same DOM dialog chrome as
//          confirmDialogFallback.ts.
// Layer: UI fallback helper

import { rendererI18n } from "~/i18n";

const LOCAL_MACHINE_ID = "local";

/** An absolute path on the machine: it starts with "/" or "~". */
export function isRemoteFolderPath(value: string): boolean {
  const path = value.trim();
  return path.startsWith("/") || path.startsWith("~");
}

/** The remote machine's name when the window shows one, else null (this computer). */
export async function activeRemoteMachineName(): Promise<string | null> {
  const bridge = typeof window === "undefined" ? undefined : window.desktopBridge?.machines;
  if (!bridge) return null;
  try {
    const state = await bridge.getState();
    if (state.activeId === LOCAL_MACHINE_ID) return null;
    return state.machines.find((machine) => machine.id === state.activeId)?.name ?? "";
  } catch {
    return null;
  }
}

/** Asks for a folder path on the named machine. Resolves null when cancelled. */
export function showRemoteFolderPrompt(machineName: string): Promise<string | null> {
  const t = (key: string, options?: Record<string, string>) =>
    rendererI18n.t(`machines.folderPrompt.${key}`, { ns: "settings", ...options });
  return new Promise<string | null>((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "glass-scrim fixed inset-0 z-50";
    backdrop.style.cssText = "animation:fadeIn .15s ease-out";

    const viewport = document.createElement("div");
    viewport.className = "fixed inset-0 z-50 flex items-center justify-center p-4";

    const popup = document.createElement("form");
    popup.setAttribute("role", "dialog");
    popup.setAttribute("aria-modal", "true");
    popup.className =
      "glass-surface-strong flex w-full max-w-[26rem] flex-col rounded-2xl text-[var(--color-text-foreground)]";
    popup.style.cssText = "animation:scaleIn .15s ease-out";

    const header = document.createElement("div");
    header.className = "flex flex-col gap-1.5 px-4 pt-3.5 pb-2";
    const title = document.createElement("h2");
    title.id = "djl-remote-folder-prompt-title";
    title.className = "font-heading font-semibold text-base leading-snug";
    title.textContent = t("title", { name: machineName });
    const description = document.createElement("p");
    description.className = "text-muted-foreground text-[13px] leading-5";
    description.textContent = t("description", { name: machineName });
    header.append(title, description);
    popup.setAttribute("aria-labelledby", title.id);

    const body = document.createElement("div");
    body.className = "px-4 pb-1";
    const input = document.createElement("input");
    input.type = "text";
    input.spellcheck = false;
    input.autocapitalize = "off";
    input.setAttribute("autocorrect", "off");
    input.setAttribute("aria-label", t("label"));
    input.placeholder = t("placeholder");
    input.className =
      "h-8 w-full rounded-md border border-[color:var(--color-border)] bg-transparent px-2.5 font-mono text-[13px] outline-none focus-visible:ring-1 focus-visible:ring-ring/60";
    const error = document.createElement("p");
    error.id = "djl-remote-folder-prompt-error";
    error.setAttribute("role", "alert");
    error.className = "mt-1.5 text-[11px] text-destructive";
    error.hidden = true;
    error.textContent = t("invalid");
    body.append(input, error);

    const footer = document.createElement("div");
    footer.className = "flex flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:justify-end";

    function cleanup(result: string | null) {
      document.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
      viewport.remove();
      resolve(result);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        cleanup(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    backdrop.addEventListener("mousedown", () => cleanup(null));

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = t("cancel");
    cancel.className =
      "glass-control inline-flex h-8 min-w-20 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border px-3 text-[13px] font-medium text-[var(--color-text-foreground)] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring/60";
    cancel.addEventListener("click", () => cleanup(null));

    const confirm = document.createElement("button");
    confirm.type = "submit";
    confirm.textContent = t("confirm");
    confirm.disabled = true;
    confirm.className =
      "inline-flex h-8 min-w-20 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-foreground bg-foreground px-3 text-[13px] font-medium text-background outline-none transition-[scale,background-color,box-shadow] duration-150 hover:bg-foreground/92 focus-visible:ring-1 focus-visible:ring-ring/60 disabled:cursor-default disabled:opacity-50";
    input.addEventListener("input", () => {
      const value = input.value.trim();
      const invalid = value.length > 0 && !isRemoteFolderPath(value);
      confirm.disabled = value.length === 0 || invalid;
      error.hidden = !invalid;
      if (invalid) input.setAttribute("aria-describedby", error.id);
      else input.removeAttribute("aria-describedby");
      input.setAttribute("aria-invalid", invalid ? "true" : "false");
    });
    popup.addEventListener("submit", (event) => {
      event.preventDefault();
      const path = input.value.trim();
      if (isRemoteFolderPath(path)) cleanup(path);
    });

    footer.append(cancel, confirm);
    popup.append(header, body, footer);
    viewport.appendChild(popup);
    document.body.append(backdrop, viewport);
    requestAnimationFrame(() => input.focus());
  });
}
