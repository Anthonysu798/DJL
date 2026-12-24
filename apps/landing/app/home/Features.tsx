"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  LoaderCircle,
  Square,
  Terminal,
  Undo2,
  X,
} from "lucide-react";
import type { Content, Locale } from "../content";
import { localeHref } from "../localeHref";
import { GroupChat } from "./GroupChat";
import { ModelPanel, defaultEffort, type ModelChoice } from "./ModelPanel";
import { AgentAvatar, Art, Window, type ArtTone } from "./parts";

function Block({
  id,
  title,
  body,
  link,
  tone,
  children,
}: {
  id?: string;
  title: string;
  body: string;
  link?: { href: string; label: string };
  tone: ArtTone;
  children: ReactNode;
}) {
  return (
    <article id={id} className="h-block" data-reveal>
      <div className="h-block-text">
        <h2 className="h-block-title">{title}</h2>
        <p className="h-block-body">{body}</p>
        {link ? (
          <a className="h-link" href={link.href}>
            {link.label}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        ) : null}
      </div>
      <Art tone={tone}>{children}</Art>
    </article>
  );
}

// The composer's model panel as the app opens it, over the composer it belongs to.
function PickerVisual({ t }: { t: Content }) {
  const [choice, setChoice] = useState<ModelChoice>({
    provider: "claude",
    model: "Claude Fable 5.1",
    effort: "high",
  });
  const level = choice.effort
    ? t.home.models.levels[choice.effort as keyof typeof t.home.models.levels]
    : null;
  return (
    <div className="ui ui-picker">
      <ModelPanel
        t={t}
        choice={choice}
        onChoose={(provider, model) =>
          setChoice({ provider, model, effort: defaultEffort(provider, model) })
        }
        onEffort={(effort) => setChoice((current) => ({ ...current, effort }))}
      />
      <div className="ui-composer">
        <span className="ui-picker-hint">{t.home.demo.placeholder}</span>
        <span className="ui-picker-model">
          <strong>{choice.model}</strong>
          {level}
          <ChevronDown size={12} aria-hidden="true" />
        </span>
        <span className="ui-send" aria-hidden="true">
          <ArrowUp size={14} />
        </span>
      </div>
    </div>
  );
}

