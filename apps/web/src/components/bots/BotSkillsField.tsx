// FILE: BotSkillsField.tsx
// Purpose: Pick which of DJL's skills a buddy always knows about. Lists the skills catalog as rows
//          you tap to add or remove (chosen ones first, searchable when long), capped at
//          BOT_SKILLS_MAX.
// Layer: UI component

import { BOT_SKILLS_MAX, type ProviderSkillReference } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type BotSkillChoice, botSkillChoices } from "~/bots/botLogic";
import { CheckIcon, SearchIcon } from "~/lib/icons";
import { skillsCatalogQueryOptions } from "~/lib/providerDiscoveryReactQuery";
import { cn } from "~/lib/utils";

export function BotSkillsField(props: {
  readonly value: readonly ProviderSkillReference[];
  readonly onChange: (next: ProviderSkillReference[]) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const [query, setQuery] = useState("");
  const catalog = useQuery(skillsCatalogQueryOptions()).data?.skills ?? [];
  const choices = botSkillChoices(catalog);
  const selectedPaths = new Set(value.map((skill) => skill.path));
  const selectedNames = new Set(value.map((skill) => skill.name.toLowerCase()));
  const atCap = value.length >= BOT_SKILLS_MAX;

  const isSelected = (skill: { name: string; path: string }) =>
    selectedPaths.has(skill.path) || selectedNames.has(skill.name.toLowerCase());
  // A chosen skill always shows, even when it is not on this computer, so it can be removed.
  const listed: BotSkillChoice[] = [
    ...choices,
    ...value.filter(
      (skill) =>
        !choices.some(
          (choice) =>
            choice.path === skill.path || choice.name.toLowerCase() === skill.name.toLowerCase(),
        ),
    ),
  ];
  const rows = listed.toSorted(
    (left, right) => Number(isSelected(right)) - Number(isSelected(left)),
  );

  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">{t("bots.form.skillsEmpty")}</p>;
  }

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? rows.filter(
        (skill) =>
          skill.name.toLowerCase().includes(needle) ||
          (skill.description ?? "").toLowerCase().includes(needle),
      )
    : rows;
  const toggle = (skill: BotSkillChoice, selected: boolean) =>
    onChange(
      selected
        ? value.filter(
            (entry) =>
              entry.path !== skill.path && entry.name.toLowerCase() !== skill.name.toLowerCase(),
          )
        : [...value, { name: skill.name, path: skill.path }],
    );

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[color:var(--color-border-light)]">
      {rows.length > 6 ? (
        <label className="flex h-10 items-center gap-2 border-b border-[color:var(--color-border-light)] px-3">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("bots.form.skillsSearch")}
            placeholder={t("bots.form.skillsSearch")}
            style={{ fontFamily: "var(--font-ui-family)" }}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/70"
          />
          <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
            {value.length}/{BOT_SKILLS_MAX}
          </span>
        </label>
      ) : null}
      <ul className="buddy-scroll flex max-h-72 flex-col gap-0.5 overflow-y-auto p-1">
        {shown.map((skill) => {
          const selected = isSelected(skill);
          const blocked = !selected && atCap;
          return (
            <li key={skill.path}>
              <button
                type="button"
                role="switch"
                aria-checked={selected}
                aria-label={skill.name}
                disabled={blocked}
                onClick={() => toggle(skill, selected)}
                className="group/skill flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2 text-left outline-none transition-colors duration-150 hover:bg-[var(--dock-fill)] focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-foreground">
                    {skill.name}
                  </span>
                  {skill.description ? (
                    <span className="line-clamp-1 text-[12px] leading-[17px] text-muted-foreground">
                      {skill.description}
                    </span>
                  ) : null}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-200 ease-out group-active/skill:scale-90",
                    selected
                      ? "border-transparent bg-foreground text-background"
                      : "border-foreground/25 text-transparent group-hover/skill:border-foreground/45",
                  )}
                >
                  <CheckIcon className="size-3" />
                </span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 ? (
          <li className="px-3 py-3 text-[12.5px] text-muted-foreground">
            {t("bots.form.skillsNoMatch")}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
