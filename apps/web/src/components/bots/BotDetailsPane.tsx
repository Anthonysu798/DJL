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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { isBotCallAvailable, useBotCallStore } from "~/bots/botCallStore";
import { consumeBotDetailsFocus, useBotDetailsStore } from "~/bots/botDetailsStore";
import { useBotPresence, useBotStatusKey } from "~/bots/useBotPresence";
import { useIsRemoteMachineActive } from "~/machines/useDesktopMachines";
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
  readCachedBot,
  useBotMutations,
} from "~/lib/botsReactQuery";
import { ExternalLinkIcon, FolderOpenIcon, PhoneIcon } from "~/lib/icons";
import { pluginsSnapshotQueryOptions } from "~/lib/pluginsReactQuery";
import { formatRelativeTime } from "~/lib/relativeTime";
import { serversQueryOptions } from "~/lib/serversReactQuery";
import { isSpeechAvailable, useSpeechVoiceNames } from "~/lib/speech";
import { cn } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { AutomationModelPicker } from "~/routes/-automations.shared";

import { BotMemorySheet } from "./BotMemorySheet";
import { BotPresenceAvatar } from "./BotPresenceAvatar";
import { BotRoutinesSection } from "./BotRoutinesSection";
import { DeleteBotDialog, useDuplicateBot } from "./BotMenu";
import { BotThinkingField, botHasThinkingControl, useBotRuntimeModel } from "./BotThinkingField";
import { ShareBotDialog } from "./ShareBotDialog";

// "Runs on" choices that are not a server. Server ids never take this shape.
const RUNS_ON_THIS = "@this-computer";
const RUNS_ON_OFF = "@off";
// The voice picker's "System voice". Voice names never take this shape.
const SYSTEM_VOICE = "@system";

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

/** A quiet card for the soul or the memory, tinted flat with the bot's own color. */
function TintCard(props: {
  readonly title: string;
  readonly preview: string;
  readonly onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onOpen}
      className="group flex min-h-[112px] min-w-0 flex-col gap-1.5 rounded-[14px] border border-[color:var(--color-border-light)] p-3.5 text-left transition-[border-color] duration-150 ease-out hover:border-[color:var(--color-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 motion-reduce:transition-none"
      style={{ backgroundColor: "color-mix(in srgb, var(--bot-color) 7%, transparent)" }}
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

function LibraryRow(props: {
  readonly file: BotOutputFile;
  readonly homePath: string;
  readonly onOpenFailed: () => void;
}) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const { file } = props;
  const fullPath = `${props.homePath}/outputs/${file.relativePath}`;
  // On a remote machine the file is not on this computer, so there is nothing to open here.
  const remoteMachine = useIsRemoteMachineActive();
  // A file the bot has since moved or deleted rejects; say so rather than doing nothing.
  const run = (
    action: (shell: NonNullable<ReturnType<typeof readNativeApi>>["shell"]) => unknown,
  ) => {
    const shell = readNativeApi()?.shell;
    if (!shell) return;
    void Promise.resolve()
      .then(() => action(shell))
      .catch(props.onOpenFailed);
  };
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
      {!remoteMachine && isOpenableDocumentPath(file.name) ? (
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={t("bots.details.openFile", { name: file.name })}
          title={t("bots.details.openFile", { name: file.name })}
          onClick={() =>
            run((shell) =>
              shell.openPath ? shell.openPath(fullPath) : shell.showInFolder(fullPath),
            )
          }
        >
          <ExternalLinkIcon />
        </Button>
      ) : null}
      {remoteMachine ? null : (
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={t("bots.details.showInFolder", { name: file.name })}
          title={t("bots.details.showInFolder", { name: file.name })}
          onClick={() => run((shell) => shell.showInFolder(fullPath))}
        >
          <FolderOpenIcon />
        </Button>
      )}
    </li>
  );
}

