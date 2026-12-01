// FILE: BotDetailsPane.tsx
// Purpose: A DJL Bot's details in its chat's right dock (spec D4): who it is, its soul and
//          memory, AI and thinking, Ask before acting, where it runs, its apps, voice, routines,
//          the files it made, and Share, Duplicate and Delete. Each control saves on its own.
// Layer: UI component
// Depends on: bots.update / readHome / listOutputs, servers.list, plugins.getSnapshot, shell.

import {
  type Bot,
  type BotId,
  type BotOutputFile,
  type BotUpdateInput,
  findPluginCatalogEntry,
  type ProjectId,
  type ServerId,
  type ThreadId,
} from "@djl/contracts";
import { isOpenableDocumentPath } from "@djl/shared/openableFiles";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { isBotCallAvailable, useBotCallStore } from "~/bots/botCallStore";
import { useBotDetailsStore } from "~/bots/botDetailsStore";
import { botPresenceLabelKey } from "~/bots/botPresence";
import { useBotPresence } from "~/bots/useBotPresence";
import { FileEntryIcon } from "~/components/chat/FileEntryIcon";
import { formatBytes } from "~/components/settings/servers/serverPanelModel";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { useSelectedLocale } from "~/i18n/intl";
import {
  botHomeQueryOptions,
  botOutputsQueryOptions,
  botsListQueryOptions,
  useBotMutations,
} from "~/lib/botsReactQuery";
import { ExternalLinkIcon, FolderOpenIcon, PhoneIcon } from "~/lib/icons";
import { pluginsSnapshotQueryOptions } from "~/lib/pluginsReactQuery";
import { formatRelativeTime } from "~/lib/relativeTime";
import { serversQueryOptions } from "~/lib/serversReactQuery";
import { cn } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { AutomationModelPicker } from "~/routes/-automations.shared";

import { BotPresenceAvatar } from "./BotPresenceAvatar";
import { DeleteBotDialog, useDuplicateBot } from "./BotMenu";
import { BotThinkingField, botHasThinkingControl } from "./BotThinkingField";
import { ShareBotDialog } from "./ShareBotDialog";

// "Runs on" choices that are not a server. Server ids never take this shape.
const RUNS_ON_THIS = "@this-computer";
const RUNS_ON_OFF = "@off";

type SectionKey = "permission" | "runsOn" | "ai" | "apps" | "voice";

const LABEL_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";
const ROW_TITLE_CLASS_NAME = "text-[13px] leading-5 text-foreground";
const HINT_CLASS_NAME = "text-[12px] leading-[17px] text-muted-foreground";

/** Where the bot works, from the two fields that store it. */
function botRunsOnValue(bot: Pick<Bot, "computerUse" | "serverId">): string {
  if (bot.serverId !== null) return bot.serverId;
  return bot.computerUse ? RUNS_ON_THIS : RUNS_ON_OFF;
}

/**
 * The update a "Runs on" choice makes. A server is the bot's computer, so it does not also get
 * this computer's screen; Off turns screen control off and runs nothing elsewhere.
 */
function botRunsOnPatch(value: string): Pick<BotUpdateInput, "computerUse" | "serverId"> {
  if (value === RUNS_ON_THIS) return { computerUse: true, serverId: null };
  if (value === RUNS_ON_OFF) return { computerUse: false, serverId: null };
  return { serverId: value as ServerId, computerUse: false };
}

function Section(props: {
  /** Left out when the one control in the section already says it. */
  readonly label?: string;
  readonly error?: string | null;
  readonly children?: ReactNode;
  readonly sectionRef?: Ref<HTMLElement>;
}) {
  return (
    <section ref={props.sectionRef} className="flex scroll-mt-4 flex-col gap-3">
      {props.label ? <h3 className={LABEL_CLASS_NAME}>{props.label}</h3> : null}
      {props.children}
      {props.error ? (
        <p role="alert" className="text-[12px] leading-4 text-destructive">
          {props.error}
        </p>
      ) : null}
    </section>
  );
}

function SwitchRow(props: {
  readonly title: string;
  readonly hint?: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={ROW_TITLE_CLASS_NAME}>{props.title}</span>
        {props.hint ? <span className={HINT_CLASS_NAME}>{props.hint}</span> : null}
      </div>
      <Switch
        aria-label={props.title}
        checked={props.checked}
        onCheckedChange={props.onChange}
        className="mt-0.5 data-checked:bg-[var(--bot-color)]"
      />
    </div>
  );
}

