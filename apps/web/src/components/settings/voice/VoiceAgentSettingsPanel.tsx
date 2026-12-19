// FILE: VoiceAgentSettingsPanel.tsx
// Purpose: Settings › Voice agent: connect MiniMax or ElevenLabs, pick and hear a voice, choose
// the brain (a Claude or OpenAI API key for speed, or a coding CLI), shape its character, try it
// out loud and start a call.
// Keys go to the server once and never come back; the page only ever sees their last 4 characters.

import {
  DEFAULT_MODEL_BY_PROVIDER,
  PROVIDER_DISPLAY_NAMES,
  VOICE_KEY_PROVIDERS,
  defaultApiBrainModel,
  defaultSpeakingModel,
  type VoiceApiBrain,
  type VoiceApiBrainProvider,
  type ModelSelection,
  type ServerSettings,
  type VoiceAgentSettingsPatch,
  type VoiceCharacterStyle,
  type VoiceInfo,
  type VoiceKeyProvider,
  type VoiceKeyStatus,
  type VoiceProviderErrorCode,
  type VoiceSpeakingProvider,
  type VoiceStatus,
  type VoiceTryItResult,
} from "@djl/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { useTheme } from "~/hooks/useTheme";
import { providerModelsQueryOptions } from "~/lib/providerDiscoveryReactQuery";
import { serverQueryKeys, serverSettingsQueryOptions } from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import { useVoiceCallStore } from "~/voice/voiceCallStore";
import { Button } from "../../ui/button";
import { Switch } from "../../ui/switch";
import { Input } from "../../ui/input";
import { SelectItem } from "../../ui/select";
import { Textarea } from "../../ui/textarea";
import { SettingsSegmentedControl, SettingsSelectControl } from "../SettingControls";
import { SettingsListRow, SettingsRow, SettingsSection } from "../SettingsPanelPrimitives";
import { useSpokenAudio } from "./useSpokenAudio";
import { VoiceOrb, type VoiceOrbState } from "./VoiceOrb";

const SPEAKING_PROVIDERS: readonly VoiceSpeakingProvider[] = ["system", "minimax", "elevenlabs"];
const SPEAKING_MODELS: Record<"minimax" | "elevenlabs", readonly string[]> = {
  minimax: ["speech-2.8-turbo", "speech-2.8-hd"],
  elevenlabs: ["eleven_v4_turbo", "eleven_flash_v2_5", "eleven_multilingual_v2"],
};
/** i18next splits keys on dots, so model ids map to plain label keys. */
const MODEL_LABEL_KEYS: Record<string, string> = {
  "speech-2.8-turbo": "minimaxTurbo",
  "speech-2.8-hd": "minimaxHd",
  eleven_v4_turbo: "elevenV4Turbo",
  eleven_flash_v2_5: "elevenFlash",
  eleven_multilingual_v2: "elevenMultilingual",
};
const SPEEDS = ["0.8", "1", "1.2", "1.5"] as const;
const STYLES: readonly VoiceCharacterStyle[] = ["friendly", "dryWit", "hype", "calm"];
/** API brains answer in about a second; CLI brains start a whole coding agent each turn. */
const API_BRAINS: readonly VoiceApiBrainProvider[] = ["anthropic", "openai"];
const BRAINS = ["cursor", "codex", "opencode", "kilo"] as const;
type BrainProvider = (typeof BRAINS)[number];
type BrainChoice = "none" | `api:${VoiceApiBrainProvider}` | BrainProvider;
const KEY_PAGES: Record<VoiceKeyProvider, string> = {
  minimax: "https://platform.minimax.io/user-center/basic-information/interface-key",
  elevenlabs: "https://elevenlabs.io/app/settings/api-keys",
  anthropic: "https://platform.claude.com/settings/keys",
  openai: "https://platform.openai.com/api-keys",
};
const VOICES_SHOWN = 80;

type Patch = VoiceAgentSettingsPatch;

function useVoiceSettings() {
  const client = useQueryClient();
  const settingsQuery = useQuery(serverSettingsQueryOptions());
  const [saveError, setSaveError] = useState(false);
  const save = useCallback(
    async (patch: Patch) => {
      setSaveError(false);
      try {
        const next = await ensureNativeApi().server.updateSettings({ voiceAgent: patch });
        client.setQueryData(serverQueryKeys.settings(), next);
      } catch {
        setSaveError(true);
      }
    },
    [client],
  );
  return { settings: settingsQuery.data, save, saveError };
}

