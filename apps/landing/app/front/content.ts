import type { Locale } from "../content";

// Copy that only the redesigned home page has. Headlines, product facts and the FAQ still come from
// `content[locale].home`, so the home page, the docs and the structured data keep saying one thing.
// Every claim below describes something the released desktop app shows on screen.

const en = {
  skip: "Skip to content",
  meta: {
    title: "DJL: the desktop home for your AI agents",
    description:
      "DJL is a free, open-source desktop app for macOS and Windows that runs Claude Code, Codex, Gemini and your other AI agents side by side.",
    ogAlt: "The DJL desktop app with a chat beside the page an agent built",
    summary:
      "DJL is a free, open-source (MIT) desktop app for macOS and Windows that runs the AI coding agents you already use, such as Claude Code, Codex, Gemini, OpenCode, Cursor and Grok, side by side in one window, with your own subscriptions or API keys.",
  },
  nav: {
    label: "Main",
    home: "DJL home",
    privacy: "Privacy",
    faq: "FAQ",
    language: "中文",
  },
  hero: {
    shotAlt:
      "DJL on a Mac: a chat with Claude on the left and the shop page it built open in a browser tab on the right",
    cards: [
      "The model picker with the effort slider set to Ultracode",
      "An agent asking for approval before it runs a command",
    ],
    secondary: "Read the docs",
  },
  ai: {
    eyebrow: "Works with",
    dim: "Bring the AI",
    bright: "you already pay for.",
    body: "DJL runs these companies' own tools and plans with your sign-in or API key.",
    note: "Names and marks belong to their owners. DJL is not affiliated with or endorsed by them.",
    pause: "Pause the moving names",
    play: "Play the moving names",
  },
  rows: {
    agents: {
      eyebrow: "Agents",
      points: [
        "One picker for every model and its effort",
        "Local models through Ollama and LM Studio",
      ],
      alt: "Recording: the model picker moving between Codex, Cursor and Claude models",
    },
    accounts: {
      eyebrow: "Accounts",
      points: [
        "Usage left on every signed-in account",
        "Works for Claude Code and Codex, and you can turn it off",
      ],
      alt: "Settings showing 89% of a Codex account's 5-hour limit left and the switch for changing accounts automatically",
    },
    groups: {
      eyebrow: "Multi agents",
      alt: "Recording of the DJL phone app: a group chat with several agents",
    },
    preview: {
      eyebrow: "Preview",
      dim: "See what it built.",
      bright: "Point at what to change.",
      body: "DJL opens the agent's work in a browser tab beside the chat. Select part of the page, write a note, and the agent gets it with a screenshot.",
      points: [
        "Browser, terminal and files open in tabs next to the chat",
        "Notes go to the agent with the part of the page you picked",
        "Every file change is listed with undo and review",
      ],
      alt: "Recording: selecting a section of a page in DJL's browser tab and writing a note for the agent",
    },
  },
  tour: {
    eyebrow: "How it works",
    dim: "From one sentence",
    bright: "to a finished change.",
    steps: [
      {
        shot: "build",
        title: "Ask in plain words",
        body: "Pick a project, type what you want and send. The agent reads the code and starts working.",
        alt: "Recording: typing a request in DJL, sending it, and the agent working until it is done",
      },
      {
        shot: "effort",
        title: "Choose how hard it thinks",
        body: "Drag the effort slider from faster to smarter for the model you picked.",
        alt: "Recording: dragging the effort slider in the model picker",
      },
      {
        shot: "approve",
        title: "Approve what matters",
        body: "When an agent wants to run a command you see it first. Approve once, allow it for the session, or decline.",
        alt: "Recording: an agent asking to run a git command and the choices to approve or decline it",
      },
    ],
  },
  phone: {
    eyebrow: "Phone",
    alts: [
      "Recording of the DJL phone app: picking Claude, typing a request and getting the finished answer",
      "Recording of the DJL phone app: approving a command from the phone",
    ],
  },
  bento: {
    eyebrow: "Features",
    cards: {
      plugins: {
        title: "Plugins",
        body: "Connect GitHub, Linear, Notion, Sentry, Stripe and more, so every agent can work across your tools.",
        alt: "The Plugins page listing GitHub, Linear, Notion, Sentry, Vercel, Supabase, Stripe, PayPal and WordPress",
      },
      local: {
        alt: "The Local Models page recommending a model that fits this computer's memory",
      },
      servers: {
        title: "Your servers",
        body: "Register a VPS or SSH host and agents can work on it. Load, memory and disk are in view.",
        alt: "The Servers page showing one reachable server with its load, memory and disk",
      },
      buddies: {
        title: "Buddies",
        body: "A buddy is an AI helper with its own name, soul and skills. Make one in a minute.",
        alt: "Creating a buddy named Sol with a character, a colour and a description of how it works",
      },
      terminal: {
        title: "Terminal built in",
        body: "Run commands next to the chat, or start Codex, Claude Code, Cursor, OpenCode, Kimi or Grok in a terminal tab.",
        alt: "A terminal tab in DJL after a passing test run, with the menu for launching an agent's own command-line tool",
      },
    },
  },
  privacy: {
    eyebrow: "Privacy",
    dim: "Your work stays",
    bright: "on your computer.",
    points: [
      {
        title: "Runs on your machine",
        body: "Projects, task history and credentials stay on your computer unless the provider you pick needs context to do the task.",
      },
      {
        title: "No analytics",
        body: "DJL has no analytics, and PRIVACY.md lists every connection it makes.",
      },
      {
        title: "Open source",
        body: "The whole app is MIT licensed. Read the code, build it yourself, or change it.",
      },
      {
        title: "Encrypted phone link",
        body: "The phone app pairs with your computer over an end-to-end encrypted channel.",
      },
    ],
    link: "Read PRIVACY.md",
  },
  gallery: {
    eyebrow: "Anywhere",
    dim: "One window,",
    bright: "wherever you work.",
    body: "A studio, a kitchen table or a laptop on the sofa. DJL is a single app on the computer you already have.",
    credit: "Photographs: Unsplash, released as CC0, from Wikimedia Commons.",
    alts: {
      setup: "A desktop computer on a wooden desk",
      glow: "A half-closed laptop glowing in a dark room",
      mug: "A laptop, a keyboard and a mug on a wooden table",
      cactus: "A laptop on a desk next to a flowering cactus",
      candle: "A laptop beside a candle on a rough wooden table",
      artist: "Brushes and pencils on an artist's desk",
      window: "A computer on a desk in front of a window over a city",
      typing: "Hands typing on a laptop",
      gadgets: "A keyboard, a tablet and a phone laid out on a white desk",
    },
  },
  rail: "Sections of this page",
  footer: {
    tagline: "The desktop home for your AI agents.",
    remote: "DJL Remote",
    privacy: "Privacy",
    license: "MIT license",
    legal: "More",
  },
};

