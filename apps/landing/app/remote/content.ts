import type { Locale } from "../content";

// Copy for /remote and /en/remote. Every claim traces to the repo: PRIVACY.md and
// docs/remote/architecture.md (pairing, encryption, relay), docs/mobile-store-submission.md (phone
// app, languages) and the app itself. Both languages must say the same things.

export const SITE_URL = "https://slcor.com";
export const SOURCE_URL = "https://github.com/Anthonysu798/DJL";
export const PHONE_SOURCE_URL = `${SOURCE_URL}/tree/main/apps/mobile`;
export const PRIVACY_URL = `${SOURCE_URL}/blob/main/PRIVACY.md`;

export type ClipName = "approve" | "new" | "group" | "buddies";

type Step = { clip: ClipName; tag: string; title: string; body: string; alt: string };

export type RemoteContent = {
  htmlLang: string;
  meta: { title: string; description: string; ogAlt: string };
  announcement: {
    label: string;
    text: string;
    fallback: string;
    action: string;
    close: string;
  };
  nav: {
    label: string;
    tour: string;
    features: string;
    privacy: string;
    setup: string;
    faq: string;
    download: string;
    github: string;
    menu: string;
    close: string;
    home: string;
  };
  hero: {
    title: readonly [string, string];
    body: string;
    watch: string;
    fact: string;
    clipAlt: string;
  };
  get: { mac: string; windows: string; send: string; sent: string };
  controls: { play: string; pause: string };
  ai: { title: string; body: string; note: string; pause: string; play: string };
  tour: { title: string; body: string; caption: string; steps: readonly Step[] };
  gallery: { title: string; end: string; alts: readonly string[] };
  more: {
    title: string;
    usage: { title: string; body: string; alt: string };
    dock: { title: string; body: string; alt: string };
    direct: { title: string; body: string };
    server: { title: string; body: string };
    languages: { title: string; body: string };
  };
  privacy: {
    title: string;
    body: string;
    phone: string;
    relay: string;
    computer: string;
    message: string;
    facts: readonly { title: string; body: string }[];
    link: string;
  };
  setup: {
    title: string;
    steps: readonly { title: string; body: string }[];
    sourceLink: string;
  };
  facts: { title: string; summary: string; rows: readonly { term: string; value: string }[] };
  faq: { title: string; items: readonly { q: string; a: string }[] };
  cta: { title: readonly [string, string]; body: string; alt: string };
  footer: {
    product: string;
    desktop: string;
    remote: string;
    changelog: string;
    learn: string;
    docs: string;
    open: string;
    license: string;
    privacy: string;
    language: string;
    copyright: string;
  };
};