export function VoiceAgentSettingsPanel() {
  const { t } = useTranslation("settings");
  const { settings, save, saveError } = useVoiceSettings();
  const [status, setStatus] = useState<VoiceStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const audio = useSpokenAudio();

  useEffect(() => {
    let cancelled = false;
    ensureNativeApi()
      .voice.getStatus()
      .then((next) => !cancelled && setStatus(next))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!settings || !status) {
    return (
      <SettingsSection title={t("voiceAgent.title")}>
        <p className="px-4 py-3 text-xs text-muted-foreground">
          {loadError ? t("voiceAgent.loadFailed") : t("voiceAgent.loading")}
        </p>
      </SettingsSection>
    );
  }

  const voiceAgent = settings.voiceAgent;
  const keyOf = (provider: VoiceKeyProvider) =>
    status.keys.find((entry) => entry.provider === provider);
  const updateKey = (next: VoiceKeyStatus) =>
    setStatus((current) =>
      current
        ? {
            ...current,
            keys: current.keys.map((entry) => (entry.provider === next.provider ? next : entry)),
          }
        : current,
    );
  const speakingProvider = voiceAgent.speaking.provider;
  const modelLabel = (model: string) =>
    MODEL_LABEL_KEYS[model] ? t(`voiceAgent.models.${MODEL_LABEL_KEYS[model]}`) : model;
  const speakingReady =
    speakingProvider === "system"
      ? status.systemVoiceAvailable
      : Boolean(keyOf(speakingProvider)?.connected);

  return (
    <>
      <TryItHero settings={settings} audio={audio} />

      <SettingsSection title={t("voiceAgent.voice.title")}>
        <SettingsRow
          settingId="voice-agent-provider"
          title={t("voiceAgent.voice.provider.title")}
          description={t("voiceAgent.voice.provider.description")}
          control={
            <SettingsSelectControl
              value={speakingProvider}
              ariaLabel={t("voiceAgent.voice.provider.title")}
              valueContent={t(`voiceAgent.providers.${speakingProvider}`)}
              onValueChange={(value) =>
                void save({
                  speaking: {
                    provider: value as VoiceSpeakingProvider,
                    voiceId: "",
                    voiceName: "",
                    model: "",
                  },
                })
              }
            >
              {SPEAKING_PROVIDERS.filter(
                (value) => value !== "system" || status.systemVoiceAvailable,
              ).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`voiceAgent.providers.${value}`)}
                </SelectItem>
              ))}
            </SettingsSelectControl>
          }
        />
        {speakingProvider !== "system" ? (
          <SettingsRow
            title={t("voiceAgent.voice.model.title")}
            description={t("voiceAgent.voice.model.description")}
            control={
              <SettingsSelectControl
                value={voiceAgent.speaking.model || defaultSpeakingModel(speakingProvider)}
                ariaLabel={t("voiceAgent.voice.model.title")}
                triggerClassName="w-full @md:w-56"
                valueContent={modelLabel(
                  voiceAgent.speaking.model || defaultSpeakingModel(speakingProvider),
                )}
                onValueChange={(value) => void save({ speaking: { model: value } })}
              >
                {SPEAKING_MODELS[speakingProvider].map((value) => (
                  <SelectItem key={value} value={value}>
                    {modelLabel(value)}
                  </SelectItem>
                ))}
              </SettingsSelectControl>
            }
          />
        ) : null}
        <SettingsRow
          title={t("voiceAgent.voice.speed.title")}
          description={t("voiceAgent.voice.speed.description")}
          control={
            <SettingsSegmentedControl
              value={String(voiceAgent.speaking.speed) as (typeof SPEEDS)[number]}
              ariaLabel={t("voiceAgent.voice.speed.title")}
              options={SPEEDS.map((value) => ({ value, label: `${value}×` }))}
              onValueChange={(value) => void save({ speaking: { speed: Number(value) } })}
            />
          }
        />
        {speakingReady ? (
          <VoicePicker
            key={`${speakingProvider}:${voiceAgent.minimaxRegion}`}
            provider={speakingProvider}
            selectedId={voiceAgent.speaking.voiceId}
            audio={audio}
            onUse={(voice) => void save({ speaking: { voiceId: voice.id, voiceName: voice.name } })}
          />
        ) : (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            {t("voiceAgent.voice.connectFirst", {
              provider: t(`voiceAgent.providers.${speakingProvider}`),
            })}
          </p>
        )}
      </SettingsSection>

      <SettingsSection title={t("voiceAgent.keys.title")}>
        {VOICE_KEY_PROVIDERS.map((provider) => (
          <KeyRow
            key={provider}
            provider={provider}
            status={keyOf(provider) ?? { provider, connected: false }}
            onChange={updateKey}
          />
        ))}
        <SettingsRow
          title={t("voiceAgent.keys.region.title")}
          description={t("voiceAgent.keys.region.description")}
          control={
            <SettingsSegmentedControl
              value={voiceAgent.minimaxRegion}
              ariaLabel={t("voiceAgent.keys.region.title")}
              options={[
                { value: "international", label: t("voiceAgent.keys.region.international") },
                { value: "china", label: t("voiceAgent.keys.region.china") },
              ]}
              onValueChange={(value) => void save({ minimaxRegion: value })}
            />
          }
        />
        <SettingsRow
          title={t("voiceAgent.keys.hearing.title")}
          description={t("voiceAgent.keys.hearing.description")}
          control={
            <SettingsSegmentedControl
              value={voiceAgent.hearing}
              ariaLabel={t("voiceAgent.keys.hearing.title")}
              options={[
                { value: "sameAsSpeaking", label: t("voiceAgent.keys.hearing.sameAsSpeaking") },
                { value: "openai", label: t("voiceAgent.keys.hearing.openai") },
                { value: "onDevice", label: t("voiceAgent.keys.hearing.onDevice") },
              ]}
              onValueChange={(value) => void save({ hearing: value })}
            />
          }
        />
      </SettingsSection>

      <BrainSection
        brain={voiceAgent.brain}
        apiBrain={voiceAgent.apiBrain}
        keyConnected={(provider) => Boolean(keyOf(provider)?.connected)}
        onChange={(patch) => void save(patch)}
      />

      <SettingsSection title={t("voiceAgent.call.settingsTitle")}>
        <SettingsRow
          settingId="voice-agent-widget"
          title={t("voiceAgent.call.widget.title")}
          description={t("voiceAgent.call.widget.description")}
          control={
            <Switch
              checked={voiceAgent.widget}
              onCheckedChange={(checked) => void save({ widget: Boolean(checked) })}
              aria-label={t("voiceAgent.call.widget.title")}
            />
          }
        />
        <SettingsRow
          settingId="voice-agent-wake-word"
          title={t("voiceAgent.call.wakeWord.title")}
          description={t("voiceAgent.call.wakeWord.description")}
          control={
            <Switch
              checked={voiceAgent.wakeWord}
              onCheckedChange={(checked) => void save({ wakeWord: Boolean(checked) })}
              aria-label={t("voiceAgent.call.wakeWord.title")}
            />
          }
        />
      </SettingsSection>

      <CharacterSection settings={settings} save={save} />

      {saveError ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {t("voiceAgent.saveFailed")}
        </p>
      ) : null}
    </>
  );
}

