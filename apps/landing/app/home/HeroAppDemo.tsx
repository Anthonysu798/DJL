"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock,
  CodeXml,
  FileDiff,
  Folder,
  Folders,
  Hand,
  House,
  LoaderCircle,
  Megaphone,
  MessageCircle,
  Mic,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Plus,
  Puzzle,
  Search,
  Settings,
  ShoppingBag,
  SquarePen,
  SquareTerminal,
  User,
  Users,
  Vibrate,
  X,
} from "lucide-react";
import type { Content } from "../content";
import { ModelPanel, defaultEffort, providerOf, type ModelChoice } from "./ModelPanel";
import "./hero-app-demo.css";

// A working copy of the DJL desktop app's new-chat screen: the icon rail, the sidebar, tabs, the
// Work / Code switch with topic chips, the composer with the real model panel, and a Code chat
// that runs to a finished answer. Everything is local state; nothing leaves the page.

type View = "home" | "thread";
type Mode = "work" | "code";
type Access = "ask" | "auto" | "full";
type Menu = "model" | "access";

const RAIL_ICONS = [
  House,
  Users,
  Megaphone,
  ShoppingBag,
  Folders,
  Clock,
  Puzzle,
  Vibrate,
  Settings,
];
const ACCESS_ICONS = { ask: Hand, auto: SquareTerminal, full: CircleAlert } as const;
// The scripted run answers the "Speed up a slow page" suggestion of the Fix a bug topic.
const SCRIPT = { mode: "code" as const, topic: 2, suggestion: 2 };
const STEP_MS = 750;

