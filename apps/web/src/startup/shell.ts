import { getStartupCopy } from "./copy";
import { mountStartupParticles } from "./particles";
import { mountStartupBackground } from "./background";
import { remainingSplashDuration } from "./timing";
import { MAX_STARTUP_TEXT_LENGTH } from "./storage";
import { markStartup } from "./timeline";
import type { StartupDraft, StartupShellHandle, StartupShellOptions, StartupStatus } from "./types";
import "./shell.css";

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

/** Lightweight splash that paints before the application graph loads. */
export function mountStartupShell(options: StartupShellOptions): StartupShellHandle {
  const mountedAt = performance.now();
  const copy = getStartupCopy(options.locale);
  const events = new AbortController();
  let draft = options.draft;
  let status: StartupStatus = "loading";
  let destroyed = false;
  let revealRequested = false;
  let composing = false;
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  let removalTimer: ReturnType<typeof setTimeout> | undefined;
  const root = node("div", "djl-startup");
  root.id = "app-startup";
  root.lang = options.locale;
  root.dataset.state = "loading";
  root.dataset.theme =
    options.snapshot?.theme ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const button = (label: string, action: () => void, className: string) => {
    const element = node("button", className, label);
    element.type = "button";
    element.addEventListener("click", action, { signal: events.signal });
    return element;
  };
  const chrome = node("header", "startup-chrome");
  const main = node("main", "startup-main");
  const content = node("div", "startup-content");
  const art = node("div", "startup-art");
  art.setAttribute("aria-hidden", "true");
  const aura = node("div", "startup-aura");
  const canvas = node("canvas", "startup-particles");
  art.append(aura, canvas);
  const particles = mountStartupParticles(canvas, root.dataset.theme === "dark");
  const heading = node("h1", "startup-heading", "DJL");
  const notice = node("p", "startup-notice");
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  const activity = node("div", "startup-activity");
  activity.setAttribute("aria-hidden", "true");
  activity.append(node("span", "startup-activity-light"));
  const retry = button(copy.retry, options.onRetry, "startup-retry");
  content.append(art, heading, notice, activity, retry);
  // Only accept early input for a saved draft whose owner is also in this
  // profile's thread index. A fresh launch or another route keeps the splash.
  const owner =
    options.editable && draft.threadId
      ? options.snapshot?.threads.find((thread) => thread.id === draft.threadId)
      : undefined;
  const editor = owner ? node("textarea", "startup-resume-editor") : null;
  const send = button(copy.send, () => options.onSend(), "startup-resume-action");
  const cancel = button(copy.cancel, options.onCancelSend, "startup-resume-action");
  if (owner && editor) {
    const form = node("div", "startup-resume-form");
    const label = node("label", "startup-resume-label", owner.title);
    editor.id = "startup-resume-editor";
    editor.dataset.resumeThread = owner.id;
    label.htmlFor = editor.id;
    editor.placeholder = copy.placeholder;
    editor.rows = 2;
    editor.maxLength = MAX_STARTUP_TEXT_LENGTH;
    editor.value = draft.text;
    const listener = { signal: events.signal };
    editor.addEventListener("input", () => options.onEdit(editor.value), listener);
    editor.addEventListener(
      "compositionstart",
      () => {
        composing = true;
      },
      listener,
    );
    editor.addEventListener(
      "compositionend",
      () => {
        composing = false;
      },
      listener,
    );
    editor.addEventListener(
      "keydown",
      (event) => {
        if (
          event.key !== "Enter" ||
          event.shiftKey ||
          event.isComposing ||
          composing ||
          event.keyCode === 229
        )
          return;
        event.preventDefault();
        if (!send.disabled) options.onSend();
      },
      listener,
    );
    form.append(label, editor, send, cancel);
    content.append(form);
  }
  main.append(content);
  const backdrop = node("div", "startup-background");
  backdrop.setAttribute("aria-hidden", "true");
  root.append(backdrop, chrome, main);
  const background = mountStartupBackground(backdrop, root.dataset.theme === "dark");

  const controls = window.desktopBridge?.windowControls;
  let unsubscribe: (() => void) | undefined;
  if (/Win/i.test(navigator.platform) && controls) {
    const captions = node("div", "startup-caption-controls");
    const minimize = button(
      "−",
      () => {
        void controls.minimize();
      },
      "startup-caption",
    );
    minimize.setAttribute("aria-label", copy.minimize);
    const maximize = button(
      "□",
      () => {
        void controls.toggleMaximize().then(setWindowState);
      },
      "startup-caption",
    );
    const close = button(
      "×",
      () => {
        void controls.close();
      },
      "startup-caption startup-close",
    );
    close.setAttribute("aria-label", copy.close);
    function setWindowState(state: { isMaximized: boolean }) {
      if (destroyed) return;
      maximize.textContent = state.isMaximized ? "▣" : "□";
      maximize.setAttribute("aria-label", state.isMaximized ? copy.restore : copy.maximize);
    }
    maximize.setAttribute("aria-label", copy.maximize);
    void controls
      .getState()
      .then(setWindowState)
      .catch(() => {});
    unsubscribe = controls.onState(setWindowState);
    captions.append(minimize, maximize, close);
    chrome.append(captions);
  }

  function render() {
    root.dataset.state = status === "runtime-error" ? "error" : "loading";
    notice.textContent =
      status === "runtime-error"
        ? copy.sendFailed
        : status === "storage-error"
          ? copy.storageError
          : copy.loading;
    if (editor) {
      const locked = draft.sendState === "pending" || draft.sendState === "claimed";
      editor.readOnly = locked || status === "runtime-error";
      send.disabled = editor.readOnly || !draft.model || !editor.value.trim();
      send.hidden = locked;
      cancel.hidden = draft.sendState !== "pending";
      if (locked && status === "loading") notice.textContent = copy.sending;
    }
    particles.pause(status === "runtime-error");
    background.pause(status === "runtime-error");
    activity.hidden = status === "runtime-error";
    retry.hidden = status !== "runtime-error";
  }
  function destroy() {
    destroyed = true;
    clearTimeout(revealTimer);
    clearTimeout(removalTimer);
    events.abort();
    particles.destroy();
    background.destroy();
    unsubscribe?.();
    root.remove();
    if (revealRequested) markStartup("splash-removed");
  }
  render();
  document.body.append(root);
  if (editor && !editor.readOnly) editor.focus({ preventScroll: true });
  return {
    update(nextDraft: StartupDraft, nextStatus?: StartupStatus) {
      if (destroyed || root.dataset.state === "leaving") return;
      draft = nextDraft;
      if (nextStatus) status = nextStatus;
      if (editor && !composing && editor.value !== draft.text) editor.value = draft.text;
      render();
    },
    selection: () => ({
      start: editor?.selectionStart ?? draft.text.length,
      end: editor?.selectionEnd ?? draft.text.length,
    }),
    isFocused: () => editor !== null && document.activeElement === editor,
    isComposing: () => composing,
    reveal(onReveal = () => {}) {
      if (destroyed || revealRequested) return;
      revealRequested = true;
      const transition = () => {
        if (destroyed) return;
        onReveal();
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
          destroy();
          return;
        }
        particles.reveal();
        background.pause(true);
        root.dataset.state = "leaving";
        root.inert = true;
        root.setAttribute("aria-hidden", "true");
        removalTimer = setTimeout(destroy, 280);
      };
      const remaining = remainingSplashDuration(mountedAt);
      if (remaining > 0) revealTimer = setTimeout(transition, remaining);
      else transition();
    },
    destroy,
  };
}
