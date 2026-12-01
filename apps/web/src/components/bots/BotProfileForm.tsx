// FILE: BotProfileForm.tsx
// Purpose: The one form that describes a DJL Bot: picture, name, what it does, soul, "Try
//          asking", AI and thinking, computer use and skills. Used by New bot, import review
//          and the bot settings page.
// Layer: UI component

import { BOT_SOUL_MAX_CHARS, BOT_STARTERS_MAX, type BotCreateInput } from "@djl/contracts";
import type { ReactNode } from "react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { validateBotDraft } from "~/bots/botLogic";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { AutomationModelPicker } from "~/routes/-automations.shared";

import { BotAvatarPicker } from "./BotAvatarPicker";
import { BotSkillsField } from "./BotSkillsField";
import { BotThinkingField, botHasThinkingControl } from "./BotThinkingField";

// Stable keys for the three "Try asking" slots, which are positions rather than items.
const STARTER_SLOT_KEYS = ["first", "second", "third"] as const;

function Field(props: {
  readonly label: string;
  readonly htmlFor?: string;
  readonly hint?: string;
  readonly error?: string | null;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.htmlFor} className="text-sm font-medium">
        {props.label}
      </label>
      {props.children}
      {props.error ? (
        <p className="text-destructive text-xs" role="alert">
          {props.error}
        </p>
      ) : props.hint ? (
        <p className="text-muted-foreground text-xs">{props.hint}</p>
      ) : null}
    </div>
  );
}

export function BotProfileForm(props: {
  readonly value: BotCreateInput;
  readonly onChange: (next: BotCreateInput) => void;
  readonly showSoul?: boolean;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const showSoul = props.showSoul ?? true;
  const ids = { name: useId(), description: useId(), soul: useId() };
  const errors = validateBotDraft(value);
  const displayName = value.name.trim() || t("bots.blank.defaultName");
  const set = (patch: Partial<BotCreateInput>) => onChange({ ...value, ...patch });
  // Filled questions, then one empty slot to type the next, up to the limit.
  const starters = [...value.starters, ""].slice(0, BOT_STARTERS_MAX);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end gap-4">
        <BotAvatarPicker value={value.avatar} onChange={(avatar) => set({ avatar })} />
        <div className="flex-1">
          <Field
            label={t("bots.form.name")}
            htmlFor={ids.name}
            error={
              errors.name === "required"
                ? t("bots.form.nameRequired")
                : errors.name === "tooLong"
                  ? t("bots.form.nameTooLong")
                  : null
            }
          >
            <Input
              id={ids.name}
              value={value.name}
              placeholder={t("bots.form.namePlaceholder")}
              onChange={(event) => set({ name: event.target.value })}
            />
          </Field>
        </div>
      </div>

      <Field label={t("bots.form.description")} htmlFor={ids.description}>
        <Input
          id={ids.description}
          value={value.description}
          maxLength={200}
          placeholder={t("bots.form.descriptionPlaceholder")}
          onChange={(event) => set({ description: event.target.value })}
        />
      </Field>

      {showSoul ? (
        <Field
          label={t("bots.form.soul")}
          htmlFor={ids.soul}
          hint={t("bots.form.soulHint", { name: displayName })}
          error={errors.soul ? t("bots.form.soulTooLong") : null}
        >
          <Textarea
            id={ids.soul}
            value={value.soul}
            rows={8}
            className="font-mono text-[13px]"
            onChange={(event) => set({ soul: event.target.value })}
          />
          <span className="text-muted-foreground self-end text-[11px] tabular-nums">
            {value.soul.length}/{BOT_SOUL_MAX_CHARS}
          </span>
        </Field>
      ) : null}

      <Field label={t("bots.form.starters")}>
        <div className="flex flex-col gap-2">
          {starters.map((starter, index) => (
            <Input
              key={STARTER_SLOT_KEYS[index]}
              value={starter}
              maxLength={200}
              aria-label={`${t("bots.form.starters")} ${index + 1}`}
              placeholder={t("bots.form.starterPlaceholder", { name: displayName })}
              onChange={(event) => {
                const next = [...starters];
                next[index] = event.target.value;
                set({ starters: next.filter((entry) => entry.trim().length > 0) });
              }}
            />
          ))}
        </div>
      </Field>

      <Field label={t("bots.form.ai")}>
        <AutomationModelPicker
          value={value.modelSelection}
          projectCwd={null}
          onChange={(modelSelection) =>
            set({ modelSelection: modelSelection as typeof value.modelSelection })
          }
        />
      </Field>

      {botHasThinkingControl(value.modelSelection) ? (
        <Field label={t("bots.form.thinking")} hint={t("bots.form.thinkingHint")}>
          <BotThinkingField
            value={value.modelSelection}
            onChange={(modelSelection) => set({ modelSelection })}
          />
        </Field>
      ) : null}

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t("bots.form.computer")}</span>
          <span className="text-muted-foreground text-xs">
            {t("bots.form.computerHint", { name: displayName })}
          </span>
        </div>
        <Switch
          aria-label={t("bots.form.computer")}
          checked={value.computerUse}
          onCheckedChange={(computerUse) => set({ computerUse })}
        />
      </div>

      <Field label={t("bots.form.skills")} hint={t("bots.form.skillsHint", { name: displayName })}>
        <BotSkillsField value={value.skills} onChange={(skills) => set({ skills })} />
      </Field>
    </div>
  );
}