function useTimers() {
  const ids = useRef<number[]>([]);
  const clear = useCallback(() => {
    ids.current.forEach((id) => window.clearTimeout(id));
    ids.current = [];
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    ids.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => clear, [clear]);
  return { later, clear };
}

export function HeroAppDemo({ t }: { t: Content }) {
  const d = t.home.demo;
  const run = d.run;
  const script = d.topics[SCRIPT.mode][SCRIPT.topic]!.suggestions[SCRIPT.suggestion]!;

  const [view, setView] = useState<View>("home");
  const [mode, setMode] = useState<Mode>("code");
  const [topic, setTopic] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [sent, setSent] = useState("");
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [access, setAccess] = useState<Access>("full");
  const [choice, setChoice] = useState<ModelChoice>({
    provider: "codex",
    model: "GPT-6 Astra",
    effort: "medium",
  });
  const [threads, setThreads] = useState<string[]>(() => [...d.threads]);

  const rootRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const touched = useRef(false);
  const modelWrapRef = useRef<HTMLSpanElement>(null);
  const [popMax, setPopMax] = useState<number | null>(null);
  const { later, clear: clearTimers } = useTimers();

  // The model panel opens upward and shrinks its list to the room above the composer.
  useLayoutEffect(() => {
    if (menu !== "model") return;
    const wrap = modelWrapRef.current;
    const root = rootRef.current;
    if (!wrap || !root) return;
    // Measured from the composer: on phones the panel spans the composer instead of the button.
    const anchor = wrap.closest(".had-composer") ?? wrap;
    const room = anchor.getBoundingClientRect().top - root.getBoundingClientRect().top - 12;
    setPopMax(Math.max(240, Math.round(room)));
  }, [menu, view]);

  // Keep the newest line in view, as the chat does. Scrolls the chat only, never the page.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [step, done, view]);

  // One menu at a time; a click outside or Escape closes it.
  useEffect(() => {
    if (!menu) return;
    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest(".had-pop-wrap")) setMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const send = useCallback(
    (text: string, instant = false) => {
      const message = text.trim();
      if (!message) return;
      clearTimers();
      const scripted = message === script.prompt.trim();
      setMenu(null);
      setTopic(null);
      setPreview(null);
      setPrompt("");
      setSent(message);
      setExpanded(false);
      setView("thread");
      if (!scripted) {
        setStep(0);
        setDone(true);
        return;
      }
      setThreads((list) => [run.title, ...list.filter((item) => item !== run.title)].slice(0, 3));
      if (instant) {
        setStep(run.steps.length);
        setDone(true);
        return;
      }
      setStep(0);
      setDone(false);
      run.steps.forEach((_, index) => later(() => setStep(index + 1), 500 + index * STEP_MS));
      later(() => setDone(true), 500 + run.steps.length * STEP_MS + 500);
    },
    [clearTimers, later, run.steps, run.title, script.prompt],
  );

  const goHome = () => {
    clearTimers();
    setView("home");
    setStep(0);
    setDone(false);
    setSent("");
    setPrompt("");
    setMenu(null);
  };

  // The first time the window is well in view, it walks the app's own path: open "Fix a bug",
  // hover a suggestion, pick it, send. Any visitor input stops it; reduced motion skips to the end.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || touched.current) return;
        observer.disconnect();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          send(script.prompt, true);
          return;
        }
        const guard = (fn: () => void) => () => {
          if (!touched.current) fn();
        };
        later(
          guard(() => setTopic(SCRIPT.topic)),
          700,
        );
        later(
          guard(() => setPreview(script.prompt)),
          1600,
        );
        later(
          guard(() => {
            setPreview(null);
            setTopic(null);
            setPrompt(script.prompt);
          }),
          2500,
        );
        later(
          guard(() => send(script.prompt)),
          3400,
        );
      },
      { threshold: 0.45 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [later, send, script.prompt]);

  const touch = () => {
    if (touched.current) return;
    touched.current = true;
    // Stop the walkthrough, but let a run that already started finish.
    if (view === "home") clearTimers();
  };

  const provider = providerOf(choice.provider);
  const effortLabel = choice.effort
    ? t.home.models.levels[choice.effort as keyof typeof t.home.models.levels]
    : null;
  const AccessIcon = ACCESS_ICONS[access];
  const accessLabel = d.menus[access];
  const topics = d.topics[mode];
  const suggestions = topic === null ? null : topics[topic];
  const scripted = sent === script.prompt.trim();
  const running = view === "thread" && scripted && !done;
  const shownText = preview ?? prompt;

  const composer = (
    <div className="had-composer" data-preview={preview ? "" : undefined}>
      <textarea
        ref={inputRef}
        rows={view === "home" ? 2 : 1}
        value={shownText}
        placeholder={view === "home" ? d.placeholder : d.followUp}
        aria-label={view === "home" ? d.placeholder : d.followUp}
        readOnly={preview !== null}
        onChange={(event) => {
          touched.current = true;
          setPrompt(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            send(prompt);
          }
        }}
      />
      <div className="had-composer-row">
        <span className="had-ghost" title={d.attach} aria-hidden="true">
          <Plus size={16} />
        </span>
        <span className="had-spacer" />
        <span className="had-ring" aria-hidden="true">
          <svg viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6" />
          </svg>
        </span>
        <span className="had-pop-wrap had-pop-wrap--model" ref={modelWrapRef}>
          <button
            type="button"
            className="had-model"
            aria-label={t.home.models.button}
            aria-haspopup="dialog"
            aria-expanded={menu === "model"}
            onClick={() => setMenu((open) => (open === "model" ? null : "model"))}
          >
            <span className="had-model-name">{choice.model}</span>
            {effortLabel ? <span className="had-model-effort">{effortLabel}</span> : null}
            <ChevronDown size={12} aria-hidden="true" />
          </button>
          {menu === "model" ? (
            <div
              className="had-pop had-pop--model"
              style={popMax ? { ["--pop-max" as string]: `${popMax}px` } : undefined}
            >
              <ModelPanel
                t={t}
                choice={choice}
                onChoose={(nextProvider, model) => {
                  setChoice({
                    provider: nextProvider,
                    model,
                    effort: defaultEffort(nextProvider, model),
                  });
                  setMenu(null);
                }}
                onEffort={(effort) => setChoice((current) => ({ ...current, effort }))}
              />
            </div>
          ) : null}
        </span>
        <span className="had-ghost had-mic" title={d.voice} aria-hidden="true">
          <Mic size={15} />
        </span>
        <button
          type="button"
          className="had-send"
          aria-label={d.send}
          data-ready={prompt.trim() ? "" : undefined}
          onClick={() => send(prompt)}
        >
          <ArrowUp size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const composerFoot = (
    <div className="had-composer-foot">
      <span className="had-foot-item">
        <Folder size={13} aria-hidden="true" />
        {view === "thread" ? d.project : d.workInProject}
      </span>
      <span className="had-pop-wrap">
        <button
          type="button"
          className="had-foot-item had-access"
          data-kind={access}
          aria-haspopup="menu"
          aria-expanded={menu === "access"}
          onClick={() => setMenu((open) => (open === "access" ? null : "access"))}
        >
          <AccessIcon size={13} aria-hidden="true" />
          <span className="had-access-label">{accessLabel}</span>
          <ChevronDown size={11} aria-hidden="true" />
        </button>
        {menu === "access" ? (
          <div className="had-pop had-pop--access" role="menu">
            <p className="had-menu-title">{d.menus.accessTitle}</p>
            {(
              [
                ["ask", d.menus.ask, d.menus.askDesc],
                ["auto", d.menus.auto, d.menus.autoDesc],
                ["full", d.menus.full, d.menus.fullDesc],
              ] as const
            ).map(([key, label, desc]) => {
              const Icon = ACCESS_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={access === key}
                  className="had-menu-item"
                  data-kind={key}
                  onClick={() => {
                    setAccess(key);
                    setMenu(null);
                  }}
                >
                  <Icon size={14} aria-hidden="true" className="had-mi-icon" />
                  <span className="had-mi-body">
                    <span className="had-mi-label">{label}</span>
                    <span className="had-mi-desc">{desc}</span>
                  </span>
                  {access === key ? (
                    <Check size={13} aria-hidden="true" className="had-mi-check" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </span>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="had-win"
      lang={t.htmlLang}
      onPointerDown={touch}
      onKeyDown={touch}
    >
      {/* title bar: traffic lights, sidebar toggle, history, tabs */}
      <div className="had-bar">
        <div className="had-bar-left" aria-hidden="true">
          <span className="had-dots">
            <i />
            <i />
            <i />
          </span>
          <PanelLeft size={15} />
          <ArrowLeft size={15} />
          <ArrowRight size={15} />
        </div>
        <div className="had-tabs">
          <span className="had-tab" data-active="">
            {running ? (
              <LoaderCircle size={13} aria-hidden="true" className="had-spin" />
            ) : (
              <MessageCircle size={13} aria-hidden="true" />
            )}
            <span className="had-tab-title">
              {view === "thread" && scripted ? run.title : d.tabs.newChat}
            </span>
            <X size={11} aria-hidden="true" className="had-tab-x" />
          </span>
          <a className="had-tab" href="#groups">
            <MessageCircle size={13} aria-hidden="true" />
            <span className="had-tab-title">{d.tabs.multiAgents}</span>
            <X size={11} aria-hidden="true" className="had-tab-x" />
          </a>
          <button type="button" className="had-tab-new" aria-label={d.tabs.newTab} onClick={goHome}>
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="had-bar-right" aria-hidden="true">
          <ArrowLeftRight size={14} />
          <PanelBottom size={14} />
          <PanelRight size={14} />
        </div>
      </div>

      <div className="had">
        {/* icon rail */}
        <nav className="had-rail" aria-hidden="true">
          {RAIL_ICONS.map((Icon, index) => (
            <span
              key={d.rail[index]}
              className="had-rail-btn"
              data-active={index === 0 || undefined}
              title={d.rail[index]}
            >
              <Icon size={17} />
            </span>
          ))}
          <span className="had-rail-fill" />
          <span className="had-usage" title={d.usage}>
            <svg viewBox="0 0 20 20">
              <circle cx="10" cy="10" r="7.5" />
              <circle cx="10" cy="10" r="7.5" pathLength={100} strokeDasharray="72 100" />
            </svg>
          </span>
          <span className="had-avatar" title={d.account}>
            <User size={13} />
          </span>
        </nav>

        {/* sidebar */}
        <aside className="had-side">
          <div className="had-side-head" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- 20px brand mark, as in the app */}
            <img src="/djl-logo.png" alt="" width={20} height={20} className="had-logo" />
            <span className="had-spacer" />
            <Bell size={15} />
            <Search size={15} />
          </div>
          <button type="button" className="had-side-row" onClick={goHome}>
            <SquarePen size={15} aria-hidden="true" />
            {d.sidebar.newThread}
          </button>
          <span className="had-side-row" aria-disabled="true">
            <ShoppingBag size={15} aria-hidden="true" />
            {d.sidebar.shop}
            <span className="had-side-note">{d.sidebar.separateWindow}</span>
          </span>
          <a className="had-side-row" href="#groups">
            <Users size={15} aria-hidden="true" />
            {d.sidebar.multiAgents}
          </a>
          <span className="had-side-row" aria-disabled="true">
            <Megaphone size={15} aria-hidden="true" />
            {d.sidebar.social}
          </span>

          <span className="had-side-label">{d.sidebar.projects}</span>
          <span className="had-side-row had-project" aria-disabled="true">
            <Folder size={15} aria-hidden="true" />
            {d.project}
          </span>
          {threads.map((title, index) => {
            const isRun = title === run.title && view === "thread" && scripted;
            return (
              <span
                key={title}
                className="had-thread-row"
                data-active={(isRun && index === 0) || undefined}
              >
                <span className="had-thread-title">{title}</span>
                {isRun && running ? (
                  <LoaderCircle size={12} aria-hidden="true" className="had-spin" />
                ) : null}
              </span>
            );
          })}
          <span className="had-side-label had-side-label--row">
            {d.sidebar.recents}
            <ChevronRight size={13} aria-hidden="true" />
          </span>
        </aside>

        {/* chat card */}
        <section className="had-main" aria-label={view === "home" ? d.tabs.newChat : run.title}>
          {view === "home" ? (
            <div className="had-home">
              <h3 className="had-headline">{d.headline}</h3>
              <div
                className="had-modes"
                role="radiogroup"
                aria-label={d.modeLabel}
                data-mode={mode}
              >
                <span className="had-mode-thumb" aria-hidden="true" />
                {(["work", "code"] as const).map((key) => {
                  const Icon = key === "work" ? Briefcase : CodeXml;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={mode === key}
                      onClick={() => {
                        setMode(key);
                        setTopic(null);
                      }}
                    >
                      <Icon size={15} aria-hidden="true" />
                      {d.modes[key]}
                    </button>
                  );
                })}
              </div>
              <div className="had-chips" key={mode}>
                {topics.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={topic === index}
                    style={{ animationDelay: `${index * 30}ms` }}
                    onClick={() => setTopic((current) => (current === index ? null : index))}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {composer}
              {composerFoot}
              {suggestions ? (
                <ul
                  className="had-suggestions"
                  key={suggestions.label}
                  onMouseLeave={() => setPreview(null)}
                >
                  {suggestions.suggestions.map((item, index) => (
                    <li key={item.label} style={{ animationDelay: `${40 + index * 45}ms` }}>
                      <button
                        type="button"
                        data-hover={preview === item.prompt || undefined}
                        onMouseEnter={() => setPreview(item.prompt)}
                        onFocus={() => setPreview(item.prompt)}
                        onBlur={() => setPreview(null)}
                        onClick={() => {
                          setPreview(null);
                          setTopic(null);
                          setPrompt(item.prompt);
                          inputRef.current?.focus();
                        }}
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <div className="had-thread">
              <div className="had-log" ref={logRef}>
                <div className="had-log-inner">
                  <p className="had-user">{sent}</p>
                  {scripted ? (
                    <>
                      {done ? (
                        <div className="had-worked">
                          <button
                            type="button"
                            className="had-worked-btn"
                            aria-expanded={expanded}
                            onClick={() => setExpanded((open) => !open)}
                          >
                            {run.workedFor}
                            <ChevronDown
                              size={13}
                              aria-hidden="true"
                              data-open={expanded || undefined}
                            />
                          </button>
                          {expanded ? (
                            <ul className="had-steps">
                              {run.steps.map((line) => (
                                <li key={line}>{line}</li>
                              ))}
                            </ul>
                          ) : null}
                          <hr />
                        </div>
                      ) : (
                        <ul className="had-steps had-steps--live">
                          {run.steps.slice(0, step).map((line) => (
                            <li key={line} className="had-in">
                              {line}
                            </li>
                          ))}
                          <li className="had-working">{run.working}</li>
                        </ul>
                      )}
                      {done ? (
                        <>
                          <p className="had-answer had-in">{run.answer}</p>
                          <div className="had-edits had-in">
                            <div className="had-edits-head">
                              <FileDiff size={14} aria-hidden="true" />
                              <span className="had-edits-title">
                                {run.edited}
                                <span className="had-diffstat">
                                  <ins>+{run.files.reduce((sum, file) => sum + file.added, 0)}</ins>{" "}
                                  <del>
                                    −{run.files.reduce((sum, file) => sum + file.removed, 0)}
                                  </del>
                                </span>
                              </span>
                              <span className="had-edits-undo">{run.undo}</span>
                            </div>
                            {run.files.map((file) => (
                              <div key={file.path} className="had-file">
                                <span className="had-file-path">{file.path}</span>
                                <span className="had-diffstat">
                                  <ins>+{file.added}</ins> <del>−{file.removed}</del>
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </>
                  ) : (
                    <p className="had-answer had-note had-in">
                      {run.previewOnly.replace("{agent}", provider.name)}
                    </p>
                  )}
                </div>
              </div>
              <div className="had-dock">
                {scripted && done ? (
                  <div className="had-changes had-in">
                    <FileDiff size={14} aria-hidden="true" />
                    <span>{run.changed}</span>
                    <span className="had-diffstat">
                      <ins>+{run.files.reduce((sum, file) => sum + file.added, 0)}</ins>{" "}
                      <del>−{run.files.reduce((sum, file) => sum + file.removed, 0)}</del>
                    </span>
                    <span className="had-spacer" />
                    <span className="had-review">{run.review}</span>
                  </div>
                ) : null}
                {composer}
                {composerFoot}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