// Settings → Accounts with usage per account, and the notice a chat shows after a switch.
function AccountsVisual({ t }: { t: Content }) {
  const a = t.home.accounts.panel;
  return (
    <div className="ui ui-accounts">
      <Window title={a.title}>
        <div className="ui-toggle-row">
          <span>{a.auto}</span>
          <span className="ui-switch" aria-hidden="true" />
        </div>
        {a.rows.map((row, index) => {
          const full = row.fiveHour >= 100;
          return (
            <div className="ui-account" key={`${row.agent}-${row.name}`}>
              <AgentAvatar name={row.agent} />
              <div>
                <div className="ui-row" style={{ gap: 6 }}>
                  <strong style={{ fontWeight: 600 }}>{row.agent}</strong>
                  {index === 1 ? (
                    <span className="ui-pill ui-pill--ok">{a.defaultBadge}</span>
                  ) : null}
                  {full ? <span className="ui-pill ui-pill--warn">{a.limit}</span> : null}
                </div>
                <span className="ui-muted">{row.name}</span>
              </div>
              <div>
                <div className="ui-usage">
                  <span>{a.fiveHour}</span>
                  <span className="ui-bar" data-full={full || undefined}>
                    <i style={{ width: `${row.fiveHour}%` }} />
                  </span>
                  <span>{row.fiveHour}%</span>
                </div>
                <div className="ui-usage">
                  <span>{a.weekly}</span>
                  <span className="ui-bar">
                    <i style={{ width: `${row.weekly}%` }} />
                  </span>
                  <span>{row.weekly}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </Window>
      <div className="ui-toast" role="status">
        <CircleCheck size={16} aria-hidden="true" />
        <span>{a.toast}</span>
      </div>
    </div>
  );
}

// A group with Mission mode: the plan, live progress, and steps that can be dropped.
function MissionVisual({ t }: { t: Content }) {
  const m = t.home.mission.panel;
  const [dropped, setDropped] = useState<number[]>([]);
  const toggle = (index: number) =>
    setDropped((list) =>
      list.includes(index) ? list.filter((i) => i !== index) : [...list, index],
    );
  return (
    <div className="ui ui-mission">
      <Window title={m.group}>
        <div className="ui-group-head">
          <div>
            <strong style={{ fontWeight: 600 }}>{m.group}</strong>
            <div className="ui-muted">{m.members}</div>
          </div>
          <span className="ui-stack">
            <AgentAvatar name="Claude Code" />
            <AgentAvatar name="Codex" />
            <AgentAvatar name="Gemini" />
          </span>
        </div>
        <div className="ui-plan">
          <div className="ui-plan-head">
            <span>
              <span className="ui-muted">{m.mission} · </span>
              <strong style={{ fontWeight: 600 }}>{m.goal}</strong>
            </span>
            <span className="ui-btn">
              <Square size={11} aria-hidden="true" style={{ marginRight: 6 }} />
              {m.stop}
            </span>
          </div>
          {m.steps.map((step, index) => {
            const isDropped = dropped.includes(index);
            const Icon =
              step.state === "done"
                ? CircleCheck
                : step.state === "now"
                  ? LoaderCircle
                  : CircleDashed;
            return (
              <div className="ui-step" data-state={step.state} key={step.text}>
                <Icon
                  className="ui-step-icon"
                  data-state={step.state}
                  size={16}
                  aria-hidden="true"
                />
                <span className={isDropped ? "ui-step-text ui-dropped" : "ui-step-text"}>
                  {step.text} <span className="ui-muted">· {step.who}</span>
                </span>
                {step.state === "next" ? (
                  <button
                    type="button"
                    className="ui-btn"
                    style={{ height: 24, padding: "0 6px", cursor: "pointer" }}
                    aria-label={`${m.drop}: ${step.text}`}
                    title={m.drop}
                    onClick={() => toggle(index)}
                  >
                    {isDropped ? (
                      <Undo2 size={12} aria-hidden="true" />
                    ) : (
                      <X size={12} aria-hidden="true" />
                    )}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </div>
        <div className="ui-msg">
          <AgentAvatar name="Gemini" />
          <div className="ui-bubble">{m.message}</div>
        </div>
      </Window>
    </div>
  );
}

// The phone app: the paired computer, an approval, usage and a scheduled MultiPost.
function PhoneVisual({ t }: { t: Content }) {
  const p = t.home.phone.panel;
  const [answer, setAnswer] = useState<"approve" | "deny" | null>(null);
  return (
    <div className="ui ui-phone" style={{ position: "relative" }}>
      <span className="ui-island" aria-hidden="true" />
      <div className="ui-phone-screen">
        <div className="ui-phone-head">
          <strong>{p.device}</strong>
          <span className="ui-row ui-muted" style={{ gap: 6, fontSize: 12 }}>
            <span className="ui-dot" aria-hidden="true" />
            {p.awake}
          </span>
        </div>
        <div className="ui-card">
          <div className="ui-card-title">
            <Terminal size={14} aria-hidden="true" />
            {p.approval}
          </div>
          <code className="ui-cmd">{p.command}</code>
          {answer ? (
            <span
              className={`ui-pill ${answer === "approve" ? "ui-pill--ok" : "ui-pill--warn"}`}
              role="status"
            >
              {answer === "approve" ? p.approve : p.deny}
            </span>
          ) : (
            <div className="ui-two">
              <button type="button" onClick={() => setAnswer("deny")}>
                {p.deny}
              </button>
              <button type="button" data-primary onClick={() => setAnswer("approve")}>
                {p.approve}
              </button>
            </div>
          )}
        </div>
        <div className="ui-card">
          <div className="ui-card-title">{p.usage}</div>
          <div className="ui-muted" style={{ marginBottom: 8 }}>
            {p.usageLine}
          </div>
          <span className="ui-bar">
            <i style={{ width: "31%" }} />
          </span>
        </div>
        <div className="ui-card">
          <div className="ui-card-title">{p.multipost}</div>
          <div className="ui-muted">{p.multipostLine}</div>
        </div>
        <div className="ui-card">
          <div className="ui-card-title">
            <AgentAvatar name="Gemini" />
            {p.chatTitle}
          </div>
          <div className="ui-muted">{p.chatLine}</div>
        </div>
      </div>
    </div>
  );
}

export function Features({ t, locale }: { t: Content; locale: Locale }) {
  const h = t.home;
  return (
    <section className="h-section" style={{ paddingTop: 0 }}>
      <div className="h-wrap">
        <Block
          id="agents"
          title={h.agents.title}
          body={h.agents.body}
          link={{ href: localeHref("/docs", locale), label: h.agents.link }}
          tone="sage"
        >
          <PickerVisual t={t} />
        </Block>
        <Block
          title={h.accounts.title}
          body={h.accounts.body}
          link={{ href: localeHref("/changelog", locale), label: h.accounts.link }}
          tone="clay"
        >
          <AccountsVisual t={t} />
        </Block>
        <GroupChat t={t} />
        <Block title={h.mission.title} body={h.mission.body} tone="mist">
          <MissionVisual t={t} />
        </Block>
        <Block
          id="phone"
          title={h.phone.title}
          body={h.phone.body}
          link={{ href: localeHref("/remote", locale), label: h.phone.link }}
          tone="stone"
        >
          <PhoneVisual t={t} />
        </Block>
      </div>
    </section>
  );
}
