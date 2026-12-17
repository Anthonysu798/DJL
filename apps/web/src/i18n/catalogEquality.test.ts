import computerReferenceFallback from "./computerReferenceFallback.json";
import { APP_LOCALE_REVIEW_STATUS } from "@djl/shared/locale";
import { describe, expect, it } from "vitest";
import englishCatalog from "./locales/en.json";
import simplifiedChineseCatalog from "./locales/zh-Hans.json";
import traditionalChineseCatalog from "./locales/zh-Hant.json";
import japaneseCatalog from "./locales/ja.json";
import koreanCatalog from "./locales/ko.json";
import latinAmericanSpanishCatalog from "./locales/es-419.json";
import frenchCatalog from "./locales/fr.json";

const SECONDARY_CATALOGS = {
  "zh-Hans": simplifiedChineseCatalog,
  "zh-Hant": traditionalChineseCatalog,
  ja: japaneseCatalog,
  ko: koreanCatalog,
  "es-419": latinAmericanSpanishCatalog,
  fr: frenchCatalog,
} as const;

// Whole-value product names and technical tokens only. Ordinary UI copy must be translated.
const ENGLISH_EQUAL_INVARIANTS = new Map<string, string>([
  ["computer.pID", "PID"],
  ["computer.localhost", "localhost:"],
  ["computer.symbol", "“{{label}}”"],
  ["computer.symbol2", "+{{value0}} {{value1}}"],
  ["computer.symbol3", "{{value0}}  {{value1}}"],
  ["computer.pID_computerParameter", "PID"],
  ["computer.actionPayload", "{{action}} {{payload}}"],
  ["settings.rrggbb", "#rrggbb"],
  ["chat.panels.names.git", "Git"],
  ["chat.commandMenu.groups.claudeSkills", "Claude Code"],
  ["chat.commandMenu.groups.codexSkills", "Codex"],
  ["settings.navigation.groups.djl", "DJL"],
  ["settings.cloud.name", "DJL Cloud"],
  ["settings.cloud.title", "DJL Cloud"],
  ["settings.remote.design.desktopDevice", "Mac"],
  ["settings.remote.design.phoneDevice", "iPhone"],
  ["settings.remote.lan.tailscale", "Tailscale"],
  ["settings.dictation.models.names.tiny", "Tiny"],
  ["settings.voiceAgent.providers.minimax", "MiniMax"],
  ["settings.voiceAgent.providers.elevenlabs", "ElevenLabs"],
  ["settings.voiceAgent.providers.anthropic", "Claude API"],
  ["settings.voiceAgent.providers.openai", "OpenAI API"],
  ["settings.voiceAgent.keys.hearing.openai", "OpenAI"],
  ["settings.dictation.models.names.base", "Base"],
  ["settings.dictation.models.names.small", "Small"],
  ["settings.dictation.models.names.large-v3-turbo", "Large v3 Turbo"],
  ["settings.servers.form.importKeyPlaceholder", "-----BEGIN OPENSSH PRIVATE KEY-----"],
  ["settings.servers.form.keyPathPlaceholder", "~/.ssh/id_ed25519"],
  ["settings.machines.add.linkPlaceholder", "djl://machine?…"],
  ["settings.machines.folderPrompt.placeholder", "/home/user/project"],
  ["shell.pluginLibrary.mcpProvider", "{{plugin}} · MCP"],
  ["shell.bots.importDialog.linkPlaceholder", "https://…"],
  ["shell.bots.header.aiPill", "AI"],
  ["shell.bots.memory.diff", "+{{added}} −{{removed}}"],
  // A folder path example; the folder's real name is the same in every language.
  ["shell.bots.routines.folderPlaceholder", "~/Downloads"],
  ["chat.replyTiming.djl", "DJL {{duration}}"],
]);

function collectLeaves(value: unknown, path: readonly string[] = []): Map<string, unknown> {
  if (value !== null && typeof value === "object") {
    return new Map(
      // oxlint-disable-next-line oxc/no-map-spread -- Copy entries to preserve immutable source snapshots.
      Object.entries(value).flatMap(([key, nested]) => [...collectLeaves(nested, [...path, key])]),
    );
  }

  return new Map([[path.join("."), value]]);
}

function collectPlaceholders(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return [...value.matchAll(/{{[^{}]+}}/g)].map(([placeholder]) => placeholder).toSorted();
}

const TAIWAN_SETTINGS_ROUTE_FORBIDDEN_SIMPLIFIED_TERMS = [
  "主题",
  "组织",
  "最新优先",
  "独立",
  "技术",
  "导向",
  "标签页",
  "视图",
  "回顾",
  "置顶",
  "高亮",
  "带下划线",
  "会话",
  "进行",
  "标记",
  "输出",
  "状态",
  "影响",
  "询问",
  "历史",
  "用于",
  "标题",
  "名称",
  "写作",
  "自定义",
  "添加",
  "输入",
  "该",
  "支持",
  "并",
  "这里",
  "检测",
  "排队",
  "失败",
  "旧版本",
  "覆盖",
  "二进制",
  "相应",
  "文档",
  "界面",
  "识别",
  "一键",
  "可选",
  "端点",
  "传递",
  "启动",
  "实验性",
  "关于",
  "编辑",
  "当",
  "由于",
  "修复",
  "时间",
  "内容",
  "复制",
  "验证",
] as const;

