// FILE: DictationSettingsPanel.tsx
// Purpose: Settings › Dictation — choose how voice notes become text (Codex, Apple on-device,
// a local Whisper model), download what an engine needs, pick the language, test the mic.

import type {
  DictationEngineId,
  DictationEnginePreference,
  DictationServerSettings,
  DictationStatus,
  DictationWhisperModelStatus,
  WhisperModelId,
} from "@djl/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { serverQueryKeys } from "~/lib/serverReactQuery";
import { useVoiceRecorder } from "~/lib/voiceRecorder";
import { ensureNativeApi, readNativeApi } from "~/nativeApi";
import { Button } from "../ui/button";
import { SelectItem } from "../ui/select";
import { SettingsSelectControl } from "./SettingControls";
import { SettingsListRow, SettingsRow, SettingsSection } from "./SettingsPanelPrimitives";

const ENGINE_PREFERENCES: readonly DictationEnginePreference[] = [
  "auto",
  "codex",
  "apple",
  "whisper",
];
const LANGUAGES = ["auto", "en-US", "zh-CN", "zh-TW", "ja-JP", "ko-KR", "es-MX", "fr-FR"] as const;
const RECOMMENDED_MODEL: WhisperModelId = "base";
const TEST_RECORDING_MS = 4_000;

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  const rounded = value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1);
  return `${rounded.replace(/\.0$/, "")} ${units[index]}`;
}

