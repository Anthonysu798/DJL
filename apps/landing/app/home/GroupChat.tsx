"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  AtSign,
  DollarSign,
  FileDiff,
  Flag,
  Link2,
  LoaderCircle,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import type { Content } from "../content";
import { AgentAvatar, Art, Window } from "./parts";

type Panel = Content["home"]["groups"]["panel"];

const MEMBERS = ["Claude Code", "Codex", "Gemini"];
// Who is in each group of the sample group list.
const GROUP_MEMBERS = [MEMBERS, ["Claude Code", "Codex"], ["Gemini", "Claude Code"]];
// One beat per entry: the wait (ms) before the conversation moves to the next step.
const BEATS = [400, 1300, 1100, 900, 1300, 500, 2300, 1500];
const LAST = BEATS.length;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// @all, @所有人 and @Name read as mentions, as they do in the app's composer.
function Mentions({ text }: { text: string }) {
  return text.split(/(@[^\s，。]+)/).map((part, index) =>
    part.startsWith("@") ? (
      <span className="gc-at" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// The reactions DJL puts on a message: 👀 picked up, then ✅ answered or 💤 nothing to add.
function Mine({ text, reactions }: { text: string; reactions: [string, string][] }) {
  return (
    <div className="gc-mine gc-in">
      <p className="gc-bubble">
        <Mentions text={text} />
      </p>
      <div className="gc-reacts">
        {reactions.map(([who, emoji]) => (
          <span className="gc-react" key={who} title={who}>
            <AgentAvatar name={who} />
            {emoji}
          </span>
        ))}
      </div>
    </div>
  );
}

function Reply({ name, text, children }: { name: string; text: string; children?: ReactNode }) {
  return (
    <div className="gc-msg gc-in">
      <AgentAvatar name={name} />
      <div className="gc-msg-body">
        <div className="gc-name">{name}</div>
        <p className="gc-text">{text}</p>
        {children}
      </div>
    </div>
  );
}

function Working({ name, verb, file }: { name: string; verb: string; file?: string }) {
  return (
    <p className="gc-working gc-in">
      <LoaderCircle className="gc-spin" size={14} aria-hidden="true" />
      <strong>{name}</strong>
      <span>
        · {verb}
        {file ? (
          <>
            {" "}
            <code>{file}</code>
          </>
        ) : null}
      </span>
    </p>
  );
}

// An @all round, a pass, a hand-off that changes files, and the automatic review after it.
function GroupDemo({ p, label }: { p: Panel; label: string }) {
  // Server render and no-JS show the whole conversation; script rewinds it before it is seen.
  const [step, setStep] = useState(LAST);
  const rootRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const play = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    if (reducedMotion()) {
      setStep(LAST);
      return;
    }
    setStep(0);
    let at = 0;
    BEATS.forEach((beat, index) => {
      at += beat;
      timers.current.push(window.setTimeout(() => setStep(index + 1), at));
    });
  }, []);

  // Rewind while the demo is still a screen below, then play once it is properly in view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || reducedMotion()) return;
    const rewind = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        rewind.disconnect();
        setStep(0);
      },
      { rootMargin: "0px 0px 100% 0px" },
    );
    const start = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        start.disconnect();
        play();
      },
      { threshold: 0.4 },
    );
    rewind.observe(el);
    start.observe(el);
    return () => {
      rewind.disconnect();
      start.disconnect();
      timers.current.forEach((id) => window.clearTimeout(id));
    };
  }, [play]);

  // Keep the newest message in view. This scrolls the chat only, never the page.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [step]);

  const live = step === 6 ? "Codex" : step === 7 ? "Claude Code" : null;
  const askReactions: [string, string][] = [
    ["Claude Code", step >= 2 ? "✅" : "👀"],
    ["Gemini", step >= 3 ? "✅" : "👀"],
    ["Codex", step >= 4 ? "💤" : "👀"],
  ];

  return (
    <div className="gc" ref={rootRef} role="region" aria-label={label}>
      <aside className="gc-side">
        <div className="gc-app">
          {p.app}
          <Plus size={15} aria-hidden="true" />
        </div>
        {p.groups.map((name, index) => {
          const members = GROUP_MEMBERS[index] ?? MEMBERS;
          return (
            <div className="gc-row" data-active={index === 0 || undefined} key={name}>
              <span className="gc-stack">
                {members.slice(0, 2).map((member) => (
                  <AgentAvatar name={member} key={member} />
                ))}
              </span>
              <span className="gc-row-name">{name}</span>
              <span className="gc-count">{members.length}</span>
            </div>
          );
        })}
        <div className="gc-join">
          <Link2 size={14} aria-hidden="true" />
          {p.join}
        </div>
      </aside>

      <div className="gc-main">
        <div className="gc-head">
          <span className="gc-head-title">
            <span className="gc-faces">
              {MEMBERS.map((name) => (
                <span className="gc-face" data-live={live === name || undefined} key={name}>
                  <AgentAvatar name={name} />
                </span>
              ))}
            </span>
            <strong>{p.groups[0]}</strong>
          </span>
          <div className="ui-row">
            {step === LAST ? (
              <button type="button" className="ui-btn gc-replay" onClick={play}>
                <RotateCcw size={12} aria-hidden="true" />
                {p.replay}
              </button>
            ) : null}
            <SlidersHorizontal size={15} aria-hidden="true" className="gc-settings" />
          </div>
        </div>

        <div className="gc-log" ref={logRef}>
          {step >= 1 ? <Mine text={p.ask} reactions={askReactions} /> : null}
          {step >= 2 ? <Reply name="Claude Code" text={p.claude} /> : null}
          {step >= 3 ? <Reply name="Gemini" text={p.gemini} /> : null}
          {step >= 4 ? <p className="gc-quiet gc-in">{p.pass}</p> : null}
          {step >= 5 ? <Mine text={p.go} reactions={[["Codex", step >= 7 ? "✅" : "👀"]]} /> : null}
          {step === 6 ? <Working name="Codex" verb={p.editing} file={p.file} /> : null}
          {step >= 7 ? (
            <Reply name="Codex" text={p.codex}>
              <span className="gc-chip">
                <FileDiff size={13} aria-hidden="true" />
                {p.chip}
              </span>
            </Reply>
          ) : null}
          {step === 7 ? <Working name="Claude Code" verb={p.reviewing} /> : null}
          {step >= 8 ? <Reply name="Claude Code" text={p.review} /> : null}
        </div>

        <div className="gc-compose">
          <span className="gc-compose-text">{p.composer}</span>
          <span className="gc-compose-row" aria-hidden="true">
            <Plus size={15} />
            <AtSign size={14} />
            <DollarSign size={14} />
            <Flag size={14} />
            <span className="gc-send">
              <ArrowUp size={14} />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function GroupChat({ t }: { t: Content }) {
  const g = t.home.groups;
  return (
    <div id="groups" className="h-groups" data-reveal>
      <div className="h-split">
        <h2 className="h-split-title">{g.title}</h2>
        <p className="h-split-body">{g.body}</p>
      </div>
      <Art tone="dusk" className="h-groups-art">
        <Window title={g.panel.app}>
          <GroupDemo p={g.panel} label={g.demoLabel} />
        </Window>
      </Art>
      <ul className="h-points">
        {g.points.map((point) => (
          <li key={point.title}>
            <h3>{point.title}</h3>
            <p>{point.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
