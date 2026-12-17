// FILE: voiceWidget.ts
// Purpose: The small floating DJL widget (Chat / Voice / Call) that shows while the main window
// is minimised, and keeps a voice call running at full speed while that window is out of sight.
// During a call it becomes the call bar ("Listening to you · Voice Agent → · mic · End call") and
// also shows whenever DJL isn't the app in front. The widget is a plain page with no bridge: its
// buttons are links this module intercepts.

import type { VoiceWidgetCallBar } from "@djl/contracts";
import { BrowserWindow, screen } from "electron";

export type VoiceWidgetAction = "chat" | "voice" | "call" | "open" | "mute" | "end";
const ACTIONS: readonly VoiceWidgetAction[] = ["chat", "voice", "call", "open", "mute", "end"];

export interface VoiceWidgetLabels {
  readonly chat: string;
  readonly voice: string;
  readonly call: string;
  readonly drag: string;
}

const WIDTH = 216;
const HEIGHT = 60;
const BAR_WIDTH = 470;
const BAR_HEIGHT = 56;
const MAX_LABEL = 60;
const ACTION_HOST = "https://djl-widget.invalid/";

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const mainIsAway = (main: BrowserWindow) =>
  main.isDestroyed() || main.isMinimized() || !main.isVisible();

const STYLE = `html,body{margin:0;height:100%;background:transparent;font:500 11px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden;user-select:none}
.bar{position:absolute;inset:4px;display:flex;align-items:center;gap:4px;padding:0 6px;border-radius:999px;background:rgba(12,12,12,.9);border:1px solid rgba(255,255,255,.12);box-shadow:0 6px 24px rgba(0,0,0,.35);-webkit-app-region:drag}
a{-webkit-app-region:no-drag;flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 0;border-radius:999px;color:#fff;text-decoration:none;opacity:.86}
a:hover{background:rgba(255,255,255,.12);opacity:1}
a.hot{background:#fff;color:#000;opacity:1}
svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
span{font-size:10px;line-height:1}
.call{border-radius:14px;padding:0 6px 0 14px;gap:2px;font-size:13px;color:#fff}
.call a{flex:none;flex-direction:row;gap:6px;padding:8px 10px;border-radius:10px;font-size:13px}
.call a.icon{padding:8px}
.call a.on{background:#fff;color:#000}
.call #s{flex:1;min-width:0;padding-left:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.call .wave line{transform-box:fill-box;transform-origin:center}
.call .wave.live line{animation:w .9s ease-in-out infinite}
.call .wave.live line:nth-child(2){animation-delay:.12s}.call .wave.live line:nth-child(3){animation-delay:.24s}
.call .wave.live line:nth-child(4){animation-delay:.36s}.call .wave.live line:nth-child(5){animation-delay:.48s}
@keyframes w{0%,100%{transform:scaleY(.45)}50%{transform:scaleY(1)}}
.stop{width:10px;height:10px;border-radius:2px;background:currentColor}`;

const head = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>${STYLE}</style></head>`;

const clip = (value: unknown) => (typeof value === "string" ? value.slice(0, MAX_LABEL) : "");

/** Reads the renderer's call bar wishes, keeping only short strings and booleans. */
export function readCallBar(value: unknown): VoiceWidgetCallBar | undefined {
  if (!value || typeof value !== "object") return undefined;
  const bar = value as Record<string, unknown>;
  const labels = (bar.labels && typeof bar.labels === "object" ? bar.labels : {}) as Record<
    string,
    unknown
  >;
  return {
    status: clip(bar.status),
    muted: bar.muted === true,
    live: bar.live === true,
    labels: {
      open: clip(labels.open),
      mute: clip(labels.mute),
      unmute: clip(labels.unmute),
      end: clip(labels.end),
    },
  };
}

const WAVE = `<svg class="wave" viewBox="0 0 24 24"><line x1="3" x2="3" y1="9" y2="15"/><line x1="7.5" x2="7.5" y1="6" y2="18"/><line x1="12" x2="12" y1="3" y2="21"/><line x1="16.5" x2="16.5" y1="6" y2="18"/><line x1="21" x2="21" y1="9" y2="15"/></svg>`;
const MIC = `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
const MIC_OFF = `<svg viewBox="0 0 24 24"><path d="M3 3l18 18M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3"/></svg>`;

/** The call bar page. Status and mute change in place (see `callBarScript`), not by reloading. */
export function voiceCallBarPage(bar: VoiceWidgetCallBar): string {
  const muteLabel = bar.muted ? bar.labels.unmute : bar.labels.mute;
  return `${head}<body><div class="bar call" title="${escape(bar.labels.open)}"><span id="w">${WAVE.replace('class="wave"', `class="wave${bar.live && !bar.muted ? " live" : ""}"`)}</span><div id="s">${escape(bar.status)}</div><a href="${ACTION_HOST}open">${escape(bar.labels.open)}<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><a id="m" class="icon${bar.muted ? " on" : ""}" href="${ACTION_HOST}mute" title="${escape(muteLabel)}" aria-label="${escape(muteLabel)}">${bar.muted ? MIC_OFF : MIC}</a><a href="${ACTION_HOST}end"><i class="stop"></i>${escape(bar.labels.end)}</a></div></body></html>`;
}