function useErrorText() {
  const { t } = useTranslation("settings");
  return (code: VoiceProviderErrorCode) => t(`voiceAgent.errors.${code}`);
}

function TryItHero(props: { settings: ServerSettings; audio: ReturnType<typeof useSpokenAudio> }) {
  const { t } = useTranslation("settings");
  const errorText = useErrorText();
  const { resolvedTheme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VoiceTryItResult | null>(null);
  const [failed, setFailed] = useState(false);
  const { audio } = props;
  const speaking = audio.playingId === "try-it";
  const orbState: VoiceOrbState = busy ? "thinking" : speaking ? "speaking" : "ready";
  const brain = props.settings.voiceAgent.brain;
  const apiBrain = props.settings.voiceAgent.apiBrain;
  const startCall = useVoiceCallStore((state) => state.startCall);

  const tryIt = async () => {
    setBusy(true);
    setFailed(false);
    audio.stop();
    try {
      const next = await ensureNativeApi().voice.tryIt();
      setResult(next);
      if (next.audio) void audio.play(next.audio, "try-it");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="setting-voice-agent-try-it"
      className="flex flex-col items-center gap-4 rounded-2xl border border-border/60 px-6 pt-4 pb-6 text-center"
    >
      <VoiceOrb state={orbState} dark={resolvedTheme === "dark"} getLevel={audio.getLevel} />
      <div className="space-y-1">
        <h2 className="text-base font-medium text-foreground">
          {props.settings.voiceAgent.character.name || "DJL"}
        </h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {busy
            ? apiBrain
              ? t("voiceAgent.tryIt.thinking", {
                  brain: t(`voiceAgent.providers.${apiBrain.provider}`),
                })
              : brain
                ? t("voiceAgent.tryIt.thinking", { brain: PROVIDER_DISPLAY_NAMES[brain.provider] })
                : t("voiceAgent.tryIt.speaking")
            : t("voiceAgent.tryIt.hint")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={() => startCall()} disabled={busy}>
          {t("voiceAgent.call.start")}
        </Button>
        <Button variant="outline" onClick={() => void tryIt()} disabled={busy}>
          {busy ? t("voiceAgent.tryIt.busy") : t("voiceAgent.tryIt.button")}
        </Button>
      </div>
      {result ? (
        <div className="max-w-md space-y-1 text-xs" role="status">
          <p className="text-sm text-foreground">“{result.line}”</p>
          <p className="text-muted-foreground tabular-nums">
            {result.source === "brain"
              ? t("voiceAgent.tryIt.timingBrain", {
                  brain: (result.brainMs / 1000).toFixed(1),
                  voice: (result.speechMs / 1000).toFixed(1),
                })
              : t("voiceAgent.tryIt.timingFixed", { voice: (result.speechMs / 1000).toFixed(1) })}
          </p>
          {result.brainError ? (
            <p className="text-muted-foreground">
              {t("voiceAgent.tryIt.brainFailed", { detail: result.brainError })}
            </p>
          ) : null}
          {result.error ? <p className="text-destructive">{errorText(result.error)}</p> : null}
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="text-xs text-destructive">
          {t("voiceAgent.tryIt.failed")}
        </p>
      ) : null}
    </section>
  );
}

function VoicePicker(props: {
  provider: VoiceSpeakingProvider;
  selectedId: string;
  audio: ReturnType<typeof useSpokenAudio>;
  onUse: (voice: VoiceInfo) => void;
}) {
  const { t } = useTranslation("settings");
  const errorText = useErrorText();
  const [voices, setVoices] = useState<readonly VoiceInfo[] | null>(null);
  const [error, setError] = useState<VoiceProviderErrorCode | null>(null);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("all");
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const { provider, audio } = props;

  useEffect(() => {
    let cancelled = false;
    ensureNativeApi()
      .voice.listVoices({ provider })
      .then((result) => {
        if (cancelled) return;
        setVoices(result.voices);
        setError(result.error ?? null);
      })
      .catch(() => !cancelled && setError("unknown"));
    return () => {
      cancelled = true;
    };
  }, [provider]);

  const languages = useMemo(
    () => [...new Set((voices ?? []).flatMap((voice) => voice.languages))].toSorted(),
    [voices],
  );
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (voices ?? [])
      .filter(
        (voice) =>
          (language === "all" || voice.languages.includes(language)) &&
          (!words ||
            `${voice.name} ${voice.description ?? ""} ${voice.languages.join(" ")}`
              .toLowerCase()
              .includes(words)),
      )
      .toSorted((a, b) => Number(b.id === props.selectedId) - Number(a.id === props.selectedId));
  }, [voices, search, language, props.selectedId]);

  const playSample = async (voice: VoiceInfo) => {
    if (audio.playingId === voice.id) return audio.stop();
    setLoadingSample(voice.id);
    try {
      const result = await ensureNativeApi().voice.preview({ provider, voiceId: voice.id });
      if (result.audio) void audio.play(result.audio, voice.id);
      setError(result.error ?? null);
    } catch {
      setError("unknown");
    } finally {
      setLoadingSample(null);
    }
  };

  return (
    <div className="space-y-2 px-4 py-3" id="setting-voice-agent-voices">
      <div className="flex flex-col gap-2 @md:flex-row">
        <Input
          type="search"
          size="sm"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("voiceAgent.voice.search")}
          aria-label={t("voiceAgent.voice.search")}
          className="flex-1"
        />
        {languages.length > 1 ? (
          <SettingsSelectControl
            value={language}
            ariaLabel={t("voiceAgent.voice.language")}
            valueContent={language === "all" ? t("voiceAgent.voice.allLanguages") : language}
            onValueChange={setLanguage}
          >
            <SelectItem value="all">{t("voiceAgent.voice.allLanguages")}</SelectItem>
            {languages.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SettingsSelectControl>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {errorText(error)}
        </p>
      ) : null}
      {voices === null && !error ? (
        <p className="text-xs text-muted-foreground">{t("voiceAgent.voice.loading")}</p>
      ) : null}
      {voices && shown.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("voiceAgent.voice.none")}</p>
      ) : null}
      <ul className="max-h-80 divide-y divide-border/50 overflow-y-auto rounded-lg border border-border/60">
        {shown.slice(0, VOICES_SHOWN).map((voice) => {
          const selected = voice.id === props.selectedId;
          return (
            <li key={voice.id} className="flex items-center gap-3 px-3 py-2">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("voiceAgent.voice.play", { name: voice.name })}
                disabled={loadingSample === voice.id}
                onClick={() => void playSample(voice)}
              >
                <span aria-hidden className="text-[10px]">
                  {audio.playingId === voice.id ? "■" : "▶"}
                </span>
              </Button>
              <div className="min-w-0 flex-1 text-left">
                <div className="truncate text-sm text-foreground">
                  {voice.name}
                  {voice.kind === "mine" ? (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {t("voiceAgent.voice.yours")}
                    </span>
                  ) : null}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {[voice.languages.join(", "), voice.description].filter(Boolean).join(" · ")}
                </div>
              </div>
              <Button
                size="sm"
                variant={selected ? "secondary" : "outline"}
                disabled={selected}
                onClick={() => props.onUse(voice)}
              >
                {selected ? t("voiceAgent.voice.inUse") : t("voiceAgent.voice.use")}
              </Button>
            </li>
          );
        })}
      </ul>
      {shown.length > VOICES_SHOWN ? (
        <p className="text-xs text-muted-foreground">
          {t("voiceAgent.voice.more", { count: shown.length - VOICES_SHOWN })}
        </p>
      ) : null}
    </div>
  );
}

