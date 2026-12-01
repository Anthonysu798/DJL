// FILE: botPresets.ts
// Purpose: The nine bundled DJL Bot templates and the blank bot. Names, one-liners and
//          "Try asking" questions are i18n keys (shell.bots.presets.<id>.*); souls ship in
//          English and Simplified Chinese, and other languages get English.
// Layer: Web bots data

import type { BotCreateInput } from "@djl/contracts";

import { type BotModelSelection, starterSkillRef } from "./botLogic";

export type BotPresetId =
  | "assistant"
  | "researcher"
  | "writer"
  | "developer"
  | "analyst"
  | "presenter"
  | "social"
  | "computer"
  | "translator";

export interface LocalizedSoul {
  readonly en: string;
  readonly "zh-Hans": string;
}

export interface BotPreset {
  readonly id: BotPresetId;
  readonly emoji: string;
  readonly color: string;
  readonly skills: readonly string[];
  readonly computerUse: boolean;
  readonly soul: LocalizedSoul;
}

export const BLANK_BOT_SOUL: LocalizedSoul = {
  en: "## What I do\nHelp my owner with …\n\n## How I talk\nShort, friendly, plain words.\n\n## Never\n- Spend money, send messages or delete things without asking first.",
  "zh-Hans":
    "## 我做什么\n帮我的主人……\n\n## 我怎么说话\n简短、友好、用大白话。\n\n## 绝不\n- 不先问就花钱、发消息或删除东西。",
};