const en: RemoteContent = {
  htmlLang: "en",
  meta: {
    title: "DJL Remote: run your AI agents from your phone",
    description:
      "DJL Remote is the free, open-source phone app to follow, approve and start work by Claude, Codex, Gemini and other AI agents on your own computer.",
    ogAlt: "DJL Remote on an iPhone: a list of AI agents, one waiting for approval",
  },
  announcement: {
    label: "News",
    text: "DJL {version} is out",
    fallback: "DJL is free and open source",
    action: "See what changed",
    close: "Close this message",
  },
  nav: {
    label: "Main",
    tour: "Tour",
    features: "Features",
    privacy: "Privacy",
    setup: "Setup",
    faq: "Questions",
    download: "Get DJL",
    github: "DJL on GitHub",
    menu: "Open menu",
    close: "Close menu",
    home: "DJL home",
  },
  hero: {
    title: ["Step outside.", "Your AI keeps working."],
    body: "DJL Remote puts every AI agent on your computer in your pocket. See what they are doing, say yes when they ask, and hand over the next job from anywhere.",
    watch: "Watch it work",
    fact: "Free and open source. Uses the AI accounts you already have.",
    clipAlt:
      "The DJL phone app. Claude asks to put a new checkout on a preview link, a tap on Approve lets it continue, and the finished answer arrives in the chat.",
  },
  get: {
    mac: "Download for Mac",
    windows: "Download for Windows",
    send: "Send to my computer",
    sent: "Link copied",
  },
  controls: { play: "Play the recording", pause: "Pause the recording" },
  ai: {
    title: "Works with the AI you already trust",
    body: "Sign in or add a key once on your computer. They all show up on your phone.",
    note: "Names and logos belong to their owners. DJL is independent and not endorsed by them.",
    pause: "Pause the moving logos",
    play: "Move the logos",
  },
  tour: {
    title: "What you can do from your phone",
    body: "Four things people reach for first.",
    caption: "Recorded in the real app with sample chats.",
    steps: [
      {
        clip: "approve",
        tag: "Your turn",
        title: "Say yes from the sidewalk",
        body: "An agent stops and asks before it does something that matters. Read one line, tap Approve, and it picks up where it left off.",
        alt: "Approving a request from the chat list, then watching Claude finish the job.",
      },
      {
        clip: "new",
        tag: "Working",
        title: "Hand over the next job",
        body: "Pick who does the work, type what you want, and put the phone away. It runs on your computer, with your files.",
        alt: "Choosing Claude, typing “Add dark mode to the store” and getting the finished answer.",
      },
      {
        clip: "group",
        tag: "To check",
        title: "Ask the whole team at once",
        body: "Put Claude, Codex, Gemini and Grok in one chat. Everyone answers, or you call on one of them with @.",
        alt: "A group chat where four AI agents each report on a product launch.",
      },
      {
        clip: "buddies",
        tag: "On duty",
        title: "Keep a few buddies around",
        body: "A buddy is an agent with one job, like a morning brief or a bug catcher. One look tells you who is busy and who needs you.",
        alt: "The Buddies tab: four small characters, each with a job and a status.",
      },
    ],
  },
  gallery: {
    title: "Your computer stays on the desk.",
    end: "You don’t have to.",
    alts: [
      "A still lake that mirrors the clouds",
      "People at tables outside a street café",
      "Two people walking at dusk",
      "A green camper van parked between trees",
      "A dog sitting in front of a lake",
      "Three people walking along a beach",
      "Friends at a café window above a city",
    ],
  },
  more: {
    title: "The rest of the app is just as calm",
    usage: {
      title: "Know what is left",
      body: "Every AI account you use, how much of its limit is left, and when it resets.",
      alt: "Usage cards for Codex and Claude with the share left and the time until reset.",
    },
    dock: {
      title: "Choose who does the work",
      body: "Switch AI or model right above the message box. Each one uses your own login.",
      alt: "The message box with a row of AI agents above it and Claude selected.",
    },
    direct: {
      title: "Straight to your computer",
      body: "On the same Wi-Fi or your Tailscale network, the phone skips the relay and connects directly.",
    },
    server: {
      title: "Or to a server that never sleeps",
      body: "Put DJL on a Linux machine and pair it with a code. Close the laptop and the work goes on.",
    },
    languages: {
      title: "Speaks seven languages",
      body: "The app follows the language your phone is set to.",
    },
  },
  privacy: {
    title: "Only your two devices can read it",
    body: "A message is locked on your phone and opened on your computer. The relay in the middle passes it along and cannot read it.",
    phone: "Your phone",
    relay: "Relay",
    computer: "Your computer",
    message: "Approve the change",
    facts: [
      {
        title: "Fresh keys every time",
        body: "Each connection makes new keys with X25519, and messages use AES-256-GCM. Your devices keep their own private keys.",
      },
      {
        title: "A code that expires",
        body: "The pairing code lasts five minutes and carries a secret the relay never sees.",
      },
      {
        title: "One phone per computer",
        body: "Pair a new phone and the old one is cut off.",
      },
    ],
    link: "Read what the relay can and cannot see",
  },
  setup: {
    title: "Set up in three steps",
    steps: [
      {
        title: "Install DJL on your computer",
        body: "It runs on Mac and Windows. Sign in to the AI tools you already use.",
      },
      {
        title: "Open Settings, then Remote",
        body: "A QR code is waiting there. It works for five minutes, and you can make a new one any time.",
      },
      {
        title: "Scan it with the phone app",
        body: "You do this once, then your phone reconnects by itself. The app is not in the app stores yet: for now you build it from the source.",
      },
    ],
    sourceLink: "Build the phone app",
  },
  facts: {
    title: "DJL Remote at a glance",
    summary:
      "DJL Remote is the phone app for DJL, a free, open-source workspace for AI agents. It lets you follow, approve and start work that Claude Code, Codex, Gemini, Grok and other agents do on your own computer, over an end-to-end encrypted connection.",
    rows: [
      { term: "Price", value: "Free, MIT license" },
      { term: "Phone", value: "iPhone and Android, built from source for now" },
      { term: "Computer", value: "macOS 13 or later, Windows x64, Linux servers" },
      { term: "Connects by", value: "Encrypted relay, Wi-Fi or Tailscale" },
      { term: "Encryption", value: "X25519 and AES-256-GCM, end to end" },
      { term: "Account needed", value: "None for DJL. You use your own AI logins" },
    ],
  },
  faq: {
    title: "Questions people ask",
    items: [
      {
        q: "What is DJL Remote?",
        a: "DJL Remote is the phone app for DJL, a free, open-source workspace for AI agents. You use it to follow, approve and start work that agents such as Claude Code, Codex, Gemini and Grok do on your own computer.",
      },
      {
        q: "Does my computer have to stay on?",
        a: "Yes. The agents run on your computer, so it has to be awake. DJL can keep a Mac or Windows computer awake for you. If you would rather close the laptop, put DJL on a Linux server and pair that instead.",
      },
      {
        q: "Which AI tools does it work with?",
        a: "Claude Code, Codex (with your ChatGPT plan), Gemini, Grok, Cursor, GitHub Copilot, OpenCode, Kimi, Qwen and more. Coding plans for GLM, DeepSeek, Doubao and MiniMax work too. You sign in to them on your computer, and DJL uses those logins.",
      },
      {
        q: "How much does it cost?",
        a: "Nothing. DJL and the phone app are free and open source under the MIT license. You only pay for the AI plans you already use.",
      },
      {
        q: "Can anyone else read my chats?",
        a: "Chats between your phone and your computer are end-to-end encrypted, and only those two devices hold the keys. The relay sees routing details such as device IDs and your IP address, and never the messages. What an agent sends to its own AI provider follows that provider’s terms.",
      },
      {
        q: "Where do I get the phone app?",
        a: "The phone app is open source in the DJL repository, and you can build it for iPhone or Android from there. It is not in the App Store or on Google Play yet.",
      },
      {
        q: "Can I use it without the relay?",
        a: "Yes. In Settings, then Remote, choose LAN. The phone then connects straight to your computer over the same Wi-Fi or over Tailscale.",
      },
      {
        q: "What if I lose my phone?",
        a: "On your computer, open Settings, then Remote, and choose “Pair another iPhone”. That disconnects the old phone right away.",
      },
    ],
  },
  cta: {
    title: ["Leave the desk.", "The work comes with you."],
    body: "Install DJL on your computer, pair your phone once, and go.",
    alt: "The DJL phone app in dark mode, with one agent waiting for approval and one still working.",
  },
  footer: {
    product: "Product",
    desktop: "DJL for desktop",
    remote: "DJL Remote",
    changelog: "Changelog",
    learn: "Learn",
    docs: "Docs",
    open: "Open source",
    license: "MIT license",
    privacy: "Privacy",
    language: "中文",
    copyright: "© 2026 DJL",
  },
};