function KeyRow(props: {
  provider: VoiceKeyProvider;
  status: VoiceKeyStatus;
  onChange: (status: VoiceKeyStatus) => void;
}) {
  const { t } = useTranslation("settings");
  const errorText = useErrorText();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<VoiceProviderErrorCode | null>(null);
  const { provider, status } = props;
  const name = t(`voiceAgent.providers.${provider}`);

  const run = async (action: () => Promise<VoiceKeyStatus>) => {
    setBusy(true);
    setError(null);
    try {
      const next = await action();
      setError(next.error ?? null);
      if (next.connected || !next.error) props.onChange(next);
      if (next.connected) setKey("");
    } catch {
      setError("unknown");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsListRow
      title={name}
      description={
        <>
          {status.connected
            ? t("voiceAgent.keys.connected", { hint: status.keyHint ?? "" })
            : t("voiceAgent.keys.notConnected")}
          {error ? <span className="block text-destructive">{errorText(error)}</span> : null}
        </>
      }
      actions={
        status.connected ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => ensureNativeApi().voice.removeKey({ provider }))}
          >
            {t("voiceAgent.keys.remove")}
          </Button>
        ) : (
          <form
            className="flex w-full items-center gap-2 @md:w-auto"
            onSubmit={(event) => {
              event.preventDefault();
              if (!key.trim()) return;
              void run(() => ensureNativeApi().voice.connectKey({ provider, apiKey: key }));
            }}
          >
            <Input
              type="password"
              size="sm"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder={t("voiceAgent.keys.placeholder", { provider: name })}
              aria-label={t("voiceAgent.keys.placeholder", { provider: name })}
              className="w-full @md:w-56"
            />
            <Button size="sm" type="submit" disabled={busy || !key.trim()}>
              {busy ? t("voiceAgent.keys.checking") : t("voiceAgent.keys.connect")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              onClick={() => void ensureNativeApi().shell.openExternal(KEY_PAGES[provider])}
            >
              {t("voiceAgent.keys.getKey")}
            </Button>
          </form>
        )
      }
    />
  );
}