export type FrontCopy = typeof en;

const zh: FrontCopy = {
  skip: "跳到正文",
  meta: {
    title: "DJL：AI 智能体的桌面之家",
    description:
      "DJL 是一款免费开源的 AI 智能体桌面应用，支持 macOS 和 Windows。把 Claude Code、Codex、Gemini 等你已经在用的智能体放在一起运行，额度用完也能继续工作，还能用手机随时查看。",
    ogAlt: "DJL 桌面应用：左边是对话，右边是智能体做好的页面",
    summary:
      "DJL 是一款免费开源（MIT）的桌面应用，支持 macOS 和 Windows，把 Claude Code、Codex、Gemini、OpenCode、Cursor、Grok 等你已经在用的 AI 编程智能体放进同一个窗口，使用你自己的订阅或 API 密钥。",
  },
  nav: {
    label: "主导航",
    home: "DJL 首页",
    privacy: "隐私",
    faq: "常见问题",
    language: "English",
  },
  hero: {
    shotAlt: "Mac 上的 DJL：左边是和 Claude 的对话，右边的浏览器标签页里是它做好的商店页面",
    cards: ["模型选择器，思考强度调到了 Ultracode", "智能体在运行命令前请求批准"],
    secondary: "阅读文档",
  },
  ai: {
    eyebrow: "支持",
    dim: "你已经付费的 AI，",
    bright: "直接带进来。",
    body: "DJL 用你自己的登录或 API 密钥，运行这些公司的官方工具和套餐。",
    note: "名称和标志归各自所有者所有。DJL 与它们没有隶属关系，也未获得其认可。",
    pause: "暂停滚动的名称",
    play: "播放滚动的名称",
  },
  rows: {
    agents: {
      eyebrow: "智能体",
      points: ["一个选择器，切换所有模型和思考强度", "通过 Ollama 和 LM Studio 使用本地模型"],
      alt: "录屏：模型选择器在 Codex、Cursor 和 Claude 的模型之间切换",
    },
    accounts: {
      eyebrow: "账号",
      points: ["每个已登录账号的剩余额度一目了然", "支持 Claude Code 和 Codex，也可以关闭"],
      alt: "设置页显示一个 Codex 账号的 5 小时额度还剩 89%，以及自动切换账号的开关",
    },
    groups: {
      eyebrow: "多智能体",
      alt: "DJL 手机应用的录屏：多个智能体的群聊",
    },
    preview: {
      eyebrow: "预览",
      dim: "看看它做了什么，",
      bright: "指出哪里要改。",
      body: "DJL 会在对话旁边的浏览器标签页里打开智能体的成果。选中页面的一部分，写一句备注，智能体会连同截图一起收到。",
      points: [
        "浏览器、终端和文件都在对话旁边的标签页里",
        "备注会带着你选中的页面区域发给智能体",
        "每一处文件改动都会列出来，可以撤销和审查",
      ],
      alt: "录屏：在 DJL 的浏览器标签页里选中页面的一个区域，并给智能体写备注",
    },
  },
  tour: {
    eyebrow: "使用方式",
    dim: "从一句话，",
    bright: "到改好的代码。",
    steps: [
      {
        shot: "build",
        title: "用大白话提需求",
        body: "选一个项目，写下你想要的，发送。智能体会读代码并开始工作。",
        alt: "录屏：在 DJL 里输入需求并发送，智能体一直工作到完成",
      },
      {
        shot: "effort",
        title: "决定它想多深",
        body: "拖动思考强度滑块，在更快和更聪明之间为所选模型取舍。",
        alt: "录屏：在模型选择器里拖动思考强度滑块",
      },
      {
        shot: "approve",
        title: "重要的事由你批准",
        body: "智能体要运行命令时，你会先看到它。可以批准一次、本次会话一直允许，或者拒绝。",
        alt: "录屏：智能体请求运行一条 git 命令，以及批准或拒绝的选项",
      },
    ],
  },
  phone: {
    eyebrow: "手机",
    alts: [
      "DJL 手机应用的录屏：选择 Claude，输入需求，收到完成的结果",
      "DJL 手机应用的录屏：在手机上批准一条命令",
    ],
  },
  bento: {
    eyebrow: "功能",
    cards: {
      plugins: {
        title: "插件",
        body: "连接 GitHub、Linear、Notion、Sentry、Stripe 等工具，让每个智能体都能跨工具工作。",
        alt: "插件页面，列出 GitHub、Linear、Notion、Sentry、Vercel、Supabase、Stripe、PayPal 和 WordPress",
      },
      local: {
        alt: "本地模型页面，推荐适合这台电脑内存的模型",
      },
      servers: {
        title: "你的服务器",
        body: "登记一台 VPS 或 SSH 主机，智能体就能在上面工作。负载、内存和磁盘一眼可见。",
        alt: "服务器页面，显示一台可连接的服务器及其负载、内存和磁盘",
      },
      buddies: {
        title: "伙伴",
        body: "伙伴是有自己名字、性格和技能的 AI 助手，一分钟就能创建一个。",
        alt: "创建名为 Sol 的伙伴：选择形象、颜色，并描述它的工作方式",
      },
      terminal: {
        title: "内置终端",
        body: "在对话旁边运行命令，或者在终端标签页里启动 Codex、Claude Code、Cursor、OpenCode、Kimi 或 Grok。",
        alt: "DJL 里的终端标签页，测试已通过，旁边是启动各智能体命令行工具的菜单",
      },
    },
  },
  privacy: {
    eyebrow: "隐私",
    dim: "你的工作，",
    bright: "留在你的电脑上。",
    points: [
      {
        title: "在你的电脑上运行",
        body: "项目、任务记录和凭据都保存在你的电脑上，除非你选择的服务商需要上下文来完成任务。",
      },
      {
        title: "没有统计分析",
        body: "DJL 没有任何统计分析，PRIVACY.md 列出了它建立的每一个连接。",
      },
      {
        title: "开源",
        body: "整个应用采用 MIT 许可。你可以阅读代码、自己构建，或者修改它。",
      },
      {
        title: "手机连接全程加密",
        body: "手机应用通过端到端加密通道与你的电脑配对。",
      },
    ],
    link: "阅读 PRIVACY.md",
  },
  gallery: {
    eyebrow: "随处可用",
    dim: "一个窗口，",
    bright: "在哪里工作都行。",
    body: "工作室、餐桌，或者沙发上的笔记本。DJL 就是你现有电脑上的一个应用。",
    credit: "照片：Unsplash，以 CC0 发布，来自维基共享资源。",
    alts: {
      setup: "木桌上的一台台式电脑",
      glow: "昏暗房间里半合着、发着光的笔记本电脑",
      mug: "木桌上的笔记本电脑、键盘和马克杯",
      cactus: "书桌上的笔记本电脑，旁边是一盆开花的仙人掌",
      candle: "粗木桌上的笔记本电脑和一支蜡烛",
      artist: "画家书桌上的画笔和铅笔",
      window: "窗前书桌上的电脑，窗外是城市",
      typing: "在笔记本电脑上打字的双手",
      gadgets: "白色桌面上摆放整齐的键盘、平板和手机",
    },
  },
  rail: "本页各部分",
  footer: {
    tagline: "AI 智能体的桌面之家。",
    remote: "DJL Remote",
    privacy: "隐私",
    license: "MIT 许可",
    legal: "更多",
  },
};

export const frontCopy: Record<Locale, FrontCopy> = { en, zh };
