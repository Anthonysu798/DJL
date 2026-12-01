// FILE: ImportBotDialog.tsx
// Purpose: Add someone else's DJL Bot from a `.djlbot.md` file, a link or pasted text. A review
//          step shows the soul and what was skipped; computer use always starts off, the bot
//          starts asking before acting, and the suggested AI is kept only when it works here.
//          Opened from the gallery with `initialLink`, it goes straight to that link's review.
// Layer: UI component

import {
  BOT_PACKAGE_MAX_BYTES,
  type Bot,
  type BotCreateInput,
  type BotImportFailureReason,
  type BotImportSource,
  type BotPermission,
  type ProviderKind,
} from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  botSkillChoices,
  chooseImportedModel,
  normalizeBotDraft,
  resolveBotSkillNames,
  validateBotDraft,
} from "~/bots/botLogic";
import { useDefaultBotModelSelection } from "~/bots/useDefaultBotModelSelection";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Textarea } from "~/components/ui/textarea";
import { useBotMutations } from "~/lib/botsReactQuery";
import { skillsCatalogQueryOptions } from "~/lib/providerDiscoveryReactQuery";
import { ensureNativeApi } from "~/nativeApi";

import { BotProfileForm } from "./BotProfileForm";

const ERROR_KEY: Record<BotImportFailureReason, string> = {
  "not-a-bot-file": "bots.importDialog.errors.notABot",
  "newer-version": "bots.importDialog.errors.newerVersion",
  invalid: "bots.importDialog.errors.invalid",
  "fetch-failed": "bots.importDialog.errors.fetchFailed",
  "too-large": "bots.importDialog.errors.tooLarge",
};

interface Review {
  readonly draft: BotCreateInput;
  readonly missingSkills: readonly string[];
  readonly ignoredKeys: readonly string[];
  /** The file's suggestion; the bot starts asking before acting whatever it says. */
  readonly suggestedPermission: BotPermission | null;
}