function BrainSection(props: {
  brain: ModelSelection | undefined;
  apiBrain: VoiceApiBrain | undefined;
  keyConnected: (provider: VoiceKeyProvider) => boolean;
  onChange: (patch: Patch) => void;
}) {
  const { t } = useTranslation("settings");
  const errorText = useErrorText();
  const choice: BrainChoice = props.apiBrain
    ? `api:${props.apiBrain.provider}`
    : ((props.brain?.provider ?? "none") as BrainProvider | "none");
  const cliProvider = props.apiBrain
    ? "none"
    : ((props.brain?.provider ?? "none") as BrainProvider | "none");
  const modelsQuery = useQuery(
    providerModelsQueryOptions({
      provider: cliProvider === "none" ? "cursor" : cliProvider,
      enabled: cliProvider !== "none",
    }),
  );
  const apiProvider = props.apiBrain?.provider;
  const apiKeyReady = apiProvider ? props.keyConnected(apiProvider) : false;
  const apiModelsQuery = useQuery({
    queryKey: ["voice", "brainModels", apiProvider ?? "none", apiKeyReady],
    queryFn: () => ensureNativeApi().voice.brainModels({ provider: apiProvider! }),
    enabled: Boolean(apiProvider) && apiKeyReady,
    staleTime: 5 * 60_000,
  });
  const models = modelsQuery.data?.models ?? [];
  const label = (value: BrainChoice) =>
    value === "none"
      ? t("voiceAgent.brain.none")
      : value.startsWith("api:")
        ? t(`voiceAgent.brain.api.${value.slice(4)}`)
        : PROVIDER_DISPLAY_NAMES[value as BrainProvider];
  const choices: readonly BrainChoice[] = [
    "none",
    ...API_BRAINS.map((provider) => `api:${provider}` as const),
    ...BRAINS,
  ];

  const pick = (value: BrainChoice) => {
    if (value === "none") return props.onChange({ brain: null, apiBrain: null });
    if (value.startsWith("api:")) {
      const provider = value.slice(4) as VoiceApiBrainProvider;
      return props.onChange({
        apiBrain: { provider, model: defaultApiBrainModel(provider) },
        brain: null,
      });
    }
    props.onChange({
      brain: {
        provider: value,
        model: DEFAULT_MODEL_BY_PROVIDER[value as BrainProvider],
      } as ModelSelection,
      apiBrain: null,
    });
  };

  const apiModels = apiModelsQuery.data?.models ?? [];
  const apiModelList =
    props.apiBrain && !apiModels.includes(props.apiBrain.model)
      ? [props.apiBrain.model, ...apiModels]
      : apiModels;

  return (
    <SettingsSection title={t("voiceAgent.brain.title")}>
      <SettingsRow
        settingId="voice-agent-brain"
        title={t("voiceAgent.brain.provider.title")}
        description={t("voiceAgent.brain.provider.description")}
        control={
          <SettingsSelectControl
            value={choice}
            ariaLabel={t("voiceAgent.brain.provider.title")}
            triggerClassName="w-full @md:w-56"
            valueContent={label(choice)}
            onValueChange={(value) => pick(value as BrainChoice)}
          >
            {choices.map((value) => (
              <SelectItem key={value} value={value}>
                {label(value)}
              </SelectItem>
            ))}
          </SettingsSelectControl>
        }
      />
      {props.apiBrain ? (
        <SettingsRow
          title={t("voiceAgent.brain.model.title")}
          description={
            apiKeyReady
              ? apiModelsQuery.data?.error
                ? errorText(apiModelsQuery.data.error)
                : t("voiceAgent.brain.api.modelHint")
              : t("voiceAgent.brain.api.needsKey", {
                  provider: t(`voiceAgent.providers.${props.apiBrain.provider}`),
                })
          }
          control={
            <SettingsSelectControl
              value={props.apiBrain.model}
              ariaLabel={t("voiceAgent.brain.model.title")}
              triggerClassName="w-full @md:w-56"
              valueContent={props.apiBrain.model}
              onValueChange={(model) =>
                props.apiBrain &&
                props.onChange({ apiBrain: { provider: props.apiBrain.provider, model } })
              }
            >
              {apiModelList.map((model) => (
                <SelectItem key={model} value={model}>
                  {model}
                </SelectItem>
              ))}
            </SettingsSelectControl>
          }
        />
      ) : props.brain ? (
        <SettingsRow
          title={t("voiceAgent.brain.model.title")}
          description={t("voiceAgent.brain.cliSlow")}
          control={
            <SettingsSelectControl
              value={props.brain.model}
              ariaLabel={t("voiceAgent.brain.model.title")}
              triggerClassName="w-full @md:w-56"
              valueContent={
                models.find((model) => model.slug === props.brain?.model)?.name ??
                (props.brain.model || t("voiceAgent.brain.model.choose"))
              }
              onValueChange={(model) =>
                props.brain &&
                props.onChange({
                  brain: { provider: props.brain.provider, model } as ModelSelection,
                })
              }
            >
              {models.map((model) => (
                <SelectItem key={model.slug} value={model.slug}>
                  {model.name}
                </SelectItem>
              ))}
            </SettingsSelectControl>
          }
        />
      ) : null}
    </SettingsSection>
  );
}