const zh: RemoteContent = {
  htmlLang: "zh-CN",
  meta: {
    title: "DJL Remote：用手机指挥你的 AI 智能体",
    description:
      "DJL Remote 是 DJL 的手机应用，免费开源。随时查看、批准、发起 Claude Code、Codex、Gemini、Grok 等 AI 智能体在你自己电脑上的工作，全程端到端加密。",
    ogAlt: "iPhone 上的 DJL Remote：AI 智能体列表，其中一个正等待批准",
  },
  announcement: {
    label: "最新消息",
    text: "DJL {version} 已发布",
    fallback: "DJL 免费开源",
    action: "查看更新",
    close: "关闭这条消息",
  },
  nav: {
    label: "主导航",
    tour: "演示",
    features: "功能",
    privacy: "隐私",
    setup: "上手",
    faq: "常见问题",
    download: "下载 DJL",
    github: "GitHub 上的 DJL",
    menu: "打开菜单",
    close: "关闭菜单",
    home: "DJL 首页",
  },
  hero: {
    title: ["出门走走，", "AI 继续干活。"],
    body: "DJL Remote 把你电脑上的每个 AI 智能体装进口袋。看它们在做什么，需要时点头，随时随地交代下一件事。",
    watch: "看看效果",
    fact: "免费开源，直接用你已有的 AI 账号。",
    clipAlt:
      "DJL 手机应用。Claude 请求把新的结账页放到预览链接，点一下批准，它继续完成工作，结果出现在对话里。",
  },
  get: {
    mac: "下载 Mac 版",
    windows: "下载 Windows 版",
    send: "发送到我的电脑",
    sent: "链接已复制",
  },
  controls: { play: "播放录屏", pause: "暂停录屏" },
  ai: {
    title: "你信任的 AI，都能用",
    body: "在电脑上登录或填一次密钥，手机上就全都有。",
    note: "名称和标志归各自所有者所有。DJL 是独立项目，未获其背书。",
    pause: "暂停滚动的标志",
    play: "让标志滚动",
  },
  tour: {
    title: "在手机上能做什么",
    body: "大家最先用到的四件事。",
    caption: "在真实应用中录制，对话为示例。",
    steps: [
      {
        clip: "approve",
        tag: "轮到你",
        title: "走在路上也能点头",
        body: "遇到要紧的操作，智能体会先停下来问你。看一行字，点一下批准，它就接着往下做。",
        alt: "在聊天列表里批准请求，然后看着 Claude 完成工作。",
      },
      {
        clip: "new",
        tag: "进行中",
        title: "交代下一件事",
        body: "选好由谁来做，写下你要什么，然后收起手机。工作在你的电脑上进行，用的是你的文件。",
        alt: "选择 Claude，输入“给商店加上深色模式”，收到完成的结果。",
      },
      {
        clip: "group",
        tag: "待查看",
        title: "一次问遍整个团队",
        body: "把 Claude、Codex、Gemini 和 Grok 拉进同一个群。大家都会回答，也可以用 @ 只问其中一个。",
        alt: "群聊里四个 AI 智能体分别汇报产品发布的进展。",
      },
      {
        clip: "buddies",
        tag: "值班中",
        title: "养几个小伙伴",
        body: "每个伙伴只做一件事，比如晨间简报，或者捉虫。看一眼就知道谁在忙，谁在等你。",
        alt: "伙伴页面：四个小角色，各有工作和状态。",
      },
    ],
  },
  gallery: {
    title: "电脑留在桌上。",
    end: "你不必。",
    alts: [
      "倒映着云朵的平静湖面",
      "坐在街边咖啡馆外的人们",
      "黄昏时并肩行走的两个人",
      "停在树丛间的绿色露营车",
      "坐在湖边的狗",
      "沿着海滩散步的三个人",
      "在咖啡馆窗边俯瞰城市的朋友们",
    ],
  },
  more: {
    title: "应用的其他部分同样安静好用",
    usage: {
      title: "还剩多少，一看就知道",
      body: "你用的每个 AI 账号，还剩多少额度，什么时候重置。",
      alt: "Codex 和 Claude 的用量卡片，显示剩余比例和重置时间。",
    },
    dock: {
      title: "由谁来做，你来选",
      body: "在输入框上方就能切换 AI 和模型，每一个都用你自己的登录。",
      alt: "输入框上方的一排 AI 智能体，已选中 Claude。",
    },
    direct: {
      title: "直连你的电脑",
      body: "在同一个 Wi-Fi 或你的 Tailscale 网络里，手机不经过中继，直接连接。",
    },
    server: {
      title: "也能连不休眠的服务器",
      body: "把 DJL 装到 Linux 机器上，用配对码连接。合上笔记本，工作照常继续。",
    },
    languages: {
      title: "会说七种语言",
      body: "应用跟随你手机设置的语言。",
    },
  },
  privacy: {
    title: "只有你的两台设备能读",
    body: "消息在手机上加锁，在电脑上打开。中间的中继只负责传递，读不到内容。",
    phone: "你的手机",
    relay: "中继",
    computer: "你的电脑",
    message: "批准这次改动",
    facts: [
      {
        title: "每次都用新密钥",
        body: "每次连接都用 X25519 生成新密钥，消息用 AES-256-GCM 加密。私钥只留在各自的设备上。",
      },
      {
        title: "会过期的配对码",
        body: "配对码五分钟后失效，里面带有中继永远看不到的密钥。",
      },
      {
        title: "一台电脑只认一部手机",
        body: "配对新手机后，旧手机立即断开。",
      },
    ],
    link: "看看中继能看到什么、看不到什么",
  },
  setup: {
    title: "三步上手",
    steps: [
      {
        title: "在电脑上安装 DJL",
        body: "支持 Mac 和 Windows。登录你已经在用的 AI 工具。",
      },
      {
        title: "打开设置里的远程访问",
        body: "二维码就在那里，五分钟内有效，随时可以生成新的。",
      },
      {
        title: "用手机应用扫一扫",
        body: "只需要做一次，之后手机会自动重新连接。应用还没有上架应用商店，目前需要从源码自行构建。",
      },
    ],
    sourceLink: "构建手机应用",
  },
  facts: {
    title: "DJL Remote 一览",
    summary:
      "DJL Remote 是 DJL 的手机应用。DJL 是免费开源的 AI 智能体工作台。你可以用手机查看、批准和发起 Claude Code、Codex、Gemini、Grok 等智能体在你自己电脑上的工作，连接全程端到端加密。",
    rows: [
      { term: "价格", value: "免费，MIT 许可证" },
      { term: "手机", value: "iPhone 和 Android，目前需自行构建" },
      { term: "电脑", value: "macOS 13 或更高版本、Windows x64、Linux 服务器" },
      { term: "连接方式", value: "加密中继、Wi-Fi 或 Tailscale" },
      { term: "加密", value: "X25519 与 AES-256-GCM，端到端" },
      { term: "需要账号吗", value: "DJL 不需要账号，用你自己的 AI 登录" },
    ],
  },
  faq: {
    title: "大家常问的问题",
    items: [
      {
        q: "DJL Remote 是什么？",
        a: "DJL Remote 是 DJL 的手机应用。DJL 是免费开源的 AI 智能体工作台。你可以用手机查看、批准和发起 Claude Code、Codex、Gemini、Grok 等智能体在你自己电脑上的工作。",
      },
      {
        q: "电脑必须一直开着吗？",
        a: "是的。智能体在你的电脑上运行，所以电脑要保持唤醒。DJL 可以让 Mac 或 Windows 电脑保持唤醒。如果想合上笔记本，可以把 DJL 装到 Linux 服务器上，再与它配对。",
      },
      {
        q: "支持哪些 AI 工具？",
        a: "Claude Code、Codex（使用你的 ChatGPT 套餐）、Gemini、Grok、Cursor、GitHub Copilot、OpenCode、Kimi、Qwen 等。GLM、DeepSeek、豆包和 MiniMax 的编程套餐也可以用。你在电脑上登录，DJL 直接使用这些登录。",
      },
      {
        q: "多少钱？",
        a: "不花钱。DJL 和手机应用都免费，以 MIT 许可证开源。你只需要为已经在用的 AI 套餐付费。",
      },
      {
        q: "别人能看到我的对话吗？",
        a: "手机和电脑之间的对话是端到端加密的，只有这两台设备持有密钥。中继能看到设备 ID、IP 地址等路由信息，看不到消息内容。智能体发送给 AI 服务商的内容，遵循该服务商的条款。",
      },
      {
        q: "在哪里获取手机应用？",
        a: "手机应用在 DJL 的代码仓库里开源，你可以自行构建 iPhone 或 Android 版本。目前还没有上架 App Store 和 Google Play。",
      },
      {
        q: "可以不用中继吗？",
        a: "可以。在设置的远程访问里选择“局域网”，手机就会通过同一个 Wi-Fi 或 Tailscale 直接连接你的电脑。",
      },
      {
        q: "手机丢了怎么办？",
        a: "在电脑上打开设置里的远程访问，选择“配对另一台 iPhone”，旧手机会立即断开。",
      },
    ],
  },
  cta: {
    title: ["离开书桌，", "工作跟着你走。"],
    body: "在电脑上装好 DJL，手机配对一次，就可以出发。",
    alt: "深色模式的 DJL 手机应用，一个智能体等待批准，另一个仍在工作。",
  },
  footer: {
    product: "产品",
    desktop: "DJL 桌面版",
    remote: "DJL Remote",
    changelog: "更新日志",
    learn: "了解更多",
    docs: "文档",
    open: "开源",
    license: "MIT 许可证",
    privacy: "隐私",
    language: "English",
    copyright: "© 2026 DJL",
  },
};

export const remoteContent: Record<Locale, RemoteContent> = { en, zh };