/** A quiet tinted card for the soul (warm) or the memory (cool), mixed from the bot's color. */
function TintCard(props: {
  readonly title: string;
  readonly preview: string;
  readonly tint: "warm" | "cool";
  readonly onOpen: () => void;
}) {
  const second = props.tint === "warm" ? "#f59e0b" : "#38bdf8";
  return (
    <button
      type="button"
      onClick={props.onOpen}
      className="group flex min-h-[112px] min-w-0 flex-col gap-1.5 rounded-[14px] border border-[color:var(--color-border-light)] p-3.5 text-left transition-[border-color] duration-150 ease-out hover:border-[color:var(--color-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 motion-reduce:transition-none"
      style={{
        backgroundImage: `linear-gradient(150deg, color-mix(in srgb, var(--bot-color) 11%, transparent), color-mix(in srgb, ${second} 7%, transparent))`,
      }}
    >
      <span className="text-[13px] leading-5 font-semibold text-foreground">{props.title}</span>
      <span className="line-clamp-3 text-[12px] leading-[17px] text-muted-foreground">
        {props.preview}
      </span>
    </button>
  );
}

function firstLines(text: string, count: number): string {
  return text
    .split("\n")
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .filter((line) => line.length > 0)
    .slice(0, count)
    .join(" · ");
}

function LibraryRow(props: { readonly file: BotOutputFile; readonly homePath: string }) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const { file } = props;
  const fullPath = `${props.homePath}/outputs/${file.relativePath}`;
  const shell = () => readNativeApi()?.shell;
  return (
    <li className="group flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-[var(--color-background-button-secondary-hover)] motion-reduce:transition-none">
      <FileEntryIcon pathValue={file.name} kind="file" mimeType={null} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] leading-5 text-foreground" title={file.relativePath}>
          {file.name}
        </span>
        <span className="text-[11px] leading-4 text-muted-foreground tabular-nums">
          {formatBytes(file.size)} · {formatRelativeTime(file.modifiedAt, locale)}
        </span>
      </div>
      {/* A bot wrote these files: only a document, image or media file is handed to the
          system to open. Anything else is reachable through its folder. */}
      {isOpenableDocumentPath(file.name) ? (
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={t("bots.details.openFile", { name: file.name })}
          title={t("bots.details.openFile", { name: file.name })}
          onClick={() => void shell()?.openPath?.(fullPath)}
        >
          <ExternalLinkIcon />
        </Button>
      ) : null}
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={t("bots.details.showInFolder", { name: file.name })}
        title={t("bots.details.showInFolder", { name: file.name })}
        onClick={() => void shell()?.showInFolder(fullPath)}
      >
        <FolderOpenIcon />
      </Button>
    </li>
  );
}