function CharacterSection(props: {
  settings: ServerSettings;
  save: (patch: Patch) => Promise<void>;
}) {
  const { t } = useTranslation("settings");
  const { character, callMe, greeting } = props.settings.voiceAgent;
  return (
    <SettingsSection title={t("voiceAgent.character.title")}>
      <SettingsRow
        title={t("voiceAgent.character.name.title")}
        description={t("voiceAgent.character.name.description")}
        control={
          <SavedInput
            value={character.name}
            label={t("voiceAgent.character.name.title")}
            onSave={(name) => void props.save({ character: { name: name || "DJL" } })}
          />
        }
      />
      <SettingsRow
        title={t("voiceAgent.character.callMe.title")}
        description={t("voiceAgent.character.callMe.description")}
        control={
          <SavedInput
            value={callMe}
            label={t("voiceAgent.character.callMe.title")}
            onSave={(value) => void props.save({ callMe: value })}
          />
        }
      />
      <SettingsRow
        title={t("voiceAgent.character.style.title")}
        description={t("voiceAgent.character.style.description")}
        control={
          <SettingsSegmentedControl
            value={character.style}
            ariaLabel={t("voiceAgent.character.style.title")}
            options={STYLES.map((value) => ({
              value,
              label: t(`voiceAgent.character.style.options.${value}`),
            }))}
            onValueChange={(style) => void props.save({ character: { style } })}
          />
        }
      />
      <SettingsRow
        title={t("voiceAgent.character.greeting.title")}
        description={t("voiceAgent.character.greeting.description")}
        control={
          <SavedInput
            value={greeting}
            label={t("voiceAgent.character.greeting.title")}
            placeholder={t("voiceAgent.character.greeting.placeholder")}
            onSave={(value) => void props.save({ greeting: value })}
          />
        }
      />
      <SettingsRow
        title={t("voiceAgent.character.instructions.title")}
        description={t("voiceAgent.character.instructions.description")}
      >
        <SavedTextarea
          value={character.instructions}
          label={t("voiceAgent.character.instructions.title")}
          placeholder={t("voiceAgent.character.instructions.placeholder")}
          onSave={(instructions) => void props.save({ character: { instructions } })}
        />
      </SettingsRow>
    </SettingsSection>
  );
}

/** A text field that saves when it loses focus or Enter is pressed. */
function SavedInput(props: {
  value: string;
  label: string;
  placeholder?: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(props.value);
  useEffect(() => setDraft(props.value), [props.value]);
  const commit = () => {
    const next = draft.trim();
    if (next !== props.value) props.onSave(next);
  };
  return (
    <Input
      size="sm"
      value={draft}
      maxLength={200}
      aria-label={props.label}
      placeholder={props.placeholder}
      className="w-full @md:w-56"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
      }}
    />
  );
}

function SavedTextarea(props: {
  value: string;
  label: string;
  placeholder: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(props.value);
  useEffect(() => setDraft(props.value), [props.value]);
  return (
    <Textarea
      value={draft}
      rows={3}
      maxLength={2000}
      aria-label={props.label}
      placeholder={props.placeholder}
      className={cn("mt-2 w-full")}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() !== props.value) props.onSave(draft.trim());
      }}
    />
  );
}