function useLiveDictationStatus() {
  const [status, setStatus] = useState<DictationStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const refresh = useCallback(async () => {
    const api = readNativeApi();
    if (!api) return;
    try {
      setStatus(await api.dictation.getStatus());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const api = readNativeApi();
    return api?.dictation.onEvent((event) => setStatus(event.status));
  }, [refresh]);
  return { status, setStatus, refresh, loadError };
}

export function DictationSettingsPanel() {
  const { t } = useTranslation("settings");
  const client = useQueryClient();
  const { status, setStatus, refresh, loadError } = useLiveDictationStatus();
  const [actionError, setActionError] = useState<string | null>(null);

  const run = useCallback(
    async (action: () => Promise<DictationStatus | void>) => {
      setActionError(null);
      try {
        const next = await action();
        if (next) setStatus(next);
      } catch (error) {
        setActionError(error instanceof Error ? error.message : t("dictation.actionFailed"));
      }
    },
    [setStatus, t],
  );

  const saveSettings = useCallback(
    (patch: Partial<DictationServerSettings>) =>
      run(async () => {
        const settings = await ensureNativeApi().server.updateSettings({ dictation: patch });
        client.setQueryData(serverQueryKeys.settings(), settings);
        await refresh();
      }),
    [client, refresh, run],
  );

  if (!status) {
    return (
      <SettingsSection title={t("dictation.title")}>
        <p className="px-4 py-3 text-xs text-muted-foreground">
          {loadError ? t("dictation.loadFailed") : t("dictation.loading")}
        </p>
      </SettingsSection>
    );
  }

  const { codex, apple, whisper } = status.engines;
  const appleOffered = apple.state !== "unsupported";
  const engineLabel = (engine: DictationEngineId | "auto") =>
    t(`dictation.engines.${engine}.label`);
  const preferences = ENGINE_PREFERENCES.filter((value) => value !== "apple" || appleOffered);

  return (
    <>
      <SettingsSection title={t("dictation.voiceNotes")}>
        <SettingsRow
          settingId="dictation-engine"
          title={t("dictation.engine.title")}
          description={t("dictation.engine.description")}
          status={
            status.resolvedEngine
              ? t("dictation.engine.current", { engine: engineLabel(status.resolvedEngine) })
              : t("dictation.engine.notReady")
          }
          control={
            <SettingsSelectControl
              value={status.preference}
              ariaLabel={t("dictation.engine.title")}
              valueContent={engineLabel(status.preference)}
              onValueChange={(value) =>
                void saveSettings({ engine: value as DictationEnginePreference })
              }
            >
              {preferences.map((value) => (
                <SelectItem key={value} value={value}>
                  {engineLabel(value)}
                </SelectItem>
              ))}
            </SettingsSelectControl>
          }
        />
        <SettingsRow
          settingId="dictation-language"
          title={t("dictation.language.title")}
          description={t("dictation.language.description")}
          control={
            <SettingsSelectControl
              value={status.language}
              ariaLabel={t("dictation.language.title")}
              valueContent={t(`dictation.language.options.${status.language}`, {
                defaultValue: status.language,
              })}
              onValueChange={(value) => void saveSettings({ language: value })}
            >
              {LANGUAGES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`dictation.language.options.${value}`)}
                </SelectItem>
              ))}
            </SettingsSelectControl>
          }
        />
        <MicrophoneTestRow ready={status.resolvedEngine !== null} />
      </SettingsSection>

      <SettingsSection title={t("dictation.engines.title")}>
        <SettingsListRow
          title={engineLabel("codex")}
          description={t(`dictation.engines.codex.state.${codex.state}`)}
          actions={
            codex.state === "ready" ? (
              <ReadyBadge />
            ) : (
              <Button
                size="sm"
                variant="outline"
                render={<Link to="/settings" search={{ section: "accounts" }} />}
              >
                {t("dictation.engines.codex.openAccounts")}
              </Button>
            )
          }
        />
        {appleOffered ? (
          <SettingsListRow
            title={engineLabel("apple")}
            description={
              apple.state === "unavailable" && apple.error
                ? apple.error
                : t(`dictation.engines.apple.state.${apple.state}`, {
                    locale: apple.locale ?? "",
                  })
            }
            actions={
              apple.state === "ready" ? (
                <ReadyBadge />
              ) : apple.state === "installing" ? (
                <>
                  <span className="text-xs text-muted-foreground" role="status">
                    {t("dictation.downloading")}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      void run(() =>
                        ensureNativeApi().dictation.cancelInstall({ kind: "appleAssets" }),
                      )
                    }
                  >
                    {t("dictation.cancel")}
                  </Button>
                </>
              ) : apple.state === "needsAssets" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void run(() => ensureNativeApi().dictation.install({ kind: "appleAssets" }))
                  }
                >
                  {t("dictation.engines.apple.download")}
                </Button>
              ) : null
            }
          />
        ) : null}
        <SettingsListRow
          title={engineLabel("whisper")}
          description={
            whisper.state === "runtimeMissing" &&
            whisper.runtimeAvailable &&
            whisper.runtimeSizeBytes
              ? t("dictation.engines.whisper.state.runtimeDownload", {
                  size: formatBytes(whisper.runtimeSizeBytes),
                })
              : t(
                  `dictation.engines.whisper.state.${
                    whisper.state === "runtimeMissing" && !whisper.runtimeAvailable
                      ? "runtimeUnavailable"
                      : whisper.state
                  }`,
                )
          }
          actions={whisper.state === "ready" ? <ReadyBadge /> : null}
        />
      </SettingsSection>

      {whisper.state !== "unsupported" ? (
        <SettingsSection title={t("dictation.models.title")}>
          {whisper.models.map((model) => (
            <WhisperModelRow
              key={model.id}
              model={model}
              selected={model.id === whisper.selectedModel}
              canDownload={whisper.runtimeAvailable || whisper.runtimeInstalled}
              onDownload={() =>
                void run(() =>
                  ensureNativeApi().dictation.install({ kind: "whisperModel", modelId: model.id }),
                )
              }
              onCancel={() =>
                void run(() =>
                  ensureNativeApi().dictation.cancelInstall({
                    kind: "whisperModel",
                    modelId: model.id,
                  }),
                )
              }
              onDelete={() =>
                void run(() => ensureNativeApi().dictation.removeModel({ modelId: model.id }))
              }
              onUse={() => void saveSettings({ whisperModel: model.id })}
            />
          ))}
          {whisper.runtimeJob ? (
            <p className="px-4 py-2 text-xs text-muted-foreground" role="status">
              {t("dictation.models.runtimeDownloading", {
                percent: whisper.runtimeJob.totalBytes
                  ? Math.round(
                      (whisper.runtimeJob.downloadedBytes / whisper.runtimeJob.totalBytes) * 100,
                    )
                  : 0,
              })}
            </p>
          ) : null}
        </SettingsSection>
      ) : null}

      {actionError ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {actionError}
        </p>
      ) : null}
    </>
  );
}

