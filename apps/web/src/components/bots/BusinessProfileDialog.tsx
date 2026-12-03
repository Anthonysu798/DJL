// FILE: BusinessProfileDialog.tsx
// Purpose: The owner's business profile (site, what the business does, products, customers,
//          competitors, tone, anything else), shared by every bot. Saving it rewrites every bot's
//          instructions, so no bot has to ask for these again.
// Layer: UI component

import {
  BUSINESS_PROFILE_FIELD_MAX,
  BUSINESS_PROFILE_FIELDS,
  BUSINESS_PROFILE_NOTES_MAX,
  BUSINESS_PROFILE_SITE_MAX,
  type BusinessProfile,
} from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { toastManager } from "~/components/ui/toast";
import { businessProfileQueryOptions, useSaveBusinessProfile } from "~/lib/botsReactQuery";

type Field = (typeof BUSINESS_PROFILE_FIELDS)[number];
type Draft = Record<Field, string>;

const MAX: Record<Field, number> = {
  site: BUSINESS_PROFILE_SITE_MAX,
  business: BUSINESS_PROFILE_FIELD_MAX,
  products: BUSINESS_PROFILE_FIELD_MAX,
  customers: BUSINESS_PROFILE_FIELD_MAX,
  competitors: BUSINESS_PROFILE_FIELD_MAX,
  tone: BUSINESS_PROFILE_FIELD_MAX,
  notes: BUSINESS_PROFILE_NOTES_MAX,
};

const toDraft = (profile: BusinessProfile): Draft =>
  Object.fromEntries(
    BUSINESS_PROFILE_FIELDS.map((field) => [field, profile[field] ?? ""]),
  ) as Draft;

// Empty fields are left out, so clearing a field clears it for every bot.
const toProfile = (draft: Draft): BusinessProfile =>
  Object.fromEntries(
    BUSINESS_PROFILE_FIELDS.flatMap((field) => {
      const value = draft[field].trim();
      return value ? [[field, value]] : [];
    }),
  );

/** True when nothing in the profile is filled in. */
export function isBusinessProfileEmpty(profile: BusinessProfile): boolean {
  return BUSINESS_PROFILE_FIELDS.every((field) => !profile[field]?.trim());
}

export function BusinessProfileDialog(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const profile = useQuery(businessProfileQueryOptions());
  const save = useSaveBusinessProfile();
  const idPrefix = useId();
  // The form starts from the saved profile once; a later refetch never replaces what is typed.
  const [draft, setDraft] = useState<Draft | null>(null);
  if (draft === null && profile.data) setDraft(toDraft(profile.data));
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const submit = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setFailure(null);
    try {
      await save(toProfile(draft));
      toastManager.add({ type: "success", title: t("bots.business.saved") });
      props.onOpenChange(false);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-1 px-5 pt-5 pr-12 pb-3">
          <DialogTitle className="text-[15px] font-medium tracking-[-0.01em]">
            {t("bots.business.title")}
          </DialogTitle>
          <DialogDescription className="text-[13px]">{t("bots.business.intro")}</DialogDescription>
        </DialogHeader>
        <DialogPanel className="flex max-h-[min(68vh,620px)] flex-col gap-4 px-5 pt-1 pb-4">
          {profile.isError && !draft ? (
            <p role="alert" className="text-[13px] text-destructive">
              {t("bots.business.loadFailed")}
            </p>
          ) : null}
          {BUSINESS_PROFILE_FIELDS.map((field) => {
            const id = `${idPrefix}-${field}`;
            const value = draft?.[field] ?? "";
            const onChange = (next: string) =>
              setDraft((current) => current && { ...current, [field]: next });
            return (
              <div key={field} className="flex flex-col gap-1.5">
                <label htmlFor={id} className="text-sm font-medium">
                  {t(`bots.business.${field}`)}
                </label>
                {field === "site" ? (
                  <Input
                    id={id}
                    type="url"
                    value={value}
                    maxLength={MAX[field]}
                    disabled={!draft}
                    onChange={(event) => onChange(event.target.value)}
                  />
                ) : (
                  <Textarea
                    id={id}
                    value={value}
                    rows={field === "notes" ? 3 : 2}
                    maxLength={MAX[field]}
                    disabled={!draft}
                    onChange={(event) => onChange(event.target.value)}
                  />
                )}
              </div>
            );
          })}
        </DialogPanel>
        <DialogFooter className="flex-wrap px-5 pb-5">
          {failure !== null ? (
            <p role="alert" className="mr-auto self-center text-[13px] text-destructive">
              {t("bots.business.failed")}
              {failure ? <span className="block text-muted-foreground">{failure}</span> : null}
            </p>
          ) : null}
          <Button variant="ghost" onClick={() => props.onOpenChange(false)}>
            {t("bots.business.cancel")}
          </Button>
          <Button disabled={!draft || saving} onClick={submit}>
            {t("bots.business.save")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
