// FILE: BotProfileForm.tsx
// Purpose: The one form that describes a DJL Buddy: picture, name, what it does, soul, "Try
//          asking", AI and thinking, computer use and skills. Used by New buddy, import review
//          and the buddy settings page. Fields share one quiet field style; the soul reads as a
//          document, the questions as replies.
// Layer: UI component

import { BOT_SOUL_MAX_CHARS, BOT_STARTERS_MAX, type BotCreateInput } from "@djl/contracts";
import type { ReactNode } from "react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { validateBotDraft } from "~/bots/botLogic";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { SteerIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { AutomationModelPicker } from "~/routes/-automations.shared";

import { BotAvatarPicker } from "./BotAvatarPicker";
import { BotSkillsField } from "./BotSkillsField";
import { BotThinkingField, botHasThinkingControl, useBotRuntimeModel } from "./BotThinkingField";

// Stable keys for the three "Try asking" slots, which are positions rather than items.
const STARTER_SLOT_KEYS = ["first", "second", "third"] as const;

/** The quiet frame every Buddies field shares: a hairline that firms up on hover and focus. */
export const BUDDY_FIELD_CLASS_NAME =
  "min-h-10 rounded-[10px] border-[color:var(--color-border-light)] bg-transparent transition-[border-color,box-shadow] duration-150 hover:border-[color:var(--color-border)] has-focus-visible:border-foreground/35 has-focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--foreground)_7%,transparent)] dark:bg-transparent [&_input]:text-[13px] [&_textarea]:text-[13px]";

function Field(props: {
  readonly label: string;
  readonly htmlFor?: string;
  readonly hint?: string;
  readonly error?: string | null;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={props.htmlFor} className="text-[13px] font-medium text-foreground">
          {props.label}
        </label>
        {props.aside}
      </div>
      {props.children}
      {props.error ? (
        <p className="text-[12px] text-destructive" role="alert">
          {props.error}
        </p>
      ) : props.hint ? (
        <p className="text-[12px] leading-[17px] text-muted-foreground">{props.hint}</p>
      ) : null}
    </div>
  );
}

export function BotProfileForm(props: {
  readonly value: BotCreateInput;
  readonly onChange: (next: BotCreateInput) => void;
  readonly showSoul?: boolean;
  /** The picture is chosen elsewhere on the screen (the Buddy studio panel). */
  readonly hideAvatar?: boolean;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const showSoul = props.showSoul ?? true;
  const ids = { name: useId(), description: useId(), soul: useId() };
  const errors = validateBotDraft(value);
  const displayName = value.name.trim() || t("bots.blank.defaultName");
  const runtimeModel = useBotRuntimeModel(value.modelSelection);
  const set = (patch: Partial<BotCreateInput>) => onChange({ ...value, ...patch });
  // Filled questions, then one empty slot to type the next, up to the limit.
  const starters = [...value.starters, ""].slice(0, BOT_STARTERS_MAX);
  const soulNearLimit = value.soul.length > BOT_SOUL_MAX_CHARS * 0.9;

  const nameField = (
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
        className={BUDDY_FIELD_CLASS_NAME}
        placeholder={t("bots.form.namePlaceholder")}
        onChange={(event) => set({ name: event.target.value })}
      />
    </Field>
  );

  return (
    <div className="flex flex-col gap-6">
      {props.hideAvatar ? (
        nameField
      ) : (
        <div className="flex items-end gap-4">
          <BotAvatarPicker value={value.avatar} onChange={(avatar) => set({ avatar })} />
          <div className="flex-1">{nameField}</div>
        </div>
      )}

      <Field label={t("bots.form.description")} htmlFor={ids.description}>
        <Input
          id={ids.description}
          value={value.description}
          maxLength={200}
          className={BUDDY_FIELD_CLASS_NAME}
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
          aside={
            <span
              className={cn(
                "text-[11.5px] tabular-nums",
                soulNearLimit ? "text-foreground" : "text-muted-foreground/80",
              )}
            >
              {value.soul.length.toLocaleString()}/{BOT_SOUL_MAX_CHARS.toLocaleString()}
            </span>
          }
        >
          <Textarea
            id={ids.soul}
            value={value.soul}
            rows={9}
            className={cn(
              BUDDY_FIELD_CLASS_NAME,
              "bg-[var(--dock-fill)]/40 dark:bg-[var(--dock-fill)]/40 [&_textarea]:max-h-[22rem] [&_textarea]:px-3.5 [&_textarea]:py-3 [&_textarea]:leading-[22px]",
            )}
            onChange={(event) => set({ soul: event.target.value })}
          />
        </Field>
      ) : null}

      <Field label={t("bots.form.starters")}>
        <div className="flex flex-col gap-1.5">
          {starters.map((starter, index) => (
            <div key={STARTER_SLOT_KEYS[index]} className="relative">
              <SteerIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 z-[1] size-3.5 -translate-y-1/2 text-muted-foreground/70"
              />
              <Input
                value={starter}
                maxLength={200}
                aria-label={`${t("bots.form.starters")} ${index + 1}`}
                placeholder={t("bots.form.starterPlaceholder", { name: displayName })}
                className={cn(BUDDY_FIELD_CLASS_NAME, "[&_input]:pl-9")}
                onChange={(event) => {
                  const next = [...starters];
                  next[index] = event.target.value;
                  set({ starters: next.filter((entry) => entry.trim().length > 0) });
                }}
              />
            </div>
          ))}
        </div>
      </Field>

      <Field label={t("bots.form.ai")}>
        <div className="flex min-h-10 items-center rounded-[10px] border border-[color:var(--color-border-light)] px-1 transition-colors duration-150 hover:border-[color:var(--color-border)]">
          <AutomationModelPicker
            value={value.modelSelection}
            projectCwd={null}
            onChange={(modelSelection) =>
              set({ modelSelection: modelSelection as typeof value.modelSelection })
            }
          />
        </div>
      </Field>

      {botHasThinkingControl(value.modelSelection, runtimeModel) ? (
        <Field label={t("bots.form.thinking")} hint={t("bots.form.thinkingHint")}>
          <BotThinkingField
            value={value.modelSelection}
            runtimeModel={runtimeModel}
            onChange={(modelSelection) => set({ modelSelection })}
          />
        </Field>
      ) : null}

      <div className="flex items-center justify-between gap-4 rounded-[10px] border border-[color:var(--color-border-light)] px-3.5 py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] font-medium">{t("bots.form.computer")}</span>
          <span className="text-[12px] leading-[17px] text-muted-foreground">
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
