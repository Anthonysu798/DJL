// FILE: BotSkillsField.tsx
// Purpose: Pick which of DJL's skills a bot always knows about. Lists the skills catalog with a
//          switch per skill (selected ones first), capped at BOT_SKILLS_MAX.
// Layer: UI component

import { BOT_SKILLS_MAX, type ProviderSkillReference } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { Switch } from "~/components/ui/switch";
import { type BotSkillChoice, botSkillChoices } from "~/bots/botLogic";
import { skillsCatalogQueryOptions } from "~/lib/providerDiscoveryReactQuery";

export function BotSkillsField(props: {
  readonly value: readonly ProviderSkillReference[];
  readonly onChange: (next: ProviderSkillReference[]) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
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

  return (
    <ul className="flex max-h-72 flex-col divide-y divide-border overflow-y-auto rounded-xl border">
      {rows.map((skill) => {
        const selected = isSelected(skill);
        return (
          <li key={skill.path} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{skill.name}</div>
              {skill.description ? (
                <div className="text-muted-foreground line-clamp-1 text-xs">
                  {skill.description}
                </div>
              ) : null}
            </div>
            <Switch
              aria-label={skill.name}
              checked={selected}
              disabled={!selected && atCap}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...value, { name: skill.name, path: skill.path }]
                    : value.filter(
                        (entry) =>
                          entry.path !== skill.path &&
                          entry.name.toLowerCase() !== skill.name.toLowerCase(),
                      ),
                )
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