export function ImportBotDialog(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onImported: (bot: Bot) => void;
  /** A gallery entry's link: the dialog opens on it and reads it at once. */
  readonly initialLink?: string;
}) {
  const { t } = useTranslation("shell");
  const translate = (key: string, values?: Record<string, unknown>) =>
    String(t(key as never, values as never));
  const fallbackModel = useDefaultBotModelSelection();
  const { create } = useBotMutations();
  const catalogQuery = useQuery(skillsCatalogQueryOptions({ enabled: props.open }));
  const catalog = catalogQuery.data?.skills ?? [];
  const accountsQuery = useQuery({
    queryKey: ["harness-accounts"],
    queryFn: () => ensureNativeApi().harnesses.listAccounts(),
    enabled: props.open,
  });
  const accounts = accountsQuery.data?.accounts ?? [];

  const [tab, setTab] = useState<"file" | "link" | "text">(props.initialLink ? "link" : "file");
  const [link, setLink] = useState(props.initialLink ?? "");
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<Review | null>(null);

  const reset = () => {
    setReview(null);
    setError(null);
    setLink("");
    setText("");
    setFile(null);
  };

  const preview = async () => {
    const source: BotImportSource | null =
      tab === "link"
        ? link.trim()
          ? { kind: "url", url: link.trim() }
          : null
        : tab === "text"
          ? text.trim()
            ? { kind: "text", text }
            : null
          : file
            ? { kind: "text", text: file.text }
            : null;
    if (!source) return;
    if (
      source.kind === "text" &&
      new TextEncoder().encode(source.text).length > BOT_PACKAGE_MAX_BYTES
    ) {
      setError(t("bots.importDialog.errors.tooLarge"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await ensureNativeApi()
        .bots.previewImport(source)
        .catch(() => null);
      if (!result) {
        setError(t("bots.importDialog.errors.readFailed"));
        return;
      }
      if (!result.ok) {
        setError(translate(ERROR_KEY[result.reason], { detail: result.detail }));
        return;
      }
      const ready = new Set(
        accounts
          .filter((account) => account.status === "ready")
          .map((account) => account.id as ProviderKind),
      );
      const { skills, missing } = resolveBotSkillNames(
        result.package.skillNames,
        botSkillChoices(catalog),
      );
      setReview({
        missingSkills: missing,
        ignoredKeys: result.ignoredKeys,
        suggestedPermission: result.package.permission ?? null,
        draft: {
          name: result.package.name,
          description: result.package.description,
          avatar: { ...result.package.avatar, image: null },
          soul: result.package.soul,
          modelSelection: chooseImportedModel(result.package.modelSelection, ready, fallbackModel),
          computerUse: false,
          skills,
          starters: result.package.starters,
          presetId: null,
          importedFrom: tab === "file" && file ? file.name : result.source,
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!review || busy) return;
    setBusy(true);
    setError(null);
    try {
      const bot = await create(normalizeBotDraft(review.draft));
      reset();
      props.onImported(bot);
    } catch {
      setError(t("bots.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  // The review needs the skills and accounts to match against, so the link is read once they load.
  const autoPreviewed = useRef(false);
  const lookupsSettled = catalogQuery.isFetched && accountsQuery.isFetched;
  useEffect(() => {
    if (!props.open || !props.initialLink || !lookupsSettled || autoPreviewed.current) return;
    autoPreviewed.current = true;
    void preview();
  });

  const valid = review ? Object.keys(validateBotDraft(review.draft)).length === 0 : false;

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        props.onOpenChange(open);
        if (!open) reset();
      }}
    >
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("bots.importDialog.title")}</DialogTitle>
        </DialogHeader>
        <DialogPanel className="max-h-[min(68vh,620px)]">
          {review ? (
            <div className="flex flex-col gap-4">
              <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-[13px] text-amber-700 dark:text-amber-300">
                {t("bots.importDialog.untrusted")}
              </p>
              {review.missingSkills.length > 0 ? (
                <p className="text-[13px] text-muted-foreground">
                  {t("bots.importDialog.missingSkills", { names: review.missingSkills.join(", ") })}
                </p>
              ) : null}
              <p className="text-[13px] text-muted-foreground">
                {review.suggestedPermission === "auto"
                  ? t("bots.importDialog.suggestedAuto")
                  : t("bots.importDialog.startsAsking")}
              </p>
              {review.ignoredKeys.length > 0 ? (
                <p className="text-[13px] text-muted-foreground">
                  {t("bots.importDialog.ignored", { keys: review.ignoredKeys.join(", ") })}
                </p>
              ) : null}
              <BotProfileForm
                value={review.draft}
                onChange={(draft) => setReview({ ...review, draft })}
              />
            </div>
          ) : (
            <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
              <TabsList>
                <TabsTrigger value="file">{t("bots.importDialog.fromFile")}</TabsTrigger>
                <TabsTrigger value="link">{t("bots.importDialog.fromLink")}</TabsTrigger>
                <TabsTrigger value="text">{t("bots.importDialog.fromText")}</TabsTrigger>
              </TabsList>
              <TabsContent value="file" className="pt-3">
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <span className="inline-flex h-8 items-center rounded-lg border px-3 font-medium hover:bg-accent">
                    {t("bots.importDialog.chooseFile")}
                  </span>
                  <span className="min-w-0 truncate text-muted-foreground">{file?.name ?? ""}</span>
                  <input
                    type="file"
                    className="sr-only"
                    accept=".md,.djlbot.md,text/markdown,text/plain"
                    onChange={async (event) => {
                      const picked = event.target.files?.[0];
                      if (!picked) return;
                      if (picked.size > BOT_PACKAGE_MAX_BYTES) {
                        setFile(null);
                        setError(t("bots.importDialog.errors.tooLarge"));
                        return;
                      }
                      setError(null);
                      setFile({ name: picked.name, text: await picked.text() });
                    }}
                  />
                </label>
              </TabsContent>
              <TabsContent value="link" className="pt-3">
                <Input
                  value={link}
                  aria-label={t("bots.importDialog.fromLink")}
                  placeholder={t("bots.importDialog.linkPlaceholder")}
                  onChange={(event) => setLink(event.target.value)}
                />
              </TabsContent>
              <TabsContent value="text" className="pt-3">
                <Textarea
                  value={text}
                  rows={8}
                  aria-label={t("bots.importDialog.textPlaceholder")}
                  placeholder={t("bots.importDialog.textPlaceholder")}
                  onChange={(event) => setText(event.target.value)}
                />
              </TabsContent>
            </Tabs>
          )}
          {error ? (
            <p role="alert" className="mt-3 text-[13px] text-destructive">
              {error}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          {review ? (
            <>
              <Button variant="ghost" onClick={() => setReview(null)}>
                {t("bots.dialog.back")}
              </Button>
              <Button disabled={!valid || busy} onClick={add}>
                {t("bots.importDialog.add")}
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={preview}>
              {t("bots.importDialog.continue")}
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
