"use client";

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, Plus, Search, Star, Zap } from "lucide-react";
import type { Content } from "../content";
import { EffortSlider } from "./EffortSlider";
import { PROVIDER_ICON, type ProviderId } from "./providerIcons";
import "./model-panel.css";

// The composer's model panel from the DJL app (apps/web/src/components/chat/ComposerModelPanel.tsx):
// provider tabs with a gliding underline, search, subscription accounts, a model list with ⌘1–⌘9
// and stars, and the effort slider for the chosen model. Model names and effort ladders are the
// app's built-in ones (packages/contracts/src/model.ts); a real install lists what each CLI reports.

type ProviderData = {
  id: Exclude<ProviderId, "cloud">;
  name: string;
  models: readonly string[];
  effort?: { ids: readonly EffortId[]; recommended: EffortId; ultra?: EffortId };
  /** Models in this provider whose effort the app does not expose. */
  noEffort?: readonly string[];
  fast?: boolean;
  /** Subscription accounts are listed for Claude Code and Codex only. */
  accounts?: readonly AccountRow[];
};

type EffortId = "none" | "low" | "medium" | "high" | "xhigh" | "max" | "ultracode";
type AccountRow = { key: "main" | "work"; usageLeft: number | null; isDefault: boolean };

export const PROVIDERS: readonly ProviderData[] = [
  {
    id: "codex",
    name: "Codex",
    models: [
      "GPT-6 Astra",
      "GPT-5.5",
      "GPT-5.4",
      "GPT-5.4 Mini",
      "GPT-5.3 Codex",
      "GPT-5.3 Codex Spark",
      "GPT-5.2 Codex",
      "GPT-5.2",
    ],
    effort: { ids: ["low", "medium", "high", "xhigh"], recommended: "medium" },
    fast: true,
    accounts: [
      { key: "main", usageLeft: 63, isDefault: true },
      { key: "work", usageLeft: null, isDefault: false },
    ],
  },
  {
    id: "claude",
    name: "Claude Code",
    models: [
      "Claude Fable 5.1",
      "Claude Fable 5",
      "Claude Opus 4.8",
      "Claude Opus 4.7",
      "Claude Opus 4.6",
      "Claude Sonnet 5",
      "Claude Sonnet 4.6",
      "Claude Haiku 4.5",
    ],
    effort: {
      ids: ["low", "medium", "high", "xhigh", "max", "ultracode"],
      recommended: "high",
      ultra: "ultracode",
    },
    noEffort: ["Claude Haiku 4.5"],
    accounts: [
      { key: "main", usageLeft: 100, isDefault: false },
      { key: "work", usageLeft: 68, isDefault: true },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    models: [
      "Auto Gemini 3",
      "Gemini 3.1 Pro Preview",
      "Gemini 3 Flash Preview",
      "Gemini 2.5 Pro",
      "Gemini 2.5 Flash",
    ],
    effort: { ids: ["low", "high"], recommended: "high" },
  },
  { id: "opencode", name: "OpenCode", models: ["OpenAI GPT-5"] },
  {
    id: "cursor",
    name: "Cursor",
    models: ["Auto", "Composer 2", "Claude Opus 4.6", "GPT-5.3 Codex", "Gemini 3 Pro"],
  },
  {
    id: "grok",
    name: "Grok",
    models: ["Grok 4.6", "Grok 4.5", "Grok Build 0.1", "Grok 4.3"],
    effort: { ids: ["none", "low", "medium", "high"], recommended: "low" },
  },
];

export type ModelChoice = { provider: ProviderData["id"]; model: string; effort: string | null };

export function providerOf(id: ProviderData["id"]) {
  return PROVIDERS.find((provider) => provider.id === id)!;
}

/** The effort a model starts at: its provider's recommended level, or none. */
export function defaultEffort(provider: ProviderData["id"], model: string): string | null {
  const data = providerOf(provider);
  if (!data.effort || data.noEffort?.includes(model)) return null;
  return data.effort.recommended;
}

type Tab = "favorites" | ProviderData["id"];
type Row = { provider: ProviderData["id"]; model: string };

export function ModelPanel({
  t,
  choice,
  onChoose,
  onEffort,
  className,
}: {
  t: Content;
  choice: ModelChoice;
  onChoose: (provider: ProviderData["id"], model: string) => void;
  onEffort: (effort: string) => void;
  className?: string;
}) {
  const m = t.home.models;
  const [tab, setTab] = useState<Tab>(choice.provider);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [favorites, setFavorites] = useState<string[]>([
    "claude:Claude Fable 5.1",
    "codex:GPT-6 Astra",
  ]);
  const [fast, setFast] = useState(false);
  const [accounts, setAccounts] = useState(() =>
    Object.fromEntries(
      PROVIDERS.filter((p) => p.accounts).map((p) => [
        p.id,
        {
          selected: "main" as AccountRow["key"],
          defaultKey: p.accounts!.find((a) => a.isDefault)!.key,
        },
      ]),
    ),
  );

  const searching = query.trim().length > 0;
  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle) {
      return PROVIDERS.map((provider) => ({
        label: provider.name,
        rows: provider.models
          .filter((model) => `${provider.name} ${model}`.toLowerCase().includes(needle))
          .map((model) => ({ provider: provider.id, model })),
      })).filter((section) => section.rows.length > 0);
    }
    if (tab === "favorites") {
      return PROVIDERS.map((provider) => ({
        label: provider.name,
        rows: provider.models
          .filter((model) => favorites.includes(`${provider.id}:${model}`))
          .map((model) => ({ provider: provider.id, model })),
      })).filter((section) => section.rows.length > 0);
    }
    const provider = providerOf(tab);
    return [
      { label: null, rows: provider.models.map((model) => ({ provider: provider.id, model })) },
    ];
  }, [query, tab, favorites]);
  const rows: Row[] = sections.flatMap((section) => section.rows);

  const choose = (row: Row) => {
    onChoose(row.provider, row.model);
    setQuery("");
  };

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (rows.length ? (index + step + rows.length) % rows.length : -1));
    } else if (event.key === "Enter" && rows[active]) {
      choose(rows[active]);
    }
  };

  const current = providerOf(choice.provider);
  const ladder =
    current.effort && !current.noEffort?.includes(choice.model) ? current.effort : null;
  const accountProvider = !searching && tab !== "favorites" ? providerOf(tab) : null;
  const toggleFavorite = (key: string) =>
    setFavorites((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  const offsets = sections.map((_, i) =>
    sections.slice(0, i).reduce((count, section) => count + section.rows.length, 0),
  );
  return (
    <div className={className ? `mp ${className}` : "mp"}>
      <Tabs
        t={t}
        active={searching ? null : tab}
        onSelect={(next) => {
          setTab(next);
          setActive(-1);
        }}
      />

      <label className="mp-search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          value={query}
          placeholder={m.search}
          aria-label={m.search}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onSearchKey}
        />
      </label>

      {accountProvider?.accounts ? (
        <div className="mp-accounts">
          <div className="mp-accounts-head">
            <span>{m.account}</span>
            {accounts[accountProvider.id]!.selected !== accounts[accountProvider.id]!.defaultKey ? (
              <button
                type="button"
                className="mp-link"
                onClick={() =>
                  setAccounts((all) => ({
                    ...all,
                    [accountProvider.id]: {
                      ...all[accountProvider.id]!,
                      defaultKey: all[accountProvider.id]!.selected,
                    },
                  }))
                }
              >
                {m.useForNew}
              </button>
            ) : null}
          </div>
          {accountProvider.accounts.map((account) => {
            const state = accounts[accountProvider.id]!;
            const selected = state.selected === account.key;
            const signedOut = account.usageLeft === null;
            return (
              <button
                key={account.key}
                type="button"
                className="mp-account"
                aria-pressed={selected}
                disabled={signedOut}
                onClick={() =>
                  setAccounts((all) => ({
                    ...all,
                    [accountProvider.id]: { ...all[accountProvider.id]!, selected: account.key },
                  }))
                }
              >
                <span className="mp-check">
                  {selected ? <Check size={13} aria-hidden="true" /> : null}
                </span>
                <span className="mp-account-name">{m.accounts[account.key]}</span>
                {state.defaultKey === account.key ? (
                  <span className="mp-tag">{m.defaultTag}</span>
                ) : null}
                {signedOut ? (
                  <span className="mp-quiet">{m.signedOut}</span>
                ) : (
                  <>
                    <span className="mp-usage" aria-hidden="true">
                      <i style={{ width: `${account.usageLeft}%` }} />
                    </span>
                    <span className="mp-pct">{account.usageLeft}%</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mp-list" role="listbox" aria-label={m.button}>
        {sections.length === 0 ? (
          <p className="mp-empty">{searching ? m.noMatch : m.noFavorites}</p>
        ) : (
          sections.map((section, sectionIndex) => (
            <div key={section.label ?? "rows"}>
              {section.label ? <div className="mp-section">{section.label}</div> : null}
              {section.rows.map((row, rowIndex) => {
                const index = offsets[sectionIndex]! + rowIndex;
                const key = `${row.provider}:${row.model}`;
                const starred = favorites.includes(key);
                const selected = row.provider === choice.provider && row.model === choice.model;
                return (
                  <div
                    key={key}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    className="mp-row"
                    data-active={index === active || undefined}
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(row)}
                  >
                    <span className="mp-name">{row.model}</span>
                    {index < 9 ? <kbd className="mp-kbd">⌘{index + 1}</kbd> : null}
                    <button
                      type="button"
                      className="mp-star"
                      aria-pressed={starred}
                      aria-label={`${starred ? m.unstar : m.star}: ${row.model}`}
                      data-on={starred || undefined}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleFavorite(key);
                      }}
                    >
                      <Star size={13} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
                    </button>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {ladder ? (
        <div className="mp-foot">
          <EffortSlider
            key={`${choice.provider}:${choice.model}`}
            levels={ladder.ids.map((id) => ({ id, label: m.levels[id] }))}
            value={choice.effort ?? ladder.recommended}
            onChange={onEffort}
            recommended={ladder.recommended}
            {...(ladder.ultra ? { ultra: ladder.ultra } : {})}
            headerAction={
              current.fast ? (
                <button
                  type="button"
                  className="es-icon"
                  aria-pressed={fast}
                  aria-label={m.fastMode}
                  title={m.fastMode}
                  data-on={fast || undefined}
                  onClick={() => setFast((on) => !on)}
                >
                  <Zap size={14} aria-hidden="true" />
                </button>
              ) : null
            }
            strings={{
              effort: m.effort,
              faster: m.faster,
              smarter: m.smarter,
              recommended: m.recommended,
              help: m.help,
              note: ladder.ultra ? m.note : m.noteBasic,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function Tabs({
  t,
  active,
  onSelect,
}: {
  t: Content;
  active: Tab | null;
  onSelect: (tab: Tab) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // The underline glides to the active tab and hides while searching across providers.
  useLayoutEffect(() => {
    const button = active
      ? rowRef.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)
      : null;
    setIndicator(button ? { left: button.offsetLeft + 8, width: button.offsetWidth - 16 } : null);
  }, [active]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "favorites", label: t.home.models.favorites },
    ...PROVIDERS.map((provider) => ({ id: provider.id, label: provider.name })),
  ];
  return (
    <div className="mp-tabs">
      <div ref={rowRef} role="tablist" className="mp-tablist">
        {tabs.map((tab) => {
          const Icon = tab.id === "favorites" ? null : PROVIDER_ICON[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tab={tab.id}
              aria-selected={active === tab.id}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => onSelect(tab.id)}
            >
              {Icon ? (
                <Icon className="mp-tab-icon" data-provider={tab.id} />
              ) : (
                <Star size={15} aria-hidden="true" fill="currentColor" className="mp-fav-icon" />
              )}
            </button>
          );
        })}
        {indicator ? (
          <span
            aria-hidden="true"
            className="mp-underline"
            style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
          />
        ) : null}
      </div>
      <span className="mp-add" title={t.home.models.add} aria-hidden="true">
        <Plus size={16} />
      </span>
    </div>
  );
}