function BotDetails(props: { readonly bot: Bot; readonly threadId: ThreadId }) {
  const queryClient = useQueryClient();
  const { t } = useTranslation("shell");
  const { bot } = props;
  const runtimeModel = useBotRuntimeModel(bot.modelSelection);
  const navigate = useNavigate();
  const openBotChat = useOpenBotChat();
  const duplicate = useDuplicateBot();
  const { update } = useBotMutations();
  const presence = useBotPresence(bot);
  const statusKey = useBotStatusKey(bot);
  const canCall = isBotCallAvailable(useProviderStatusesForLocalConfig());
  const homeQuery = useQuery(botHomeQueryOptions(bot.id));
  const outputsQuery = useQuery(botOutputsQueryOptions(bot.id));
  const serversQuery = useQuery(serversQueryOptions());
  const pluginsQuery = useQuery(pluginsSnapshotQueryOptions());
  const [failed, setFailed] = useState<SectionKey | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  // The speed shown while dragging; the saved value takes over again only when not dragging.
  const [rate, setRate] = useState(bot.voice.rate);
  const speechAvailable = isSpeechAvailable();
  const savedVoiceName = bot.voice.voiceName;
  const systemVoiceNames = useSpeechVoiceNames();
  // A voice saved on another computer stays listed so the choice still reads right.
  const voiceNames =
    savedVoiceName === null || systemVoiceNames.includes(savedVoiceName)
      ? systemVoiceNames
      : [savedVoiceName, ...systemVoiceNames];
  const draggingRateRef = useRef(false);
  const lastSentRateRef = useRef(bot.voice.rate);
  useEffect(() => {
    if (draggingRateRef.current) return;
    lastSentRateRef.current = bot.voice.rate;
    setRate(bot.voice.rate);
  }, [bot.voice.rate]);

  // The header's AI pill asks for the AI section; scroll to it once the pane shows.
  const aiRef = useRef<HTMLElement>(null);
  const focus = useBotDetailsStore((state) => state.focus);
  useEffect(() => {
    if (!focus || consumeBotDetailsFocus(props.threadId) !== "ai") return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    aiRef.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
  }, [focus, props.threadId]);

  // Saves go out one at a time, in order. Each patch is built when its turn comes, from the
  // cached bot (which already holds the edits before it), so quick edits never undo each other.
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const save = (section: SectionKey, build: (latest: Bot) => Omit<BotUpdateInput, "botId">) => {
    saveChainRef.current = saveChainRef.current.then(async () => {
      try {
        await update({ botId: bot.id, ...build(readCachedBot(queryClient, bot.id) ?? bot) });
        setFailed((current) => (current === section ? null : current));
      } catch {
        setFailed(section);
      }
    });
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
  const toggleApp = (id: string, checked: boolean) =>
    save("apps", (latest) => {
      const current = latest.appIds ?? apps.map((app) => app.id);
      const without = current.filter((entry) => entry !== id);
      return { appIds: checked ? [...without, id] : without };
    });

  const runsOn = botRunsOnValue(bot);
  const runsOnLabel =
    runsOn === RUNS_ON_THIS
      ? t("bots.details.thisComputer")
      : runsOn === RUNS_ON_OFF
        ? t("bots.details.off")
        : serversQuery.isSuccess
          ? (servers.find((server) => server.id === runsOn)?.name ??
            t("bots.details.removedServer"))
          : "";
  const runsOnHint =
    runsOn === RUNS_ON_THIS
      ? t("bots.form.computerHint", { name: bot.name })
      : runsOn === RUNS_ON_OFF
        ? t("bots.details.runsOnOffHint", { name: bot.name })
        : t("bots.details.runsOnServerHint", { name: bot.name });

  const commitRate = () => {
    draggingRateRef.current = false;
    if (rate === lastSentRateRef.current) return;
    lastSentRateRef.current = rate;
    save("voice", (latest) => ({ voice: { ...latest.voice, rate } }));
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
          {/* The status line below says what the bot is doing; the avatar's label would repeat it. */}
          <span aria-hidden="true" className="flex">
            <BotPresenceAvatar avatar={bot.avatar} presence={presence} size="xl" />
          </span>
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
              {t(statusKey as never)}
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
                {t("bots.call.start")}
              </Button>
            ) : null}
          </div>
        </header>

        <div className="grid grid-cols-2 gap-2.5">
          <TintCard
            title={t("bots.form.soul")}
            preview={soul || t("bots.details.soulEmpty")}
            onOpen={openSettings}
          />
          <TintCard
            title={t("bots.settingsPage.memory")}
            preview={memory || t("bots.details.memoryEmpty")}
            onOpen={() => setMemoryOpen(true)}
          />
        </div>

        <Section label={t("bots.form.ai")} error={errorFor("ai")} sectionRef={aiRef}>
          <AutomationModelPicker
            value={bot.modelSelection}
            projectCwd={null}
            onChange={(modelSelection) =>
              save("ai", () => ({ modelSelection: modelSelection as Bot["modelSelection"] }))
            }
          />
          {botHasThinkingControl(bot.modelSelection, runtimeModel) ? (
            <div className="flex flex-col gap-2">
              <span className={ROW_TITLE_CLASS_NAME}>{t("bots.form.thinking")}</span>
              <BotThinkingField
                value={bot.modelSelection}
                runtimeModel={runtimeModel}
                onChange={(modelSelection) => save("ai", () => ({ modelSelection }))}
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
              save("permission", () => ({ permission: checked ? "ask" : "auto" }))
            }
          />
          {/* DJL runs Claude in approval-required even when the bot acts on its own. */}
          {bot.modelSelection.provider === "claudeAgent" ? (
            <p className={HINT_CLASS_NAME}>{t("bots.details.claudeAsksHint")}</p>
          ) : null}
        </Section>

        <Section label={t("bots.details.runsOn")} error={errorFor("runsOn")}>
          <Select
            value={runsOn}
            onValueChange={(next) => {
              if (typeof next === "string" && next !== runsOn)
                save("runsOn", () => botRunsOnPatch(next));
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
                onCheckedChange={(checked) => save("apps", () => ({ appIds: checked ? null : [] }))}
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
            onChange={(autoRead) =>
              save("voice", (latest) => ({ voice: { ...latest.voice, autoRead } }))
            }
          />
          {speechAvailable ? (
            <Select
              value={bot.voice.voiceName ?? SYSTEM_VOICE}
              onValueChange={(next) => {
                if (typeof next !== "string") return;
                const voiceName = next === SYSTEM_VOICE ? null : next;
                if (voiceName !== bot.voice.voiceName)
                  save("voice", (latest) => ({ voice: { ...latest.voice, voiceName } }));
              }}
            >
              <SelectTrigger aria-label={t("bots.details.voice")} className="w-full rounded-[10px]">
                <SelectValue>{bot.voice.voiceName ?? t("bots.details.systemVoice")}</SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value={SYSTEM_VOICE}>{t("bots.details.systemVoice")}</SelectItem>
                {voiceNames.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          ) : null}
          <div className="flex items-center gap-3">
            <span className={cn(ROW_TITLE_CLASS_NAME, "shrink-0")}>{t("bots.details.speed")}</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={rate}
              aria-label={t("bots.details.speed")}
              onPointerDown={() => {
                draggingRateRef.current = true;
              }}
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

        <Section label={t("bots.details.routines")}>
          <BotRoutinesSection bot={bot} />
        </Section>

        <Section
          label={t("bots.details.library")}
          error={openFailed ? t("bots.details.openFailed") : null}
        >
          {outputsQuery.isError ? (
            <p role="alert" className="text-[12px] leading-4 text-destructive">
              {t("bots.details.libraryFailed")}
            </p>
          ) : outputs.length > 0 ? (
            <ul className="-mx-2 flex flex-col">
              {outputs.map((file) => (
                <LibraryRow
                  key={file.relativePath}
                  file={file}
                  homePath={bot.homePath}
                  onOpenFailed={() => setOpenFailed(true)}
                />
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
      <BotMemorySheet bot={bot} open={memoryOpen} onOpenChange={setMemoryOpen} />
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
