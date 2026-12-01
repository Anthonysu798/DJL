export type Locale = "en" | "zh";

// The curated local models DJL offers, mirrored by hand from
// apps/server/src/localModels/catalog.ts. This app builds standalone and is mirrored to its own
// deployment repository, so it cannot import from the server workspace; update both together.
//
// `agent: false` is `supportsToolCalls: false` there. Such a model chats but cannot drive tools,
// and handing it tool definitions stalls silently rather than erroring — which is the one thing a
// visitor must not have to discover by watching the agent hang.
// Mirrors apps/server/src/localModels/catalog.ts (minimum memory, Ollama download size, tool calls).
export const localModelCatalog = [
  { id: "qwen3-1.7b", name: "Qwen3 1.7B", minMemoryGb: 4, downloadGb: 1.4, agent: false },
  { id: "granite-4.1-3b", name: "Granite 4.1 3B", minMemoryGb: 8, downloadGb: 2.1, agent: true },
  { id: "qwen3.5-2b", name: "Qwen3.5 2B", minMemoryGb: 6, downloadGb: 2.7, agent: false },
  {
    id: "qwen2.5-coder-7b",
    name: "Qwen2.5 Coder 7B",
    minMemoryGb: 12,
    downloadGb: 4.7,
    agent: true,
  },
  {
    id: "qwen2.5-coder-14b",
    name: "Qwen2.5 Coder 14B",
    minMemoryGb: 24,
    downloadGb: 9,
    agent: true,
  },
  { id: "gpt-oss-20b", name: "GPT-OSS 20B", minMemoryGb: 24, downloadGb: 14, agent: true },
  { id: "qwen3-coder-30b", name: "Qwen3 Coder 30B", minMemoryGb: 48, downloadGb: 19, agent: true },
] as const;

// Weights are fractional gibibytes; a fixed decimal count would print "13.00 GB", which reads as
// precision the catalog does not claim.
export function formatGb(value: number): string {
  return `${Number(value.toFixed(2))} GB`;
}