function ReadyBadge() {
  const { t } = useTranslation("settings");
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
      {t("dictation.ready")}
    </span>
  );
}

function WhisperModelRow(props: {
  model: DictationWhisperModelStatus;
  selected: boolean;
  canDownload: boolean;
  onDownload: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onUse: () => void;
}) {
  const { t } = useTranslation("settings");
  const { model } = props;
  const job = model.job;
  const percent =
    job && job.totalBytes > 0 ? Math.round((job.downloadedBytes / job.totalBytes) * 100) : 0;
  return (
    <SettingsListRow
      title={
        <span className="inline-flex items-center gap-2">
          {t(`dictation.models.names.${model.id}`)}
          {model.id === RECOMMENDED_MODEL ? (
            <span className="rounded-full bg-muted px-1.5 py-px text-[10px] font-medium text-muted-foreground">
              {t("dictation.models.recommended")}
            </span>
          ) : null}
        </span>
      }
      description={
        job?.state === "error" && job.error
          ? job.error
          : `${formatBytes(model.sizeBytes)} · ${t(`dictation.models.notes.${model.id}`)}`
      }
      actions={
        job && job.state !== "error" ? (
          <>
            <span className="text-xs tabular-nums text-muted-foreground" role="status">
              {`${percent}%`}
            </span>
            <Button size="sm" variant="ghost" onClick={props.onCancel}>
              {t("dictation.cancel")}
            </Button>
          </>
        ) : model.installed ? (
          <>
            {props.selected ? (
              <span className="text-xs text-muted-foreground">{t("dictation.models.inUse")}</span>
            ) : (
              <Button size="sm" variant="outline" onClick={props.onUse}>
                {t("dictation.models.use")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={props.onDelete}>
              {t("dictation.models.delete")}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={!props.canDownload}
            onClick={props.onDownload}
          >
            {job?.state === "error" ? t("dictation.models.retry") : t("dictation.models.download")}
          </Button>
        )
      }
    />
  );
}

function MicrophoneTestRow(props: { ready: boolean }) {
  const { t } = useTranslation("settings");
  const recorder = useVoiceRecorder();
  const [phase, setPhase] = useState<"idle" | "listening" | "transcribing">("idle");
  const [result, setResult] = useState<{ text: string; error: boolean } | null>(null);

  const runTest = async () => {
    setResult(null);
    try {
      await recorder.startRecording();
      setPhase("listening");
      await new Promise((resolve) => window.setTimeout(resolve, TEST_RECORDING_MS));
      const payload = await recorder.stopRecording();
      setPhase("transcribing");
      if (!payload) throw new Error(t("dictation.test.noAudio"));
      const transcript = await ensureNativeApi().dictation.transcribe(payload);
      setResult({
        text: t("dictation.test.heard", {
          text: transcript.text,
          engine: t(`dictation.engines.${transcript.engine}.label`),
        }),
        error: false,
      });
    } catch (error) {
      await recorder.cancelRecording().catch(() => undefined);
      setResult({
        text: error instanceof Error ? error.message : t("dictation.actionFailed"),
        error: true,
      });
    } finally {
      setPhase("idle");
    }
  };

  return (
    <SettingsRow
      settingId="dictation-test"
      title={t("dictation.test.title")}
      description={t("dictation.test.description")}
      status={
        result ? (
          <span className={result.error ? "text-destructive" : undefined}>{result.text}</span>
        ) : undefined
      }
      control={
        <Button
          size="sm"
          variant="outline"
          disabled={!props.ready || phase !== "idle"}
          onClick={() => void runTest()}
        >
          {phase === "listening"
            ? t("dictation.test.listening")
            : phase === "transcribing"
              ? t("dictation.test.transcribing")
              : t("dictation.test.start")}
        </Button>
      }
    />
  );
}