function BotDetails(props: { readonly bot: Bot; readonly threadId: ThreadId }) {
  const { t } = useTranslation("shell");
  const { bot } = props;
  const navigate = useNavigate();
  const openBotChat = useOpenBotChat();
  const duplicate = useDuplicateBot();
  const { update } = useBotMutations();
  const presence = useBotPresence(bot);
  const canCall = isBotCallAvailable(useProviderStatusesForLocalConfig());
  const homeQuery = useQuery(botHomeQueryOptions(bot.id));
  const outputsQuery = useQuery(botOutputsQueryOptions(bot.id));
  const serversQuery = useQuery(serversQueryOptions());
  const pluginsQuery = useQuery(pluginsSnapshotQueryOptions());
  const [failed, setFailed] = useState<SectionKey | null>(null);
  const [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rate, setRate] = useState(bot.voice.rate);
  useEffect(() => setRate(bot.voice.rate), [bot.voice.rate]);

  // The header's AI pill asks for the AI section; scroll to it once the pane shows.
  const aiRef = useRef<HTMLElement>(null);
  const focus = useBotDetailsStore((state) => state.focus);
  useEffect(() => {
    if (focus !== "ai") return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    aiRef.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
    useBotDetailsStore.getState().clearFocus();
  }, [focus]);

  const save = async (section: SectionKey, patch: Omit<BotUpdateInput, "botId">) => {
    try {
      await update({ botId: bot.id, ...patch });
      setFailed((current) => (current === section ? null : current));
    } catch {
      setFailed(section);
    }
  };
  const errorFor = (section: SectionKey) => (failed === section ? t("bots.saveFailed") : null);
  const openSettings = () => void navigate({ to: "/bots/$botId", params: { botId: bot.id } });

  const servers = serversQuery.data?.servers ?? [];
  const snapshot = pluginsQuery.data;
  const apps = (snapshot?.installed ?? [])
    .filter((plugin) => plugin.enabled)
    .map((plugin) => ({
      id: plugin.pluginId,
      name:
        (snapshot && findPluginCatalogEntry(snapshot, plugin.pluginId)?.displayName) ??
        plugin.pluginId,
    }));
  const appChecked = (id: string) => bot.appIds === null || bot.appIds.includes(id);
  const toggleApp = (id: string, checked: boolean) => {
    const current = bot.appIds ?? apps.map((app) => app.id);
    const next = checked
      ? [...current.filter((entry) => entry !== id), id]
      : current.filter((entry) => entry !== id);
    void save("apps", { appIds: next });
  };

  const runsOn = botRunsOnValue(bot);
  const runsOnLabel =
    runsOn === RUNS_ON_THIS
      ? t("bots.details.thisComputer")
      : runsOn === RUNS_ON_OFF
        ? t("bots.details.off")
        : (servers.find((server) => server.id === runsOn)?.name ?? runsOn);
  const runsOnHint =
    runsOn === RUNS_ON_THIS
      ? t("bots.form.computerHint", { name: bot.name })
      : runsOn === RUNS_ON_OFF
        ? t("bots.details.runsOnOffHint", { name: bot.name })
        : t("bots.details.runsOnServerHint", { name: bot.name });

  const commitRate = () => {
    if (rate !== bot.voice.rate) void save("voice", { voice: { ...bot.voice, rate } });
  };

  const soul = homeQuery.data ? firstLines(homeQuery.data.soul, 3) : "";
  const memory = homeQuery.data ? firstLines(homeQuery.data.memory, 3) : "";
  const outputs = outputsQuery.data?.files ?? [];

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-y-auto overscroll-contain"
      style={{ "--bot-color": bot.avatar.color } as CSSProperties}
    >
      <div className="flex flex-col gap-7 px-5 pt-7 pb-5">
        {/* Who the bot is, and the two ways to reach it. */}
        <header className="flex flex-col items-center gap-3 text-center">
          <BotPresenceAvatar avatar={bot.avatar} presence={presence} size="xl" />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-[17px] leading-6 font-semibold tracking-[-0.01em] text-foreground">
              {bot.name}
            </h2>
            {bot.description ? (
              <p className="line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">
                {bot.description}
              </p>
            ) : null}
            <p className="text-[12px] leading-4 text-muted-foreground/80">
              {t(botPresenceLabelKey(presence) as never)}
            </p>
          </div>
          <div className="flex w-full max-w-[16rem] items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1"
              onClick={() => void openBotChat(bot)}
            >
              {t("bots.chat")}
            </Button>
            {canCall ? (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 gap-1.5"
                onClick={() => useBotCallStore.getState().open(props.threadId)}
              >
                <PhoneIcon aria-hidden="true" className="size-3.5" />
                {t("bots.call")}
              </Button>
            ) : null}
          </div>
        </header>

        <div className="grid grid-cols-2 gap-2.5">
          <TintCard
            title={t("bots.form.soul")}
            preview={soul || t("bots.details.soulEmpty")}
            tint="warm"
            onOpen={openSettings}
          />
          {/* Task C2 opens a memory sheet here; until then the settings page holds memory. */}
          <TintCard
            title={t("bots.settingsPage.memory")}
            preview={memory || t("bots.details.memoryEmpty")}
            tint="cool"
            onOpen={openSettings}
          />
        </div>

        <Section label={t("bots.form.ai")} error={errorFor("ai")} sectionRef={aiRef}>
          <AutomationModelPicker
            value={bot.modelSelection}
            projectCwd={null}
            onChange={(modelSelection) =>
              void save("ai", { modelSelection: modelSelection as Bot["modelSelection"] })
            }
          />
          {botHasThinkingControl(bot.modelSelection) ? (
            <div className="flex flex-col gap-2">
              <span className={ROW_TITLE_CLASS_NAME}>{t("bots.form.thinking")}</span>
              <BotThinkingField
                value={bot.modelSelection}
                onChange={(modelSelection) => void save("ai", { modelSelection })}
              />
            </div>
          ) : null}
        </Section>

        <Section error={errorFor("permission")}>
          <SwitchRow
            title={t("bots.details.askBeforeActing")}
            hint={t("bots.details.askBeforeActingHint", { name: bot.name })}
            checked={bot.permission === "ask"}
            onChange={(checked) =>
              void save("permission", { permission: checked ? "ask" : "auto" })
            }
          />
        </Section>

        <Section label={t("bots.details.runsOn")} error={errorFor("runsOn")}>
          <Select
            value={runsOn}
            onValueChange={(next) => {
              if (typeof next === "string" && next !== runsOn)
                void save("runsOn", botRunsOnPatch(next));
            }}
          >
            <SelectTrigger aria-label={t("bots.details.runsOn")} className="w-full rounded-[10px]">
              <SelectValue>{runsOnLabel}</SelectValue>
            </SelectTrigger>
            <SelectPopup>
              <SelectItem value={RUNS_ON_THIS}>{t("bots.details.thisComputer")}</SelectItem>
              {servers.map((server) => (
                <SelectItem key={server.id} value={server.id}>
                  {server.name}
                </SelectItem>
              ))}
              <SelectItem value={RUNS_ON_OFF}>{t("bots.details.off")}</SelectItem>
            </SelectPopup>
          </Select>
          <p className={HINT_CLASS_NAME}>{runsOnHint}</p>
        </Section>

        <Section label={t("bots.details.apps")} error={errorFor("apps")}>
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2.5 rounded-[10px] px-1 py-1.5">
              <Checkbox
                checked={bot.appIds === null}
                onCheckedChange={(checked) => void save("apps", { appIds: checked ? null : [] })}
              />
              <span className={ROW_TITLE_CLASS_NAME}>{t("bots.details.allApps")}</span>
            </label>
            {apps.map((app) => (
              <label key={app.id} className="flex items-center gap-2.5 rounded-[10px] px-1 py-1.5">
                <Checkbox
                  checked={appChecked(app.id)}
                  onCheckedChange={(checked) => toggleApp(app.id, checked)}
                />
                <span className={cn(ROW_TITLE_CLASS_NAME, "truncate")}>{app.name}</span>
              </label>
            ))}
          </div>
          {snapshot && apps.length === 0 ? (
            <p className={HINT_CLASS_NAME}>{t("bots.details.noApps")}</p>
          ) : null}
        </Section>

        <Section label={t("bots.details.voice")} error={errorFor("voice")}>
          <SwitchRow
            title={t("bots.details.readAloud")}
            checked={bot.voice.autoRead}
            onChange={(autoRead) => void save("voice", { voice: { ...bot.voice, autoRead } })}
          />
          {/* Task F1 adds the voice picker here. */}
          <div className="flex items-center gap-3">
            <span className={cn(ROW_TITLE_CLASS_NAME, "shrink-0")}>{t("bots.details.speed")}</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={rate}
              aria-label={t("bots.details.speed")}
              onChange={(event) => setRate(Number(event.target.value))}
              onPointerUp={commitRate}
              onKeyUp={commitRate}
              onBlur={commitRate}
              className="h-1 min-w-0 flex-1 cursor-pointer accent-[var(--bot-color)]"
            />
            <span className="w-9 shrink-0 text-right text-[12px] text-muted-foreground tabular-nums">
              {rate.toFixed(1)}×
            </span>
          </div>
        </Section>

        {/* Task D1 lists the bot's routines here. */}
        <Section label={t("bots.details.routines")} />

        <Section label={t("bots.details.library")}>
          {outputsQuery.isError ? (
            <p role="alert" className="text-[12px] leading-4 text-destructive">
              {t("bots.details.libraryFailed")}
            </p>
          ) : outputs.length > 0 ? (
            <ul className="-mx-2 flex flex-col">
              {outputs.map((file) => (
                <LibraryRow key={file.relativePath} file={file} homePath={bot.homePath} />
              ))}
            </ul>
          ) : outputsQuery.isSuccess ? (
            <p className={HINT_CLASS_NAME}>{t("bots.details.libraryEmpty", { name: bot.name })}</p>
          ) : null}
        </Section>
      </div>

      <footer className="mt-auto flex items-center gap-2 border-t border-[color:var(--color-border-light)] px-5 py-3">
        <Button size="sm" variant="ghost" onClick={() => setSharing(true)}>
          {t("bots.share")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void duplicate(bot)}>
          {t("bots.duplicate")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-destructive"
          onClick={() => setDeleting(true)}
        >
          {t("bots.delete")}
        </Button>
      </footer>
      {sharing ? <ShareBotDialog bot={bot} open onOpenChange={setSharing} /> : null}
      <DeleteBotDialog
        bot={bot}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => void navigate({ to: "/bots" })}
      />
    </div>
  );
}

function DeletedNotice() {
  const { t } = useTranslation("shell");
  return (
    <div className="flex h-full items-center justify-center px-6 text-center text-[13px] text-muted-foreground">
      {t("bots.notFound")}
    </div>
  );
}

/** The details pane for one bot. A bot deleted while the pane is open says so. */
export function BotDetailsPane(props: { readonly botId: BotId; readonly threadId: ThreadId }) {
  const listQuery = useQuery(botsListQueryOptions());
  if (!listQuery.data) return null;
  const bot = listQuery.data.bots.find((entry) => entry.id === props.botId);
  return bot ? <BotDetails bot={bot} threadId={props.threadId} /> : <DeletedNotice />;
}

/** The dock's "bot" pane: the bot whose project this chat is in. */
export function BotDockPane(props: {
  readonly projectId: ProjectId | null;
  readonly threadId: ThreadId;
}) {
  const listQuery = useQuery(botsListQueryOptions());
  if (!listQuery.data) return null;
  const bot = props.projectId
    ? listQuery.data.bots.find((entry) => entry.projectId === props.projectId)
    : undefined;
  return bot ? <BotDetails bot={bot} threadId={props.threadId} /> : <DeletedNotice />;
}