export const content = {
  en: {
    htmlLang: "en",
    guide: {
      title: "Put DJL to work",
      lede: "How to give an agent a task, and how to run a model on your own computer.",
      toc: "On this page",
      resources: "Resources",
      sections: { use: "Using an agent", local: "Installing a local model" },
      use: {
        title: "Give an agent a task",
        body: "Every chat runs one of the agents you have signed in to, on your own computer, in the folder you choose.",
        steps: [
          {
            k: "Pick an agent and a model",
            v: "Open the model panel under the message box. Choose Claude Code, Codex, Gemini or another agent, then a model and how hard it should think.",
          },
          {
            k: "Choose where it works",
            v: "Use “Work in a project” to pick a folder. Without one, the chat goes to Recents.",
          },
          {
            k: "Decide what it may do",
            v: "Ask for approval asks before it edits files outside the project or uses the internet. Approve for me asks only about actions that look unsafe. Full access can use the internet and any file on your computer without asking.",
          },
          {
            k: "Review what changed",
            v: "When it finishes, a card lists every file it edited with the lines added and removed. Open the diff to check it, or undo the changes.",
          },
        ],
        note: "You can change how actions are approved in the middle of a chat. New Work chats with Claude or Codex start in Approve for me; other agents start by asking.",
      },
      local: {
        title: "Run a model on your own computer",
        body: "Install Ollama (or the LM Studio app) once. DJL checks what your computer can run, recommends a model and downloads it through Ollama, then you chat with it in a Local chat. No terminal needed.",
        desktopOnly: "Local model management is available in the DJL desktop app.",
        steps: [
          { k: "Open Settings → Local Models", v: "In the DJL desktop app." },
          {
            k: "See what fits",
            v: "DJL lists this computer's processor, graphics, memory and free disk space, and marks the best match.",
          },
          {
            k: "Install it with one button",
            v: "DJL downloads the model through your Ollama and starts Ollama first if it isn't running. If Ollama isn't installed yet, DJL links to ollama.com/download.",
          },
          {
            k: "Chat with it in Local",
            v: "Pick it under Local in the model panel. A Local chat streams straight from your own Ollama or LM Studio, and the conversation never leaves this computer.",
          },
        ],
        runtimeTitle: "Two runtimes",
        runtimes: [
          {
            k: "Ollama",
            v: "Install it from ollama.com. DJL finds it, starts it when a Local chat needs it, and downloads models through it.",
          },
          {
            k: "LM Studio",
            v: "Install the LM Studio app and load a model there. DJL chats with it while its local server runs.",
          },
        ],
        table: {
          title: "Curated models",
          caption:
            "DJL recommends one of these for your computer, and you can install any other. Download sizes are for Ollama.",
          model: "Model",
          memory: "Memory",
          download: "Download",
          drives: "Drives the agent",
          yes: "Yes",
          no: "Chat only",
        },
        warning: {
          title: "A Local chat is for conversation",
          body: "A Local chat is a plain conversation: local models answer questions and write text, but they don't edit files, run commands or read attachments there. For that kind of work, use an agent such as Claude Code or Codex.",
        },
        context: {
          title: "If the tools stop working",
          body: "A capable model still needs enough context loaded to use tools. When DJL says the model is chat-only at its current context, reload it with a larger context window and the tools come back.",
        },
        custom: {
          title: "Bringing your own model",
          body: "The curated list is a starting point, not a limit. Install any Ollama tag, LM Studio catalog ID, or exact Hugging Face model URL.",
        },
        privacy: {
          title: "What stays on your machine",
          body: "Inference runs locally: prompts, code context, and output are never sent to a hosted model provider. DJL connects only to fixed loopback addresses (127.0.0.1) and never exposes either runtime to your network. Tools you approve can still reach the network on their own.",
        },
      },
    },
    changelog: {
      title: "Every release, as it shipped",
      lede: "Read straight from the published GitHub releases. New versions appear here on their own, with no edit to this site.",
      current: "Current",
      prerelease: "Pre-release",
      viewOnGithub: "View release on GitHub",
      versions: "Versions",
      empty: "No releases have been published yet.",
      emptyHint: "The release feed could not be read just now. GitHub has the canonical list.",
      emptyAction: "Open releases on GitHub",
      // Marks a release whose notes exist only in English. Only the Chinese page shows it.
      englishOnly: "English only",
    },
    // The home page, in the manner of a product startup site: a short statement, the product at
    // work, then one feature per block. Every claim is in the v0.5.16 release notes or the README.
    home: {
      nav: {
        features: "Features",
        agents: "Agents",
        phone: "Phone",
        changelog: "Changelog",
        docs: "Docs",
        download: "Download",
        menu: "Menu",
        close: "Close menu",
        github: "DJL on GitHub",
      },
      hero: {
        title: "The desktop home for your AI agents.",
        sub: "DJL runs Claude Code, Codex and the other agents you already use, side by side on your own computer.",
        downloadMac: "Download for macOS",
        downloadWindows: "Download for Windows",
        mirrorLabel: "In mainland China:",
        mirrorMac: "macOS mirror",
        mirrorWindows: "Windows mirror",
        previewLabel: "Interactive preview of the DJL app",
        fact: "Free and open source (MIT) · macOS and Windows",
      },
      agents: {
        title: "Every agent you already use.",
        body: "Claude Code, Codex, Gemini, OpenCode, Cursor, Grok and more in one window. Sign in with your own subscriptions or API keys.",
        link: "Read the docs",
      },
      accounts: {
        title: "Keep working past the limit.",
        body: "Add several Claude Code or Codex accounts. When one hits its 5-hour or weekly limit, DJL moves the chat to the account with the most usage left and resends your message.",
        link: "See what's new",
        panel: {
          title: "Accounts",
          auto: "Switch accounts automatically at the limit",
          fiveHour: "5-hour",
          weekly: "Weekly",
          defaultBadge: "Default",
          limit: "Limit reached",
          rows: [
            { agent: "Claude Code", name: "Account 1", fiveHour: 100, weekly: 64 },
            { agent: "Claude Code", name: "Account 2", fiveHour: 18, weekly: 31 },
            { agent: "Codex", name: "Account 1", fiveHour: 42, weekly: 22 },
          ],
          toast:
            "Account 1 reached its 5-hour limit. This chat moved to Account 2 and your message was resent.",
        },
      },
      // Multi agents (Beta): every line below is a behaviour in docs/multi-agents.md.
      groups: {
        title: "Your agents, in one group chat.",
        body: "Put Claude Code, Codex, Gemini and your other agents in one group. @ one to do the work, or @all to hear from everyone.",
        demoLabel: "Example group chat in DJL",
        panel: {
          app: "Multi agents",
          groups: ["Launch week", "Pricing page", "Research"],
          join: "Join a group",
          ask: "@all The signup form feels slow. Any ideas?",
          claude: "Validation runs on every keystroke. Check on blur instead.",
          gemini: "The 1.2 MB hero image loads before the form. Lazy-load it.",
          pass: "Codex had nothing to add",
          go: "@Codex Go ahead with both.",
          editing: "Editing",
          file: "SignupForm.tsx",
          codex: "Done. The form checks on blur and the hero image loads lazily.",
          chip: "Changed 2 files · ran 1 command",
          reviewing: "Reviewing",
          review: "Checked Codex's change. It's right.",
          composer: "Message the group, or type @ to pick an agent",
          replay: "Replay",
        },
        points: [
          {
            title: "Ask one, or ask everyone",
            body: "@ an agent to do the work. With @all, every agent reads and proposes, and nothing changes until you pick an answer.",
          },
          {
            title: "They hand off and check",
            body: "An agent can @ another to pass the work on. Pick a reviewer, and every file change gets checked.",
          },
          {
            title: "Bring people in",
            body: "Invite a friend with a code to chat from the DJL phone app. Someone else's Claude Code can join too, running on their own computer.",
          },
        ],
      },
      mission: {
        title: "A group of agents, one goal.",
        body: "In Mission mode a group of agents plans the steps and works through them. Stop it whenever you like, or drop a step you don't need.",
        panel: {
          group: "Pricing page",
          members: "Claude Code, Codex, Gemini",
          mission: "Mission",
          goal: "Ship the new pricing page",
          stop: "Stop",
          steps: [
            { who: "Claude Code", text: "Draft the page copy", state: "done" },
            { who: "Codex", text: "Build the layout", state: "done" },
            { who: "Gemini", text: "Check it at phone width", state: "now" },
            { who: "Codex", text: "Write the tests", state: "next" },
          ],
          message: "The plan table overflows at 390px. Codex, can you let it scroll sideways?",
          drop: "Drop step",
        },
      },
      phone: {
        title: "Your desktop, in your pocket.",
        body: "Pair the DJL phone app over an end-to-end encrypted channel. Follow your chats, answer approvals, see every account's usage and post to social media with MultiPost.",
        panel: {
          device: "Studio Mac",
          awake: "Awake",
          approval: "Codex wants to run a command",
          command: "npm test -- checkout",
          approve: "Approve",
          deny: "Deny",
          usage: "Usage",
          usageLine: "Claude Code · Account 2",
          multipost: "MultiPost",
          multipostLine: "Launch clip scheduled for 09:00",
          chatTitle: "Pricing page",
          chatLine: "Gemini: checked it at phone width. Ready for your review.",
        },
      },
      grid: {
        title: "Everything in one window.",
        skills: {
          title: "Skills store",
          body: "Browse reviewed skills and install them in one click.",
          items: ["Documents", "Spreadsheets", "Slides", "Research"],
          installed: "Installed",
          install: "Install",
        },
        files: {
          title: "Files and images",
          body: "Attach screenshots, PDFs and Word files to any message.",
          files: ["screenshot.png", "q3-report.pdf", "brief.docx"],
          prompt: "Compare these and draft a summary",
        },
        local: {
          title: "Local models",
          body: "DJL checks what your computer can run and installs it with one button.",
          recommended: "Recommended for this computer",
          model: "Qwen2.5 Coder 7B",
          detail: "4.36 GB download · needs 16 GB memory",
          install: "Install with Ollama",
        },
      },
      changelog: {
        title: "Changelog",
        more: "See what's new in DJL",
        empty: "Release notes are published on GitHub.",
        moreCount: "and {n} more",
      },
      faq: {
        title: "Questions",
        items: [
          {
            q: "Is DJL free?",
            a: "Yes. DJL is open source under the MIT license. It works with the agent subscriptions and API keys you already have.",
          },
          {
            q: "Which computers does it run on?",
            a: "macOS 13 and newer on Apple Silicon and Intel, and Windows x64. Every download button fetches the newest published release.",
          },
          {
            q: "Which agents can I use?",
            a: "Claude Code, Codex, Gemini, OpenCode, Cursor, Grok, Kilo Code, Pi, Muse Code and GitHub Copilot, plus a Local chat with models you run in Ollama or LM Studio.",
          },
          {
            q: "How does account switching work?",
            a: "Add several Claude Code or Codex accounts in Settings → Accounts. When a chat's account reaches its 5-hour or weekly limit, DJL moves the chat to the signed-in account with the most usage left, carries the conversation over and resends your message. You can turn it off.",
          },
          {
            q: "Does my code leave my computer?",
            a: "Projects, task history and credentials stay on your computer unless the provider you pick needs context to do the task. DJL has no analytics, and PRIVACY.md lists every connection it makes.",
          },
        ],
      },
      cta: {
        title: "Try DJL now.",
        intel: "Intel Mac",
      },
      footer: {
        product: "Product",
        resources: "Resources",
        download: "Download",
        changelog: "Changelog",
        docs: "Docs",
        github: "GitHub",
        copyright: "© 2026 DJL",
      },
      // The hero window copies the DJL desktop app's current screens. Its words are the app's own
      // strings (apps/web/src/i18n/locales); only `run` is an example written for this page.
      models: {
        button: "Change model and reasoning",
        favorites: "Favorites",
        add: "Add an AI provider",
        search: "Search models...",
        noFavorites: "Star a model to keep it here.",
        noMatch: "No models match your search.",
        account: "Account",
        useForNew: "Use for new chats",
        defaultTag: "Default",
        signedOut: "Signed out",
        accounts: {
          main: "Main account",
          work: "Work",
        },
        star: "Add to favorites",
        unstar: "Remove from favorites",
        effort: "Effort",
        faster: "Faster",
        smarter: "Smarter",
        recommended: "Recommended",
        fastMode: "Fast mode",
        help: "About effort",
        note: "Higher effort thinks longer before answering. Ultracode also lets Claude plan multi-step workflows on its own.",
        noteBasic: "Higher effort thinks longer before answering.",
        levels: {
          none: "None",
          low: "Low",
          medium: "Medium",
          high: "High",
          xhigh: "Extra High",
          max: "Max",
          ultracode: "Ultracode",
        },
      },
      demo: {
        tabs: {
          newChat: "New chat",
          multiAgents: "Multi agents",
          newTab: "New tab",
          close: "Close tab",
        },
        rail: [
          "Projects",
          "Multi agents",
          "Social",
          "Shop",
          "Workspaces",
          "Automations",
          "Plugins",
          "Remote",
          "Settings",
        ],
        usage: "AI usage",
        account: "Account",
        sidebar: {
          notifications: "Notifications",
          search: "Search",
          newThread: "New thread",
          shop: "Shop",
          separateWindow: "Separate window ↗",
          multiAgents: "Multi agents",
          social: "Social",
          projects: "Projects",
          recents: "Recents",
        },
        project: "pricing-site",
        threads: ["Add a dark mode toggle", "Fix the failing signup test"],
        headline: "What should we work on?",
        modeLabel: "What kind of task",
        modes: {
          work: "Work",
          code: "Code",
        },
        topics: {
          work: [
            {
              label: "Documents",
              suggestions: [
                {
                  label: "Summarise a long document",
                  prompt:
                    "Summarise the document I share into one page: the main points, any decisions or deadlines, and three questions I should ask about it.",
                },
                {
                  label: "Write a weekly report",
                  prompt:
                    "Write a weekly report from my notes with three short sections: what got done, what is blocked and what is next. Keep it under 300 words and mark anything you had to guess.",
                },
                {
                  label: "Create a meeting notes template",
                  prompt:
                    "Create a reusable meeting notes template with sections for attendees, agenda, decisions, action items with owners and due dates.",
                },
                {
                  label: "Proofread and improve my writing",
                  prompt:
                    "Proofread the text I share. Fix spelling and grammar, make it clearer and more concise, and keep my tone. Show the changes you made.",
                },
              ],
            },
            {
              label: "Data",
              suggestions: [
                {
                  label: "Find trends in my sales sheet",
                  prompt:
                    "I will share a sales spreadsheet. Find the main trends, the best and worst months, and anything unusual, then summarise it in five bullet points with one simple chart.",
                },
                {
                  label: "Clean up a messy spreadsheet",
                  prompt:
                    "Clean up the spreadsheet I share: fix inconsistent dates and names, remove duplicate rows and list every change you made so I can check it.",
                },
                {
                  label: "Build a simple dashboard",
                  prompt:
                    "Turn my data into a one-page dashboard with three or four key numbers and two charts. If I have not shared data yet, use clearly labelled example numbers.",
                },
                {
                  label: "Compare two lists",
                  prompt:
                    "Compare the two lists I share and tell me which items appear in both, which are only in the first and which are only in the second.",
                },
              ],
            },
            {
              label: "Slides",
              suggestions: [
                {
                  label: "Turn notes into a slide deck",
                  prompt:
                    "Turn my notes into a 6-slide presentation with a title slide, one idea per slide and a short summary at the end.",
                },
                {
                  label: "Make a pitch deck outline",
                  prompt:
                    "Outline a 10-slide pitch deck for an idea I describe: problem, solution, who it is for, how it makes money, the team and the ask.",
                },
                {
                  label: "Create a training presentation",
                  prompt:
                    "Create a short training presentation that teaches a topic I name to beginners, with simple examples and a three-question quiz at the end.",
                },
                {
                  label: "Make a project update deck",
                  prompt:
                    "Make a 5-slide project update: progress so far, results, problems, next steps and what help I need.",
                },
              ],
            },
            {
              label: "Research",
              suggestions: [
                {
                  label: "Compare products before buying",
                  prompt:
                    "Compare the top options for a product I name. Make a table of price, main features, pros and cons, and tell me which one suits most people and why.",
                },
                {
                  label: "Research a topic for me",
                  prompt:
                    "Research a topic I name and give me a short briefing: the key facts, the main viewpoints and links to three trustworthy sources.",
                },
                {
                  label: "Understand a company",
                  prompt:
                    "Explain how a company I name makes money, who its main competitors are and what is changing in its market, in under 400 words.",
                },
                {
                  label: "Check if a claim is true",
                  prompt:
                    "Check whether a claim I paste is true. Show what reliable sources say, how confident you are and anything that is still unclear.",
                },
              ],
            },
            {
              label: "Emails",
              suggestions: [
                {
                  label: "Write a polite follow-up email",
                  prompt:
                    "Write a polite but clear follow-up email to someone who has not replied in a week. Include a subject line and leave blanks for names and dates.",
                },
                {
                  label: "Reply to a tricky message",
                  prompt:
                    "Help me reply to the message I paste. Keep it calm and professional, acknowledge their point and suggest a next step.",
                },
                {
                  label: "Ask for feedback on a draft",
                  prompt:
                    "Write a short email asking a colleague for feedback on my draft by a specific day, and make it easy for them to reply with just a few comments.",
                },
                {
                  label: "Announce a change to the team",
                  prompt:
                    "Write a friendly team announcement about a change I describe: what is changing, when, why it helps and who to ask with questions.",
                },
              ],
            },
            {
              label: "Planning",
              suggestions: [
                {
                  label: "Plan a project timeline",
                  prompt:
                    "Help me plan a project. Ask me three quick questions first, then make a timeline with milestones, owners and the riskiest step highlighted.",
                },
                {
                  label: "Make a to-do list from notes",
                  prompt:
                    "Turn my messy notes into a clear to-do list grouped by priority, with the first three things to do today at the top.",
                },
                {
                  label: "Plan a team event",
                  prompt:
                    "Plan a half-day team event for about 15 people: an agenda, a checklist of things to book and a rough budget with example costs.",
                },
                {
                  label: "Prepare for a meeting",
                  prompt:
                    "Help me prepare for an important meeting: the goal, the three points I must make, likely questions and short answers to each.",
                },
              ],
            },
          ],
          code: [
            {
              label: "Websites",
              suggestions: [
                {
                  label: "Build a personal website",
                  prompt:
                    "Build a simple personal website with a home page, an about page and a contact section. Make it look good on phones and explain how to open it.",
                },
                {
                  label: "Make a landing page",
                  prompt:
                    "Make a landing page for a product I describe, with a clear headline, three benefits, a short FAQ and a sign-up button.",
                },
                {
                  label: "Create a small business site",
                  prompt:
                    "Create a four-page website for a small business: home, services, about and contact, with opening hours and a map placeholder.",
                },
                {
                  label: "Build a to-do list web page",
                  prompt:
                    "Build a to-do list web page where I can add, tick off and delete tasks, and the list is still there when I reopen the page.",
                },
              ],
            },
            {
              label: "Apps",
              suggestions: [
                {
                  label: "Build a habit tracker app",
                  prompt:
                    "Build a simple habit tracker app where I can add habits, tick them off each day and see my streaks. Keep the design clean and save everything on this computer.",
                },
                {
                  label: "Make a budget calculator",
                  prompt:
                    "Make a small budget calculator: I enter my monthly income and expenses by category, and it shows what is left and a simple chart. Explain how to open it when you are done.",
                },
                {
                  label: "Create a quiz game for kids",
                  prompt:
                    "Create a colourful quiz game for children aged 8 to 10 with 10 multiple-choice questions, a score at the end and a button to play again.",
                },
                {
                  label: "Turn a spreadsheet into an app",
                  prompt:
                    "I will share a spreadsheet. Turn it into a small app where I can search, filter and add rows without opening the spreadsheet.",
                },
              ],
            },
            {
              label: "Fix a bug",
              suggestions: [
                {
                  label: "Find why a button does nothing",
                  prompt:
                    "A button in this project does nothing when I click it. Find out why, fix it, and explain the cause in one or two sentences.",
                },
                {
                  label: "Fix an error message",
                  prompt:
                    "I will paste an error message. Find where it comes from in this project, fix the cause and tell me how to check that it is gone.",
                },
                {
                  label: "Speed up a slow page",
                  prompt:
                    "One page in this project loads slowly. Find what makes it slow, fix the biggest cause and tell me how much faster it is.",
                },
                {
                  label: "Make it work on phones",
                  prompt:
                    "Make this website look right on phones: check each page at a small screen size and fix anything that overflows or is too small to tap.",
                },
              ],
            },
            {
              label: "Automations",
              suggestions: [
                {
                  label: "Rename a folder of photos",
                  prompt:
                    "Rename all the photos in a folder I choose by the date they were taken, like 2026-05-14 Beach 01.jpg. Show me the list of changes before you rename anything.",
                },
                {
                  label: "Tidy my Downloads folder",
                  prompt:
                    "Sort my Downloads folder into subfolders by file type (documents, images, videos, installers, other). Tell me what you will move before you move it.",
                },
                {
                  label: "Merge spreadsheets into one",
                  prompt:
                    "Combine all the spreadsheets in a folder into one sheet with the same columns, and add a column showing which file each row came from.",
                },
                {
                  label: "Make a daily summary script",
                  prompt:
                    "Write a script I can run each morning that lists the files I changed yesterday and makes a short summary note. Explain how to run it in plain words.",
                },
              ],
            },
            {
              label: "Code review",
              suggestions: [
                {
                  label: "Review my latest changes",
                  prompt:
                    "Review the latest changes in this project for bugs, confusing names and missing error handling. List the most important problems first.",
                },
                {
                  label: "Add tests to a feature",
                  prompt:
                    "Add tests for the main feature in this project, run them and tell me in plain words what they check and whether they pass.",
                },
                {
                  label: "Check for security problems",
                  prompt:
                    "Look through this project for common security problems such as secrets in the code or unchecked user input, and suggest fixes for the most serious ones.",
                },
                {
                  label: "Tidy up messy code",
                  prompt:
                    "Find the messiest part of this project and tidy it up without changing what it does, then explain what you improved.",
                },
              ],
            },
            {
              label: "Tech docs",
              suggestions: [
                {
                  label: "Write a README for my project",
                  prompt:
                    "Read this project and write a clear README: what it does, how to install it, how to run it and how to get help. Keep it short and friendly.",
                },
                {
                  label: "Explain this code simply",
                  prompt:
                    "Explain what this project does in plain language for someone who does not code, then list the main parts and what each one is for.",
                },
                {
                  label: "Document an API",
                  prompt:
                    "Write simple documentation for the API in this project: each endpoint, what to send, what comes back and one example for each.",
                },
                {
                  label: "Write setup steps",
                  prompt:
                    "Write step-by-step setup instructions a new teammate can follow on a fresh computer, including what to install first and how to check it works.",
                },
              ],
            },
          ],
        },
        placeholder: "What do you want DJL to help you with?",
        followUp: "Ask for follow-up changes",
        attach: "Add files",
        voice: "Dictate",
        send: "Send",
        workInProject: "Work in a project",
        handOff: "Hand off",
        menus: {
          accessTitle: "How should actions be approved?",
          ask: "Ask for approval",
          askDesc: "Always ask to edit external files and use the internet",
          auto: "Approve for me",
          autoDesc: "Only ask for actions detected as potentially unsafe",
          full: "Full access",
          fullDesc: "Unrestricted access to the internet and any file on your computer",
        },
        run: {
          title: "Speed up a slow page",
          working: "Working…",
          steps: [
            "Read src/pages/Pricing.tsx",
            "Ran npm run build",
            "Edited src/pages/Pricing.tsx",
            "Edited src/components/PlanCard.tsx",
          ],
          workedFor: "Worked for 38s",
          answer:
            "The pricing page was slow because it loaded all 1.9 MB of plan images before showing anything. Images now load as you scroll to them, and the plan list is built once instead of on every render. The page now loads in 1.1 s instead of 3.4 s.",
          edited: "Edited 2 files",
          undo: "Undo",
          review: "Review",
          changed: "2 files changed",
          previewOnly:
            "This page is a preview, so nothing runs here. In DJL, {agent} would start on this on your computer.",
          files: [
            {
              path: "src/pages/Pricing.tsx",
              added: 18,
              removed: 11,
            },
            {
              path: "src/components/PlanCard.tsx",
              added: 4,
              removed: 2,
            },
          ],
        },
      },
    },
  },

  zh: {
    htmlLang: "zh-CN",
    guide: {
      title: "让 DJL 开始工作",
      lede: "如何给智能体布置任务，以及如何在你自己的电脑上运行模型。",
      toc: "本页内容",
      resources: "资源",
      sections: { use: "使用智能体", local: "安装本地模型" },
      use: {
        title: "给智能体布置任务",
        body: "每个对话都由你已登录的一个智能体，在你自己的电脑上、在你选定的文件夹里运行。",
        steps: [
          {
            k: "选智能体和模型",
            v: "打开输入框下方的模型面板，选 Claude Code、Codex、Gemini 或其他智能体，再选模型和思考强度。",
          },
          { k: "选择工作位置", v: "用“项目工作”选一个文件夹。不选的话，对话会放进“最近”。" },
          {
            k: "决定它能做什么",
            v: "“请求批准”会在编辑项目外的文件或访问网络前先问你；“替我批准”只在操作看起来不安全时才问；“完全访问”可以不经询问访问网络和电脑上的任何文件。",
          },
          {
            k: "查看改了什么",
            v: "完成后，会有一张卡片列出它编辑过的每个文件以及增删的行数。可以打开差异检查，也可以撤销这些更改。",
          },
        ],
        note: "对话进行中也可以切换批准方式。用 Claude 或 Codex 新建的工作对话默认是“替我批准”；其他智能体默认会先请求批准。",
      },
      local: {
        title: "在你自己的电脑上运行模型",
        body: "先安装一次 Ollama（或 LM Studio 应用）。DJL 会判断你的电脑能运行什么，推荐一个模型并通过 Ollama 下载，然后你就可以在本地对话中使用它。无需终端。",
        desktopOnly: "本地模型管理只在 DJL 桌面应用中提供。",
        steps: [
          { k: "打开设置 → 本地模型", v: "在 DJL 桌面应用里。" },
          {
            k: "看看哪些合适",
            v: "DJL 会列出这台电脑的处理器、显卡、内存和剩余磁盘空间，并标出最合适的模型。",
          },
          {
            k: "一键安装",
            v: "DJL 会通过你的 Ollama 下载模型；如果 Ollama 没在运行，会先启动它。如果还没安装 Ollama，DJL 会给出 ollama.com/download 的链接。",
          },
          {
            k: "在本地对话中使用",
            v: "在模型面板的 Local 下选中它。本地对话直接从你自己的 Ollama 或 LM Studio 流式输出，对话内容不会离开这台电脑。",
          },
        ],
        runtimeTitle: "两种运行时",
        runtimes: [
          {
            k: "Ollama",
            v: "从 ollama.com 安装。DJL 会找到它，在本地对话需要时启动它，并通过它下载模型。",
          },
          {
            k: "LM Studio",
            v: "安装 LM Studio 应用并在其中加载模型。它的本地服务运行时，DJL 就能与它对话。",
          },
        ],
        table: {
          title: "精选模型",
          caption:
            "DJL 会根据你的电脑推荐其中一个，你也可以安装其他任何模型。下载体积按 Ollama 计算。",
          model: "模型",
          memory: "内存",
          download: "下载体积",
          drives: "可驱动智能体",
          yes: "可以",
          no: "仅对话",
        },
        warning: {
          title: "本地对话只用于对话",
          body: "本地对话就是纯对话：本地模型可以回答问题、撰写文字，但在这里不会编辑文件、运行命令或读取附件。这类工作请交给 Claude Code 或 Codex 等智能体。",
        },
        context: {
          title: "如果工具失效了",
          body: "即使模型本身够强，也需要加载足够的上下文才能使用工具。当 DJL 提示当前上下文下仅能对话时，请以更大的上下文窗口重新加载该模型，工具便会恢复。",
        },
        custom: {
          title: "使用你自己的模型",
          body: "精选列表只是起点，而非限制。你可以安装任意 Ollama 标签、LM Studio 目录 ID，或精确的 Hugging Face 模型链接。",
        },
        privacy: {
          title: "哪些内容留在你的设备上",
          body: "推理在本地进行：提示词、代码上下文与输出都不会发送给托管的模型服务商。DJL 只连接固定的本地回环地址（127.0.0.1），绝不会把任一运行时暴露到你的网络中。你批准的工具仍可自行访问网络。",
        },
      },
    },
    changelog: {
      title: "每一个发布版本",
      lede: "内容直接来自 GitHub 上已发布的版本。新版本会自动出现在这里，无需改动本站。",
      current: "当前版本",
      prerelease: "预发布",
      viewOnGithub: "在 GitHub 上查看",
      versions: "版本",
      empty: "尚未发布任何版本。",
      emptyHint: "暂时无法读取发布列表。GitHub 上有完整的版本记录。",
      emptyAction: "在 GitHub 上查看发布",
      englishOnly: "仅英文",
    },
    // 重构后的落地页 —— design.md 纸白设计系统。
    home: {
      nav: {
        features: "功能",
        agents: "智能体",
        phone: "手机",
        changelog: "更新日志",
        docs: "文档",
        download: "下载",
        menu: "菜单",
        close: "关闭菜单",
        github: "DJL 的 GitHub 仓库",
      },
      hero: {
        title: "你的 AI 智能体，都在这个桌面上。",
        sub: "DJL 让 Claude Code、Codex 和你已在使用的其他智能体，在你自己的电脑上并行工作。",
        downloadMac: "下载 macOS 版",
        downloadWindows: "下载 Windows 版",
        mirrorLabel: "中国大陆用户：",
        mirrorMac: "macOS 国内下载",
        mirrorWindows: "Windows 国内下载",
        previewLabel: "DJL 应用的交互式预览",
        fact: "免费开源（MIT）· 支持 macOS 与 Windows",
      },
      agents: {
        title: "你已在用的每一个智能体。",
        body: "Claude Code、Codex、Gemini、OpenCode、Cursor、Grok 等都在同一个窗口里。用你自己的订阅或 API 密钥登录。",
        link: "阅读文档",
      },
      accounts: {
        title: "额度用完，工作照常继续。",
        body: "添加多个 Claude Code 或 Codex 账号。当某个账号触及 5 小时或每周上限时，DJL 会把对话转到剩余额度最多的账号，并重新发送你的消息。",
        link: "查看更新内容",
        panel: {
          title: "账号",
          auto: "触及上限时自动切换账号",
          fiveHour: "5 小时",
          weekly: "每周",
          defaultBadge: "默认",
          limit: "已达上限",
          rows: [
            { agent: "Claude Code", name: "账号 1", fiveHour: 100, weekly: 64 },
            { agent: "Claude Code", name: "账号 2", fiveHour: 18, weekly: 31 },
            { agent: "Codex", name: "账号 1", fiveHour: 42, weekly: 22 },
          ],
          toast: "账号 1 已达 5 小时上限。此对话已转到账号 2，你的消息已重新发送。",
        },
      },
      groups: {
        title: "把你的智能体拉进一个群聊。",
        body: "把 Claude Code、Codex、Gemini 和其他智能体放进同一个群。@ 一个让它动手，或 @所有人 听听大家的想法。",
        demoLabel: "DJL 群聊示例",
        panel: {
          app: "多智能体",
          groups: ["上线周", "定价页", "调研"],
          join: "加入群组",
          ask: "@所有人 注册表单感觉很慢，有什么办法？",
          claude: "每次按键都在校验。改成失去焦点时再校验。",
          gemini: "1.2 MB 的首屏图片比表单先加载。改成懒加载。",
          pass: "Codex 没有补充",
          go: "@Codex 两个都照做。",
          editing: "正在编辑",
          file: "SignupForm.tsx",
          codex: "完成。表单改为失去焦点时校验，首屏图片改为懒加载。",
          chip: "改了 2 个文件 · 运行了 1 条命令",
          reviewing: "正在审查",
          review: "检查了 Codex 的改动，没问题。",
          composer: "给群里发消息，或输入 @ 选择智能体",
          replay: "重播",
        },
        points: [
          {
            title: "@ 一个，或 @所有人",
            body: "@ 一个智能体让它动手。@所有人 时，每个智能体只阅读并给出方案，在你选定之前不会改动任何文件。",
          },
          {
            title: "互相交接，互相检查",
            body: "智能体可以 @ 另一个，把工作交出去。指定一位审查者，每次改动文件都会被检查。",
          },
          {
            title: "把人也拉进来",
            body: "用邀请码邀请朋友，在 DJL 手机 App 里一起聊。别人的 Claude Code 也能加入，在他们自己的电脑上运行。",
          },
        ],
      },
      mission: {
        title: "一组智能体，一个目标。",
        body: "开启任务模式后，一组智能体会自己拆分步骤并逐一完成。你随时可以停下，也可以删掉不需要的步骤。",
        panel: {
          group: "定价页",
          members: "Claude Code、Codex、Gemini",
          mission: "任务",
          goal: "上线新的定价页",
          stop: "停止",
          steps: [
            { who: "Claude Code", text: "写页面文案", state: "done" },
            { who: "Codex", text: "搭建页面布局", state: "done" },
            { who: "Gemini", text: "在手机宽度下检查", state: "now" },
            { who: "Codex", text: "编写测试", state: "next" },
          ],
          message: "价格表在 390px 宽度下会溢出。Codex，可以让它横向滚动吗？",
          drop: "删除步骤",
        },
      },
      phone: {
        title: "把桌面装进口袋。",
        body: "DJL 手机 App 通过端到端加密通道与电脑配对。查看对话进度、处理审批、查看每个账号的用量，还能用 MultiPost 发布社交媒体内容。",
        panel: {
          device: "Studio Mac",
          awake: "保持唤醒",
          approval: "Codex 想运行一条命令",
          command: "npm test -- checkout",
          approve: "批准",
          deny: "拒绝",
          usage: "用量",
          usageLine: "Claude Code · 账号 2",
          multipost: "MultiPost",
          multipostLine: "发布视频已定时到 09:00",
          chatTitle: "定价页",
          chatLine: "Gemini：已在手机宽度下检查完毕，等你审查。",
        },
      },
      grid: {
        title: "一切都在一个窗口里。",
        skills: {
          title: "技能商店",
          body: "浏览审核过的技能，一键安装。",
          items: ["文档", "表格", "演示文稿", "调研"],
          installed: "已安装",
          install: "安装",
        },
        files: {
          title: "文件与图片",
          body: "在任何消息里附上截图、PDF 和 Word 文件。",
          files: ["screenshot.png", "q3-report.pdf", "brief.docx"],
          prompt: "比较这几份文件，写一份摘要",
        },
        local: {
          title: "本地模型",
          body: "DJL 会判断你的电脑能运行什么，并一键完成安装。",
          recommended: "推荐给这台电脑",
          model: "Qwen2.5 Coder 7B",
          detail: "下载 4.36 GB · 需要 16 GB 内存",
          install: "用 Ollama 安装",
        },
      },
      changelog: {
        title: "更新日志",
        more: "查看 DJL 的更新内容",
        empty: "发布说明发布在 GitHub 上。",
        moreCount: "另有 {n} 项更新",
      },
      faq: {
        title: "常见问题",
        items: [
          {
            q: "DJL 免费吗？",
            a: "免费。DJL 以 MIT 许可证开源，直接使用你已有的智能体订阅和 API 密钥。",
          },
          {
            q: "支持哪些电脑？",
            a: "macOS 13 及以上（Apple Silicon 与 Intel），以及 Windows x64。每个下载按钮都会获取最新发布的版本。",
          },
          {
            q: "可以用哪些智能体？",
            a: "Claude Code、Codex、Gemini、OpenCode、Cursor、Grok、Kilo Code、Pi、Muse Code 和 GitHub Copilot，以及用你在 Ollama 或 LM Studio 中运行的模型进行的本地对话。",
          },
          {
            q: "多账号自动切换是怎么工作的？",
            a: "在「设置 → 账号」中添加多个 Claude Code 或 Codex 账号。当对话所用账号触及 5 小时或每周上限时，DJL 会把对话转到剩余额度最多的已登录账号，带上完整对话并重新发送你的消息。这个功能可以关闭。",
          },
          {
            q: "我的代码会离开我的电脑吗？",
            a: "项目、任务记录和凭据都保存在你的电脑上，除非你选择的服务商需要上下文来完成任务。DJL 没有任何统计分析，PRIVACY.md 列出了它建立的每一个连接。",
          },
        ],
      },
      cta: {
        title: "现在就试试 DJL。",
        intel: "Intel 芯片 Mac",
      },
      footer: {
        product: "产品",
        resources: "资源",
        download: "下载",
        changelog: "更新日志",
        docs: "文档",
        github: "GitHub",
        copyright: "© 2026 DJL",
      },
      models: {
        button: "切换模型和思考强度",
        favorites: "收藏",
        add: "添加 AI 提供商",
        search: "搜索模型...",
        noFavorites: "给模型加星标，它就会出现在这里。",
        noMatch: "没有匹配的模型。",
        account: "账号",
        useForNew: "设为新聊天默认",
        defaultTag: "默认",
        signedOut: "未登录",
        accounts: {
          main: "主账号",
          work: "工作",
        },
        star: "加入收藏",
        unstar: "取消收藏",
        effort: "思考强度",
        faster: "更快",
        smarter: "更聪明",
        recommended: "推荐",
        fastMode: "快速模式",
        help: "关于思考强度",
        note: "强度越高，回答前思考得越久。Ultracode 还会让 Claude 自行规划多步骤的工作流程。",
        noteBasic: "强度越高，回答前思考得越久。",
        levels: {
          none: "无",
          low: "低",
          medium: "中",
          high: "高",
          xhigh: "超高",
          max: "最高",
          ultracode: "Ultracode",
        },
      },
      demo: {
        tabs: {
          newChat: "新对话",
          multiAgents: "多智能体",
          newTab: "新标签页",
          close: "关闭标签页",
        },
        rail: [
          "项目",
          "多智能体",
          "社交发布",
          "商城",
          "工作空间",
          "自动化",
          "插件",
          "远程",
          "设置",
        ],
        usage: "AI 用量",
        account: "账户",
        sidebar: {
          notifications: "通知",
          search: "搜索",
          newThread: "新建线程",
          shop: "商城",
          separateWindow: "独立窗口 ↗",
          multiAgents: "多智能体",
          social: "社交发布",
          projects: "项目",
          recents: "最近",
        },
        project: "pricing-site",
        threads: ["添加深色模式开关", "修复失败的注册测试"],
        headline: "我们应该做什么工作？",
        modeLabel: "任务类型",
        modes: {
          work: "工作",
          code: "代码",
        },
        topics: {
          work: [
            {
              label: "文档",
              suggestions: [
                {
                  label: "总结一份长文档",
                  prompt:
                    "把我发给你的文档浓缩成一页：主要内容、涉及的决定或截止日期，以及我应该就此提出的三个问题。",
                },
                {
                  label: "写一份周报",
                  prompt:
                    "根据我的笔记写一份周报，分三个小节：已完成的工作、遇到的阻碍、下一步计划。控制在 300 字以内，凡是你推测的内容都要标出来。",
                },
                {
                  label: "做一个会议纪要模板",
                  prompt:
                    "做一个可以反复使用的会议纪要模板，包含参会人、议程、决定事项，以及注明负责人和截止日期的待办事项。",
                },
                {
                  label: "帮我校对润色文字",
                  prompt:
                    "帮我校对我发给你的文字。改正错别字和语法问题，让表达更清楚、更简洁，同时保留我的语气。把你改动的地方标出来。",
                },
              ],
            },
            {
              label: "数据",
              suggestions: [
                {
                  label: "分析销售表的趋势",
                  prompt:
                    "我会发给你一份销售表格。请找出主要趋势、业绩最好和最差的月份，以及任何异常情况，然后用五条要点加一张简单的图表总结出来。",
                },
                {
                  label: "清理杂乱的表格",
                  prompt:
                    "帮我清理我发给你的表格：统一格式不一致的日期和名称，删除重复的行，并列出你做的每一处修改，方便我核对。",
                },
                {
                  label: "做一个简单的数据看板",
                  prompt:
                    "把我的数据做成一页数据看板，包含三到四个关键数字和两张图表。如果我还没发数据，就用明确标注的示例数字。",
                },
                {
                  label: "对比两份名单",
                  prompt:
                    "对比我发给你的两份名单，告诉我哪些在两份里都有，哪些只在第一份里，哪些只在第二份里。",
                },
              ],
            },
            {
              label: "演示文稿",
              suggestions: [
                {
                  label: "把笔记做成 PPT",
                  prompt:
                    "把我的笔记做成一份 6 页的演示文稿：一页封面，每页讲一个要点，最后一页做简短总结。",
                },
                {
                  label: "写一份融资路演大纲",
                  prompt:
                    "为我描述的想法列一份 10 页的路演 PPT 大纲：要解决的问题、解决方案、目标用户、盈利方式、团队介绍，以及融资需求。",
                },
                {
                  label: "做一份培训课件",
                  prompt:
                    "做一份简短的培训课件，把我指定的主题讲给零基础的人听，配上简单的例子，最后附三道小测验题。",
                },
                {
                  label: "做一份项目进展汇报",
                  prompt:
                    "做一份 5 页的项目进展汇报：目前进度、取得的成果、遇到的问题、下一步计划，以及我需要哪些支持。",
                },
              ],
            },
            {
              label: "调研",
              suggestions: [
                {
                  label: "买东西前比一比",
                  prompt:
                    "比较我说的这类产品里最热门的几款。做一张表格，列出价格、主要功能、优点和缺点，再告诉我哪一款适合大多数人以及原因。",
                },
                {
                  label: "帮我调研一个话题",
                  prompt:
                    "调研我指定的话题，给我一份简短的介绍：关键事实、主要观点，以及三个可靠来源的链接。",
                },
                {
                  label: "了解一家公司",
                  prompt:
                    "用 400 字以内的篇幅，讲讲我说的这家公司靠什么赚钱、主要竞争对手有哪些，以及它所在的市场正在发生哪些变化。",
                },
                {
                  label: "核实一个说法",
                  prompt:
                    "帮我核实我贴过来的这个说法是不是真的。告诉我可靠来源怎么说、你有多大把握，以及还有哪些地方不确定。",
                },
              ],
            },
            {
              label: "邮件",
              suggestions: [
                {
                  label: "写一封礼貌的跟进邮件",
                  prompt:
                    "帮我写一封礼貌而清楚的跟进邮件，发给一位已经一周没回复的人。附上邮件标题，名字和日期的位置留空。",
                },
                {
                  label: "回复一条棘手的消息",
                  prompt:
                    "帮我回复我贴过来的这条消息。语气要冷静、专业，先认可对方的观点，再提出下一步建议。",
                },
                {
                  label: "请同事给草稿提意见",
                  prompt:
                    "写一封简短的邮件，请同事在指定日期前对我的草稿提意见，并让对方只需写几句评论就能轻松回复。",
                },
                {
                  label: "向团队宣布一项变动",
                  prompt:
                    "就我描述的一项变动，写一份友好的团队通知：改什么、什么时候改、有什么好处，以及有问题该找谁。",
                },
              ],
            },
            {
              label: "规划",
              suggestions: [
                {
                  label: "规划项目时间表",
                  prompt:
                    "帮我规划一个项目。先问我三个简单的问题，然后做一份时间表，包含里程碑和负责人，并把风险最大的环节标出来。",
                },
                {
                  label: "把笔记整理成待办清单",
                  prompt:
                    "把我零散的笔记整理成一份清晰的待办清单，按优先级分组，并把今天最先要做的三件事放在最上面。",
                },
                {
                  label: "策划一次团建活动",
                  prompt:
                    "为大约 15 人策划一次半天的团建活动：一份日程安排、一份需要预订的事项清单，以及附示例费用的大致预算。",
                },
                {
                  label: "准备一场会议",
                  prompt:
                    "帮我准备一场重要的会议：会议目标、我必须讲清楚的三个要点、对方可能会问的问题，以及每个问题的简短回答。",
                },
              ],
            },
          ],
          code: [
            {
              label: "网站",
              suggestions: [
                {
                  label: "做一个个人网站",
                  prompt:
                    "做一个简单的个人网站，包含首页、关于我页面和联系方式板块。要在手机上也好看，并告诉我怎么打开它。",
                },
                {
                  label: "做一个产品落地页",
                  prompt:
                    "为我描述的产品做一个落地页，包含醒目的标题、三大卖点、简短的常见问题，以及一个注册按钮。",
                },
                {
                  label: "做一个小店官网",
                  prompt:
                    "为一家小店做一个四页的网站：首页、服务项目、关于我们和联系我们，并写上营业时间、预留地图的位置。",
                },
                {
                  label: "做一个待办清单网页",
                  prompt:
                    "做一个待办清单网页，我可以添加、勾选和删除任务，重新打开页面时清单还在。",
                },
              ],
            },
            {
              label: "应用",
              suggestions: [
                {
                  label: "做一个习惯打卡应用",
                  prompt:
                    "帮我做一个简单的习惯打卡应用，可以添加习惯、每天打勾，还能看到连续打卡的天数。界面要简洁，所有数据都保存在这台电脑上。",
                },
                {
                  label: "做一个记账预算计算器",
                  prompt:
                    "帮我做一个小巧的预算计算器：我按类别填入每月收入和各项支出，它告诉我还剩多少钱，并配一张简单的图表。做好后告诉我怎么打开。",
                },
                {
                  label: "给孩子做个答题游戏",
                  prompt:
                    "做一个色彩丰富的答题游戏，适合 8 到 10 岁的孩子，包含 10 道选择题，最后显示得分，并有一个“再玩一次”按钮。",
                },
                {
                  label: "把表格变成小应用",
                  prompt:
                    "我会发给你一份表格。请把它做成一个小应用，让我不用打开表格就能搜索、筛选和添加数据。",
                },
              ],
            },
            {
              label: "修复问题",
              suggestions: [
                {
                  label: "查查按钮为什么没反应",
                  prompt:
                    "这个项目里有个按钮点了没反应。帮我找出原因并修好，再用一两句话解释问题出在哪里。",
                },
                {
                  label: "解决一条报错",
                  prompt:
                    "我会贴一条报错信息。请在这个项目里找到它的来源，修复根本原因，并告诉我怎么确认它已经消失。",
                },
                {
                  label: "让慢吞吞的页面变快",
                  prompt:
                    "这个项目里有一个页面加载很慢。找出拖慢它的原因，修复影响最大的那个，并告诉我快了多少。",
                },
                {
                  label: "适配手机屏幕",
                  prompt:
                    "让这个网站在手机上正常显示：用小屏尺寸逐页检查，修复所有超出屏幕或小到不好点按的地方。",
                },
              ],
            },
            {
              label: "自动化",
              suggestions: [
                {
                  label: "批量重命名照片",
                  prompt:
                    "把我选定文件夹里的所有照片按拍摄日期重命名，比如“2026-05-14 海边 01.jpg”。改名之前先把修改清单给我看一下。",
                },
                {
                  label: "整理下载文件夹",
                  prompt:
                    "把我的“下载”文件夹按文件类型分到不同的子文件夹里（文档、图片、视频、安装包、其他）。移动之前先告诉我你打算移动哪些文件。",
                },
                {
                  label: "把多个表格合并成一个",
                  prompt:
                    "把一个文件夹里的所有表格合并成一张表，保持相同的列，并新增一列标明每一行来自哪个文件。",
                },
                {
                  label: "做一个每日总结脚本",
                  prompt:
                    "帮我写一个每天早上运行的脚本，列出我昨天改动过的文件，并生成一份简短的总结。请用通俗的话告诉我怎么运行它。",
                },
              ],
            },
            {
              label: "代码审查",
              suggestions: [
                {
                  label: "审查我最近的改动",
                  prompt:
                    "审查这个项目最近的改动，看看有没有 bug、令人困惑的命名和缺失的错误处理。把最重要的问题列在最前面。",
                },
                {
                  label: "为功能补上测试",
                  prompt:
                    "为这个项目的主要功能补上测试，运行一遍，再用通俗的话告诉我这些测试检查了什么、有没有通过。",
                },
                {
                  label: "排查安全隐患",
                  prompt:
                    "检查这个项目有没有常见的安全问题，比如代码里写死了密钥，或者没有校验用户输入，并为最严重的几个问题给出修复建议。",
                },
                {
                  label: "整理杂乱的代码",
                  prompt:
                    "找出这个项目里最乱的部分，在不改变功能的前提下把它整理干净，然后说明你做了哪些改进。",
                },
              ],
            },
            {
              label: "技术文档",
              suggestions: [
                {
                  label: "为项目写一份 README",
                  prompt:
                    "阅读这个项目，写一份清晰的 README：它是做什么的、怎么安装、怎么运行、遇到问题去哪里求助。内容简短、语气友好。",
                },
                {
                  label: "用大白话解释代码",
                  prompt:
                    "用不懂编程的人也能看懂的话，解释这个项目是做什么的，然后列出主要组成部分以及各自的用途。",
                },
                {
                  label: "编写接口文档",
                  prompt:
                    "为这个项目里的接口写一份简明的文档：每个接口要传什么、会返回什么，并各附一个示例。",
                },
                {
                  label: "写一份环境搭建步骤",
                  prompt:
                    "写一份分步骤的搭建说明，让新同事在一台全新的电脑上照着就能完成，包括先装什么，以及怎么确认一切正常。",
                },
              ],
            },
          ],
        },
        placeholder: "你想让 DJL 帮你做什么？",
        followUp: "提出后续修改",
        attach: "添加文件",
        voice: "语音输入",
        send: "发送",
        workInProject: "项目工作",
        handOff: "移交",
        menus: {
          accessTitle: "应如何批准操作？",
          ask: "请求批准",
          askDesc: "编辑外部文件和使用互联网时始终询问",
          auto: "替我批准",
          autoDesc: "仅在检测到可能不安全的操作时询问",
          full: "完全访问",
          fullDesc: "不受限制地访问互联网和电脑上的任何文件",
        },
        run: {
          title: "让慢吞吞的页面变快",
          working: "正在处理…",
          steps: [
            "读取 src/pages/Pricing.tsx",
            "运行 npm run build",
            "编辑 src/pages/Pricing.tsx",
            "编辑 src/components/PlanCard.tsx",
          ],
          workedFor: "用时 38 秒",
          answer:
            "定价页慢，是因为它在显示任何内容之前，先加载了全部 1.9 MB 的套餐图片。现在图片会在滚动到时才加载，套餐列表也只构建一次，不再每次渲染都重建。页面加载时间从 3.4 秒降到了 1.1 秒。",
          edited: "已编辑 2 个文件",
          undo: "撤销",
          review: "审查",
          changed: "2 个文件已更改",
          previewOnly: "这里只是预览，不会真的运行。在 DJL 里，{agent} 会在你的电脑上开始处理。",
          files: [
            {
              path: "src/pages/Pricing.tsx",
              added: 18,
              removed: 11,
            },
            {
              path: "src/components/PlanCard.tsx",
              added: 4,
              removed: 2,
            },
          ],
        },
      },
    },
  },
} as const;

export type Content = (typeof content)[Locale];