describe("secondary locale catalog translations", () => {
  it("uses Taiwan Traditional Chinese throughout the settings route catalog", () => {
    const routeCopy = [...collectLeaves(traditionalChineseCatalog.settings.route).values()]
      .filter((value): value is string => typeof value === "string")
      .join("\n");
    const findings = TAIWAN_SETTINGS_ROUTE_FORBIDDEN_SIMPLIFIED_TERMS.filter((term) =>
      routeCopy.includes(term),
    );

    expect(findings).toEqual([]);
  });

  it.each(Object.entries(SECONDARY_CATALOGS))(
    "%s leaves only genuine invariants equal to English",
    (locale, catalog) => {
      const englishLeaves = collectLeaves(englishCatalog);
      const secondaryLeaves = collectLeaves(catalog);
      const equalPaths = [...englishLeaves]
        .filter(([path, englishValue]) => secondaryLeaves.get(path) === englishValue)
        .map(([path]) => path)
        .toSorted();

      // These ordinary words are also the natural French/Spanish translations.
      const sharedWords =
        locale === "es-419"
          ? [
              "computer.actionPayloadTarget",
              "computer.actionTarget",
              // "Apps" and "Color" are the everyday Spanish words too.
              "shell.bots.details.apps",
              // "Plan" is Spanish too, and "pull request" is what GitHub calls it in Spanish.
              "chat.buddyCards.plan.title",
              "chat.buddyCards.pr.title",
              "shell.bots.form.color",
              // "China" is the Spanish word too.
              "settings.voiceAgent.keys.region.china",
              // "Error" is the Spanish word too.
              "settings.machines.status.error",
              "settings.machines.phone.status.error",
              "workspace.agents.error",
              "workspace.agents.shell",
              "workspace.agents.terminalCount_one",
            ]
          : locale === "fr"
            ? [
                // "Code" and "Documents" are the same words in French.
                "chat.home.modes.code",
                "chat.home.topics.documents.label",
                "settings.computerUse.agentSource",
                "settings.computerUse.events.action",
                "settings.localModels.setup.useCases.document",
                "settings.subscriptions.international",
                "settings.voiceAgent.keys.region.international",
                // "Machines" and "Version" are the same words in French.
                "settings.navigation.items.machines.label",
                "settings.search.entries.machines.machines.title",
                "settings.machines.title",
                "settings.machines.version",
                // "Message" is the French word too.
                "shell.bots.approvals.kind.message",
                // "Plan" is French too, and "pull request" is what GitHub calls it in French.
                "chat.buddyCards.plan.title",
                "chat.buddyCards.pr.title",
                // "Annotation" is the French word too.
                "chat.references.browserFindingCount_one",
                "chat.references.browserFindingCount_other",
                "shell.bots.details.apps",
                "shell.bots.details.routines",
                "shell.pluginLibrary.version",
                "workspace.agents.shell",
                "workspace.agents.terminalCount_one",
              ]
            : [];
      // The pinned reference ships English, Chinese and Spanish. The new Computer
      // messages use explicit English fallbacks in these already-draft locales;
      // this inventory does not exempt existing DJL copy or approve a locale.
      const referenceFallback =
        computerReferenceFallback[locale as keyof typeof computerReferenceFallback] ?? [];
      if (referenceFallback.length > 0)
        expect(APP_LOCALE_REVIEW_STATUS[locale as keyof typeof APP_LOCALE_REVIEW_STATUS]).toBe(
          "draft",
        );
      expect(equalPaths).toEqual(
        [
          ...new Set([...ENGLISH_EQUAL_INVARIANTS.keys(), ...sharedWords, ...referenceFallback]),
        ].toSorted(),
      );
      for (const [path, expectedValue] of ENGLISH_EQUAL_INVARIANTS) {
        expect(englishLeaves.get(path)).toBe(expectedValue);
        expect(secondaryLeaves.get(path)).toBe(expectedValue);
      }
    },
  );

  it.each(Object.entries(SECONDARY_CATALOGS))(
    "%s preserves every interpolation placeholder",
    (_locale, catalog) => {
      const englishLeaves = collectLeaves(englishCatalog);
      const secondaryLeaves = collectLeaves(catalog);

      for (const [path, englishValue] of englishLeaves) {
        expect(collectPlaceholders(secondaryLeaves.get(path)), path).toEqual(
          collectPlaceholders(englishValue),
        );
      }
    },
  );
});