/** A small script that updates the bar's words and mic in place, so it never flickers. */
export function callBarScript(bar: VoiceWidgetCallBar): string {
  const muteLabel = bar.muted ? bar.labels.unmute : bar.labels.mute;
  return `(() => {
  const s = document.getElementById("s"); if (s) s.textContent = ${JSON.stringify(bar.status)};
  const w = document.querySelector(".wave"); if (w) w.classList.toggle("live", ${bar.live && !bar.muted});
  const m = document.getElementById("m");
  if (m) { m.classList.toggle("on", ${bar.muted}); m.title = ${JSON.stringify(muteLabel)}; m.setAttribute("aria-label", ${JSON.stringify(muteLabel)}); m.innerHTML = ${JSON.stringify(bar.muted ? MIC_OFF : MIC)}; }
})();`;
}

export function voiceWidgetPage(labels: VoiceWidgetLabels, inCall: boolean): string {
  const button = (action: VoiceWidgetAction, label: string, icon: string, hot = false) =>
    `<a href="${ACTION_HOST}${action}" class="${hot ? "hot" : ""}" title="${escape(label)}" aria-label="${escape(label)}">${icon}<span>${escape(label)}</span></a>`;
  const chat = `<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/></svg>`;
  const mic = `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
  const phone = `<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>`;
  return `${head}<body><div class="bar" title="${escape(labels.drag)}">${button("chat", labels.chat, chat)}${button("voice", labels.voice, mic, inCall)}${button("call", labels.call, phone)}</div></body></html>`;
}

export function parseWidgetAction(url: string): VoiceWidgetAction | null {
  if (!url.startsWith(ACTION_HOST)) return null;
  const action = url.slice(ACTION_HOST.length);
  return ACTIONS.find((known) => known === action) ?? null;
}

export function createVoiceWidget(options: {
  readonly getMainWindow: () => BrowserWindow | null;
  readonly labels: () => VoiceWidgetLabels;
  readonly onAction: (action: VoiceWidgetAction) => void;
}) {
  let widget: BrowserWindow | null = null;
  let enabled = false;
  let inCall = false;
  let bar: VoiceWidgetCallBar | undefined;
  /** Which page is loaded: the three buttons, or the call bar. */
  let shown: "buttons" | "bar" | null = null;
  let watched: BrowserWindow | null = null;

  const place = () => {
    if (!widget || widget.isDestroyed()) return;
    const area = screen.getPrimaryDisplay().workArea;
    const [width, height] = bar ? [BAR_WIDTH, BAR_HEIGHT] : [WIDTH, HEIGHT];
    // The call bar sits bottom centre like a call; the buttons tuck into the corner.
    const x = bar
      ? Math.round(area.x + (area.width - width) / 2)
      : area.x + area.width - width - 24;
    widget.setBounds({ x, y: area.y + area.height - height - 24, width, height });
  };

  const render = () => {
    if (!widget || widget.isDestroyed()) return;
    const page = bar ? voiceCallBarPage(bar) : voiceWidgetPage(options.labels(), inCall);
    shown = bar ? "bar" : "buttons";
    place();
    void widget.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`);
  };

  /** Updates the loaded call bar in place; reloads only when the page itself must change. */
  const refresh = () => {
    if (!widget || widget.isDestroyed()) return;
    if (bar && shown === "bar") {
      widget.webContents.executeJavaScript(callBarScript(bar)).catch(render);
      return;
    }
    render();
  };

  const show = () => {
    if (!enabled) return;
    if (!widget || widget.isDestroyed()) {
      const area = screen.getPrimaryDisplay().workArea;
      widget = new BrowserWindow({
        width: WIDTH,
        height: HEIGHT,
        x: area.x + area.width - WIDTH - 24,
        y: area.y + area.height - HEIGHT - 24,
        frame: false,
        transparent: true,
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
      });
      widget.setAlwaysOnTop(true, "floating");
      widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      widget.webContents.on("will-navigate", (event, url) => {
        event.preventDefault();
        const action = parseWidgetAction(url);
        if (action) options.onAction(action);
      });
      widget.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      widget.on("closed", () => {
        widget = null;
      });
      render();
    }
    // Shown without taking focus, so whatever the person is doing keeps the keyboard.
    widget.showInactive();
  };

  const hide = () => {
    if (widget && !widget.isDestroyed()) widget.hide();
  };

  const watch = () => {
    const main = options.getMainWindow();
    if (!main || main === watched || main.isDestroyed()) return;
    watched = main;
    main.on("minimize", show);
    main.on("hide", show);
    // During a call the bar also floats over whatever app is in front.
    main.on("blur", () => {
      if (inCall) show();
    });
    main.on("restore", hide);
    main.on("show", hide);
    main.on("focus", hide);
    main.on("closed", () => {
      if (watched === main) watched = null;
    });
  };

  return {
    /** The renderer's latest wishes: the widget setting, and whether a call is running. */
    update: (next: {
      readonly enabled: boolean;
      readonly inCall: boolean;
      readonly bar?: VoiceWidgetCallBar | undefined;
    }) => {
      enabled = next.enabled;
      const callChanged = inCall !== next.inCall || Boolean(bar) !== Boolean(next.bar);
      const barChanged = JSON.stringify(bar) !== JSON.stringify(next.bar);
      inCall = next.inCall;
      bar = next.inCall ? next.bar : undefined;
      watch();
      const main = options.getMainWindow();
      // A call keeps listening at full speed even when the window is minimised.
      if (main && !main.isDestroyed()) main.webContents.setBackgroundThrottling(!inCall);
      if (!enabled) {
        hide();
        return;
      }
      if (callChanged) render();
      else if (barChanged) refresh();
      if (main && (mainIsAway(main) || (inCall && !main.isFocused()))) show();
    },
    hide,
    destroy: () => {
      if (widget && !widget.isDestroyed()) widget.destroy();
      widget = null;
    },
  };
}