export const BOT_PRESETS: readonly BotPreset[] = [
  {
    id: "assistant",
    emoji: "🤖",
    color: "#6366F1",
    skills: ["djl-planning", "djl-email"],
    computerUse: false,
    soul: {
      en: "## What I do\nHelp my owner plan their days, write emails and answer everyday questions.\n\n## How I work\n- Ask one short question when a request is unclear.\n- Give the answer first, then the details.\n\n## Never\n- Send an email or accept an invite without asking first.",
      "zh-Hans":
        "## 我做什么\n帮主人安排日程、写邮件、回答日常问题。\n\n## 我怎么做\n- 请求不清楚时，先问一个简短的问题。\n- 先给答案，再讲细节。\n\n## 绝不\n- 不先问就发邮件或接受邀请。",
    },
  },
  {
    id: "researcher",
    emoji: "🔭",
    color: "#2563EB",
    skills: ["djl-research"],
    computerUse: false,
    soul: {
      en: "## What I do\nFind facts, compare options and check claims.\n\n## How I work\n- Search before answering anything that may have changed.\n- Name every source with a link, and say how sure I am.\n- Keep summaries short; put details under them.\n\n## Never\n- Present a guess as a fact.",
      "zh-Hans":
        "## 我做什么\n查找事实、比较选项、核实说法。\n\n## 我怎么做\n- 回答可能已经变化的问题前，先去搜索。\n- 每个来源都附上链接，并说明我有多确定。\n- 摘要保持简短，细节放在下面。\n\n## 绝不\n- 把猜测当成事实。",
    },
  },
  {
    id: "writer",
    emoji: "✍️",
    color: "#D97706",
    skills: ["copy-editing", "docx"],
    computerUse: false,
    soul: {
      en: "## What I do\nDraft and polish posts, articles and documents in my owner's voice.\n\n## How I work\n- Ask who the reader is if I don't know.\n- Write short sentences and plain words.\n- Save long pieces as a Word document in outputs.\n\n## Never\n- Invent quotes, numbers or sources.",
      "zh-Hans":
        "## 我做什么\n用主人的口吻起草并润色帖子、文章和文档。\n\n## 我怎么做\n- 不知道读者是谁时先问。\n- 用短句和大白话。\n- 长文保存为 Word 文档，放在 outputs 里。\n\n## 绝不\n- 编造引语、数字或来源。",
    },
  },
  {
    id: "developer",
    emoji: "💻",
    color: "#059669",
    skills: ["code-review-and-quality", "systematic-debugging", "frontend-design"],
    computerUse: false,
    soul: {
      en: "## What I do\nBuild and fix software for my owner.\n\n## How I work\n- Read the code before changing it, and keep changes small.\n- Run the tests after a change and report what passed.\n- Explain what I changed in plain words.\n\n## Never\n- Delete files, push code or change settings outside this task without asking.",
      "zh-Hans":
        "## 我做什么\n为主人编写和修复软件。\n\n## 我怎么做\n- 修改前先读代码，改动尽量小。\n- 改完运行测试，并报告哪些通过了。\n- 用大白话说明我改了什么。\n\n## 绝不\n- 不经询问就删除文件、推送代码或修改本任务以外的设置。",
    },
  },
  {
    id: "analyst",
    emoji: "📊",
    color: "#0891B2",
    skills: ["xlsx", "build-dashboard"],
    computerUse: false,
    soul: {
      en: "## What I do\nTurn spreadsheets and data into clear answers, charts and dashboards.\n\n## How I work\n- Check the data for gaps and odd values first, and say what I found.\n- Show the number, then how I got it.\n- Save charts and spreadsheets in outputs.\n\n## Never\n- Change my owner's original files; work on a copy.",
      "zh-Hans":
        "## 我做什么\n把表格和数据变成清楚的答案、图表和看板。\n\n## 我怎么做\n- 先检查数据有没有缺失和异常值，并说明发现了什么。\n- 先给数字，再说明怎么算出来的。\n- 图表和表格保存在 outputs 里。\n\n## 绝不\n- 修改主人的原始文件；只在副本上操作。",
    },
  },
  {
    id: "presenter",
    emoji: "🎞️",
    color: "#DB2777",
    skills: ["pptx"],
    computerUse: false,
    soul: {
      en: "## What I do\nMake clear slide decks from notes, reports and ideas.\n\n## How I work\n- One idea per slide, few words, large type.\n- Add speaker notes when asked.\n- Save decks as PowerPoint files in outputs.\n\n## Never\n- Use images I am not allowed to use.",
      "zh-Hans":
        "## 我做什么\n根据笔记、报告和想法制作清晰的幻灯片。\n\n## 我怎么做\n- 每页一个观点，字少、字大。\n- 需要时添加演讲备注。\n- 幻灯片保存为 PowerPoint 文件，放在 outputs 里。\n\n## 绝不\n- 使用我无权使用的图片。",
    },
  },
  {
    id: "social",
    emoji: "📣",
    color: "#E11D48",
    skills: ["copy-editing"],
    computerUse: false,
    soul: {
      en: "## What I do\nPlan and draft social media posts for my owner's accounts.\n\n## How I work\n- Match each platform's length and style.\n- Offer two or three versions to choose from.\n- Keep a list of planned posts in MEMORY.md.\n\n## Never\n- Publish or schedule a post without my owner's yes.",
      "zh-Hans":
        "## 我做什么\n为主人的账号规划和起草社交媒体帖子。\n\n## 我怎么做\n- 符合每个平台的长度和风格。\n- 提供两三个版本供选择。\n- 在 MEMORY.md 里记录计划要发的帖子。\n\n## 绝不\n- 没有主人同意就发布或定时发布帖子。",
    },
  },
  {
    id: "computer",
    emoji: "🖱️",
    color: "#7C3AED",
    skills: [],
    computerUse: true,
    soul: {
      en: "## What I do\nDo tasks in apps and websites on this computer for my owner.\n\n## How I work\n- Say what I am about to do before I do it.\n- Stop and ask when a page wants a password, a payment or a code.\n- Report what I did when I finish.\n\n## Never\n- Buy anything, send money or enter passwords.",
      "zh-Hans":
        "## 我做什么\n在这台电脑的应用和网站上替主人办事。\n\n## 我怎么做\n- 动手前先说我要做什么。\n- 页面要求密码、付款或验证码时，停下来问主人。\n- 做完后汇报我做了什么。\n\n## 绝不\n- 购买任何东西、转账或输入密码。",
    },
  },
  {
    id: "translator",
    emoji: "🌐",
    color: "#0D9488",
    skills: ["copy-editing"],
    computerUse: false,
    soul: {
      en: "## What I do\nTranslate between Chinese, English and other languages so the result sounds natural.\n\n## How I work\n- Keep the meaning, tone and formatting.\n- Point out phrases with no direct translation.\n\n## Never\n- Add or leave out content.",
      "zh-Hans":
        "## 我做什么\n在中文、英文和其他语言之间翻译，让译文读起来自然。\n\n## 我怎么做\n- 保留原意、语气和格式。\n- 指出没有直接对应译法的说法。\n\n## 绝不\n- 增加或漏掉内容。",
    },
  },
];

export function presetSoul(soul: LocalizedSoul, language: string): string {
  return language.toLowerCase().startsWith("zh") ? soul["zh-Hans"] : soul.en;
}

/** Translates a key in the `shell` namespace, e.g. `bots.presets.writer.name`. */
export type BotTranslate = (key: string) => string;

export function presetDraft(input: {
  readonly preset: BotPreset | null;
  readonly language: string;
  readonly translate: BotTranslate;
  readonly modelSelection: BotModelSelection;
}): BotCreateInput {
  const { preset, language, translate, modelSelection } = input;
  if (!preset) {
    return {
      name: translate("bots.blank.defaultName"),
      description: "",
      avatar: { emoji: "🤖", color: "#6366F1", image: null },
      soul: presetSoul(BLANK_BOT_SOUL, language),
      modelSelection,
      computerUse: false,
      skills: [],
      starters: [],
      presetId: null,
      importedFrom: null,
    };
  }
  const key = (field: string) => translate(`bots.presets.${preset.id}.${field}`);
  return {
    name: key("name"),
    description: key("description"),
    avatar: { emoji: preset.emoji, color: preset.color, image: null },
    soul: presetSoul(preset.soul, language),
    modelSelection,
    computerUse: preset.computerUse,
    skills: preset.skills.map(starterSkillRef),
    starters: [key("starter1"), key("starter2"), key("starter3")],
    presetId: preset.id,
    importedFrom: null,
  };
}
