// Drives the built desktop app the way a person does, over CDP, with a fake Claude Code CLI and a
// disposable HOME and DJL home. Checks chat flows end to end and fails when a speed budget is
// exceeded. Run after `bun run build:desktop`; see README.md next to this file.
import { execFileSync, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import electron from "electron";

import {
  buildSmokeEnvironment,
  buildSmokeLaunchArguments,
  terminateSmokeProcessTree,
} from "../smoke-test-process.mjs";
import { seedHistoryFixture, threadId } from "../thread-history-fixture.mjs";

const { chromium } = createRequire(new URL("../../../web/package.json", import.meta.url))(
  "playwright",
);
const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    out: { type: "string", default: join(tmpdir(), "djl-real-app-e2e-results.json") },
    keep: { type: "boolean", default: false },
  },
});
mkdirSync(dirname(values.out), { recursive: true });
const budgets = JSON.parse(readFileSync(join(here, "budgets.json"), "utf8"));
const mainJs = resolve(here, "../../dist-electron/main.js");
const fakeClaude = join(here, "fake-claude.mjs");

const root = mkdtempSync(join(tmpdir(), "djl-e2e-"));
const profileDir = join(root, "profile");
const fakeLog = join(root, "fake-claude.jsonl");
const blockedLog = join(root, "blocked-calls.log");
const appLog = join(root, "app.log");
const dbPath = join(root, "state/userdata/state.sqlite");
const workAccountDir = join(root, "accounts", "work");
const bin = join(root, "bin");
for (const dir of ["state/userdata", "home", "profile", "workspace", "accounts/work", "bin"])
  mkdirSync(join(root, dir), { recursive: true });
writeFileSync(join(workAccountDir, ".claude.json"), "{}\n");
writeFileSync(
  join(root, "state/userdata/settings.json"),
  JSON.stringify({
    providers: {
      claudeAgent: { binaryPath: fakeClaude },
      // Local models would find whatever Ollama runs on this machine.
      localChat: { enabled: false },
    },
    // Titles and commit messages otherwise run opencode or codex.
    textGenerationModelSelection: { provider: "claudeAgent", model: "claude-haiku-5-5" },
    cliAccounts: {
      accounts: [
        {
          id: "claude-e2ework01",
          provider: "claudeAgent",
          name: "Work (e2e)",
          dir: workAccountDir,
        },
      ],
    },
  }),
);

// HOME alone does not isolate the app: on macOS the Claude login lives in the Keychain, which the
// app reads with `security`, and some code runs `claude` from PATH whatever binaryPath says. So
// the app gets a short PATH that starts with these stubs, and only the env variables it needs.
symlinkSync(fakeClaude, join(bin, "claude"));
for (const name of ["security", "codex", "opencode", "gh"])
  writeFileSync(
    join(bin, name),
    `#!/bin/sh\nprintf '%s %s\\n' "\${0##*/}" "$*" >> '${blockedLog}'\nexit 44\n`,
    { mode: 0o755 },
  );
// DJL puts the login shell's PATH first (/usr/bin before these stubs); this "shell" keeps ours.
writeFileSync(join(bin, "login-shell"), '#!/bin/sh\nexec /bin/sh -c "$2"\n', { mode: 0o755 });
const passedEnv = ["TMPDIR", "LANG", "USER", "LOGNAME", "CI"].concat(
  ["DISPLAY", "XAUTHORITY", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS"], // Linux under xvfb
);
const appEnv = {
  ...buildSmokeEnvironment(
    Object.fromEntries(
      passedEnv.filter((name) => process.env[name]).map((n) => [n, process.env[n]]),
    ),
    root,
  ),
  PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(delimiter),
  SHELL: join(bin, "login-shell"),
  DJL_FAKE_CLAUDE_LOG: fakeLog,
  DJL_DISABLE_STORAGE_MIGRATION: "1",
};
// The built app picks its own port.
delete appEnv.DJL_PORT_OFFSET;

// DJL talks to Ollama (127.0.0.1:11434) and LM Studio (127.0.0.1:1234) at fixed addresses, and a
// chat can load a model into them even with local models turned off in settings. On macOS the app
// runs under a Seatbelt profile that refuses those connections; every process it starts inherits
// it. Chromium's own sandbox can't start inside another one, so it runs with --no-sandbox there.
// Elsewhere (CI has neither server) the run refuses to start while one is listening.
const NO_LOCAL_MODEL_SERVERS =
  '(version 1)(allow default)(deny network-outbound (remote ip "localhost:11434") (remote ip "localhost:1234"))';
if (process.platform !== "darwin")
  for (const port of [11434, 1234]) {
    const listening = await new Promise((done) => {
      const socket = connect(port, "127.0.0.1", () => {
        socket.destroy();
        done(true);
      });
      socket.on("error", () => done(false));
    });
    if (listening) {
      rmSync(root, { recursive: true, force: true });
      throw Error(`A local model server listens on port ${port}; stop it before running the e2e.`);
    }
  }

const LONG_THREAD = {
  id: threadId("e2e"),
  title: "History e2e",
  project: "History fixture",
  messages: 2_000,
};
const metrics = {};
const checks = [];
const clickRetries = [];
let app;
let strictClicks = false;

const within = (promise, ms, what) => {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(`${what} took over ${ms / 1000} s`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

// ── App lifecycle ────────────────────────────────────────────────────

async function launch() {
  const start = Date.now();
  // Port 0 lets Chromium pick a free port and write it here, so another app can't answer for us.
  const portFile = join(profileDir, "DevToolsActivePort");
  rmSync(portFile, { force: true });
  const output = openSync(appLog, "a");
  const args = [
    ...buildSmokeLaunchArguments(mainJs, profileDir),
    "--remote-debugging-port=0",
    "--lang=en-US",
    ...(process.platform === "darwin" ? ["--no-sandbox"] : []),
  ];
  const child = spawn(
    ...(process.platform === "darwin"
      ? ["/usr/bin/sandbox-exec", ["-p", NO_LOCAL_MODEL_SERVERS, electron, ...args]]
      : [electron, args]),
    { env: appEnv, detached: process.platform !== "win32", stdio: ["ignore", output, output] },
  );
  const running = { start, child };
  app = running;
  let port;
  while (!(port = existsSync(portFile) && readFileSync(portFile, "utf8").split("\n")[0])) {
    if (child.exitCode !== null) throw Error(`Electron exited with ${child.exitCode}`);
    if (Date.now() - start > 90_000) throw Error("The CDP endpoint never came up");
    await sleep(50);
  }
  running.browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const context = running.browser.contexts()[0];
  running.page =
    context.pages().find((p) => p.url().startsWith("djl-app:")) ??
    (await context.waitForEvent("page"));
  await running.page.waitForURL(/^djl-app:/);
  running.page.setDefaultTimeout(30_000);
  return running;
}

async function close(running = app) {
  if (!running) return;
  app = undefined;
  // A CDP connection to an app that never showed a page can hang on close.
  if (running.browser) await within(running.browser.close(), 5_000, "Closing CDP").catch(() => {});
  const exited = async (ms) => {
    for (const until = Date.now() + ms; Date.now() < until; await sleep(50))
      if (running.child.exitCode !== null || running.child.signalCode) return true;
    return false;
  };
  terminateSmokeProcessTree(running.child);
  // The app waits up to 10 s for its backend to stop before it exits.
  if (!(await exited(12_000))) {
    terminateSmokeProcessTree(running.child, "SIGKILL");
    await exited(5_000);
  }
}

// Ctrl-C: stop the app (it runs in its own process group), clean up, and exit. The main flow
// fails as soon as the app goes away, so it waits for this before reporting.
let interrupted;
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    interrupted = (async () => {
      await close();
      if (!values.keep) rmSync(root, { recursive: true, force: true, maxRetries: 4 });
      process.exit(130);
    })();
  });

// Route changes, focus moves and composer text from now on, for a failure report.
const recordComposerEvents = (page) =>
  page.evaluate(() => {
    const events = (window.__e2eComposerEvents = []);
    const start = performance.now();
    const push = (type, detail) => {
      if (events.length < 300)
        events.push({ t: Math.round(performance.now() - start), type, detail });
    };
    for (const method of ["pushState", "replaceState"]) {
      const original = history[method].bind(history);
      history[method] = (...args) => {
        push(method, String(args[2] ?? ""));
        return original(...args);
      };
    }
    addEventListener("popstate", () => push("popstate", location.href));
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
    const name = (node) =>
      node?.tagName
        ? node.tagName.toLowerCase() + (node.dataset?.testid ? `[${node.dataset.testid}]` : "")
        : String(node);
    document.addEventListener("focusin", (event) => push("focusin", name(event.target)), true);
    document.addEventListener("focusout", (event) => push("focusout", name(event.target)), true);
    let last = "";
    window.__e2eComposerObserver = new MutationObserver(() => {
      const summary = [...document.querySelectorAll('[data-testid="composer-editor"]')]
        .map((node) => `${node.isContentEditable ? "" : "ro:"}${node.textContent.slice(0, 24)}`)
        .join(" | ");
      const send = document.querySelector('button[aria-label="Send message"]');
      const now = `${summary} send=${send ? (send.disabled ? "off" : "on") : "none"} inert=${document.getElementById("root")?.hasAttribute("inert")}`;
      if (now !== last) push("composer", (last = now));
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
  });

// What the composer looks like now. Bounded, so a renderer that stopped answering says so.
const composerState = (page) =>
  within(
    page.evaluate(() => {
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
      const name = (node) =>
        node?.tagName
          ? node.tagName.toLowerCase() + (node.dataset?.testid ? `[${node.dataset.testid}]` : "")
          : null;
      return {
        url: location.href,
        active: name(document.activeElement),
        rootInert: document.getElementById("root")?.hasAttribute("inert") ?? null,
        editors: [...document.querySelectorAll('[data-testid="composer-editor"]')].map((node) => ({
          text: node.textContent.slice(0, 80),
          editable: node.isContentEditable,
          inert: Boolean(node.closest("[inert]")),
          focused: node.contains(document.activeElement),
        })),
        send: [...document.querySelectorAll('button[aria-label="Send message"]')].map((b) =>
          b.disabled ? "off" : "on",
        ),
        dialogs: [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].map((d) =>
          (d.getAttribute("aria-label") ?? d.textContent).slice(0, 80),
        ),
        events: window.__e2eComposerEvents ?? [],
      };
    }),
    5_000,
    "Reading the composer",
  ).catch((error) => ({ error: String(error?.message ?? error) }));

// Launch → the composer takes typed text and can send it. The composer is on screen before the
// backend is up, and Enter does nothing until it is. On a fresh profile the welcome dialog covers
// the composer, so the cold launch counts until it and its Send button are on screen.
async function composerUsableMs(running, { typed = true } = {}) {
  const { page } = running;
  const editor = page.locator('#root:not([inert]) [data-testid="composer-editor"]').first();
  await editor.waitFor({ timeout: 90_000 });
  if (!typed) {
    await page.locator('button[aria-label="Send message"]').waitFor({ timeout: 90_000 });
    return Date.now() - running.start;
  }
  await recordComposerEvents(page);
  await editor.click();
  const clicked = await composerState(page);
  await page.keyboard.insertText("probe");
  await page
    .waitForFunction(
      () =>
        document.querySelector('[data-testid="composer-editor"]')?.textContent.includes("probe") &&
        document.querySelector('button[aria-label="Send message"]')?.disabled === false,
      null,
      { timeout: 90_000 },
    )
    .catch(async (error) => {
      const state = { clicked, now: await composerState(page) };
      throw Error(`${error.message}\nComposer: ${JSON.stringify(state, null, 1)}`);
    })
    .finally(() => page.evaluate(() => window.__e2eComposerObserver?.disconnect()).catch(() => {}));
  const ms = Date.now() - running.start;
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  return ms;
}

// ── Fake CLI log ─────────────────────────────────────────────────────

const readLines = (path) =>
  existsSync(path) ? readFileSync(path, "utf8").trim().split("\n").filter(Boolean) : [];
const readLog = () => readLines(fakeLog).map((line) => JSON.parse(line));
const flag = (argv, name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
// The user's own words. A chat restarted without its session sends them after the chat so far.
const userWords = (text) =>
  /<latest_user_message>\n([\s\S]*)\n<\/latest_user_message>$/.exec(text)?.[1] ?? text;

// The chat process that received this message, and the requests it got before it.
function cliFor(text) {
  const log = readLog();
  const user = log.findLast((entry) => entry.event === "user" && userWords(entry.text) === text);
  if (!user) throw Error(`The fake CLI never received "${text}"`);
  const spawned = log.findLast((entry) => entry.event === "spawn" && entry.pid === user.pid);
  return {
    pid: user.pid,
    text: user.text,
    argv: spawned.argv,
    configDir: spawned.configDir,
    model: user.model,
    requests: log.filter((entry) => entry.pid === user.pid && entry.event === "request"),
  };
}

// ── UI helpers ───────────────────────────────────────────────────────

const replyTo = (text) => `Fake reply: ${text.toUpperCase()}`;
const panel = (page) => page.locator('[data-slot="composer-model-panel"]');

async function check(name, run) {
  const started = Date.now();
  try {
    await run();
    checks.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  ok   ${name}`);
  } catch (error) {
    checks.push({ name, ok: false, error: String(error?.message ?? error).split("\n")[0] });
    console.log(`  FAIL ${name}\n       ${error?.stack ?? error}`);
    await app?.page
      ?.screenshot({
        path: `${values.out.replace(/\.json$/, "")}-${name.replace(/\W+/g, "-")}.png`,
      })
      .catch(() => {});
  }
}

const assert = (condition, message) => {
  if (!condition) throw Error(message);
};

// Sends a message and returns Enter → first streamed reply text, timed inside the page.
async function send(page, text, { waitForReply = true } = {}) {
  const editor = page.getByTestId("composer-editor");
  await editor.click();
  await page.keyboard.insertText(text);
  await page.evaluate(() => {
    const known = new Set(
      [...document.querySelectorAll('[data-message-role="assistant"]')].map(
        (n) => n.dataset.messageId,
      ),
    );
    const timing = (window.__e2eSend = { enter: 0, first: 0 });
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Enter") timing.enter = performance.now();
      },
      { capture: true },
    );
    const observer = new MutationObserver(() => {
      for (const node of document.querySelectorAll('[data-message-role="assistant"]'))
        if (!known.has(node.dataset.messageId) && /Fake|word1/.test(node.textContent)) {
          timing.first = performance.now();
          observer.disconnect();
          return;
        }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__e2eSend.first > 0, null, { timeout: 30_000 });
  if (waitForReply) await waitForText(page, replyTo(text));
  return page.evaluate(() => Math.round(window.__e2eSend.first - window.__e2eSend.enter));
}

const waitForText = (page, text, timeout = 30_000) =>
  page.waitForFunction(
    (text) =>
      [...document.querySelectorAll('[data-message-role="assistant"]')].some((n) =>
        n.textContent.includes(text),
      ),
    text,
    { timeout },
  );

async function newThread(page) {
  await page.getByRole("button", { name: "New thread" }).first().click();
  await page.waitForFunction(
    () => document.querySelectorAll('[data-message-role="assistant"]').length === 0,
  );
}

async function openClaudeTab(page) {
  if (!(await panel(page).isVisible()))
    await page.getByRole("button", { name: "Change model and reasoning" }).click();
  await panel(page).waitFor();
  await panel(page).locator('[role="tab"][data-tab="claudeAgent"]').click();
}

async function pickModel(page, name) {
  await openClaudeTab(page);
  await panel(page)
    .getByRole("option", { name: new RegExp(`^${name.replace(".", "\\.")}`) })
    .click();
  await panel(page).waitFor({ state: "hidden" });
}

const EFFORTS = ["Low", "Medium", "High", "Extra High", "Max", "Ultracode"];
async function setEffort(page, level) {
  await openClaudeTab(page);
  const slider = panel(page).getByRole("slider").first();
  await slider.focus();
  for (let i = 0; i < 8; i++) {
    const now = await slider.getAttribute("aria-valuetext");
    if (now === level) break;
    await page.keyboard.press(
      EFFORTS.indexOf(now) < EFFORTS.indexOf(level) ? "ArrowRight" : "ArrowLeft",
    );
  }
  assert(
    (await slider.getAttribute("aria-valuetext")) === level,
    `Effort slider never reached ${level}`,
  );
  await page.keyboard.press("Escape");
  await panel(page).waitFor({ state: "hidden" });
}

const threadIdOf = (page) => page.evaluate(() => location.hash.split("/").at(-1));

// The sidebar's rows keep the same order for half a second.
async function sidebarSettled(page) {
  let last;
  for (let stable = 0, until = Date.now() + 10_000; stable < 5 && Date.now() < until; ) {
    const order = await page.evaluate(() =>
      [...document.querySelectorAll("[data-thread-item]")].map((n) => n.textContent).join("\n"),
    );
    stable = order === last ? stable + 1 : 0;
    last = order;
    await sleep(100);
  }
}

async function openThread(page, title, id) {
  const row = page.locator("[data-thread-item]").getByText(title, { exact: true }).first();
  if (!(await row.isVisible())) {
    const group = id === LONG_THREAD.id ? LONG_THREAD.project : "Recents";
    await page.getByText(group, { exact: true }).first().click();
  }
  await sidebarSettled(page);
  const start = Date.now();
  const opened = () =>
    page.waitForFunction((id) => location.hash.endsWith(`/${id}`), id, { timeout: 5_000 });
  await row.click();
  if (
    !(await opened().then(
      () => true,
      () => false,
    ))
  ) {
    // Seen right after a launch: the rows reordered under the pointer. Recorded in the results;
    // the measured launch fails on it.
    clickRetries.push(title);
    if (strictClicks) throw Error(`The click on "${title}" did not open it`);
    console.log(`       The click on "${title}" did not open it; clicking again`);
    await row.click();
    await opened();
  }
  return start;
}

// Click a thread in the sidebar → its newest message is painted in the viewport.
async function switchMs(page, title, id, newestText) {
  const start = await openThread(page, title, id);
  await page.waitForFunction((text) => {
    for (const node of document.querySelectorAll("[data-message-id]")) {
      if (!node.textContent.includes(text) || node.closest("[inert]")) continue;
      const box = node.getBoundingClientRect();
      const y = box.top + Math.min(box.height, 20) / 2;
      if (y > 0 && y < innerHeight && node.contains(document.elementFromPoint(box.left + 20, y)))
        return true;
    }
    return false;
  }, newestText);
  return Date.now() - start;
}

function appRssMb(pid) {
  const rows = execFileSync("ps", ["-eo", "pid=,ppid=,rss=,args="], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/))
    .filter(Boolean);
  const tree = new Set([String(pid)]);
  for (let size = 0; size !== tree.size; ) {
    size = tree.size;
    for (const [, id, parent] of rows) if (tree.has(parent)) tree.add(id);
  }
  // The fake CLI is not DJL's memory.
  const kb = rows
    .filter(([, id, , , args]) => tree.has(id) && !args.includes("fake-claude"))
    .reduce((sum, [, , , rss]) => sum + Number(rss), 0);
  return Math.round(kb / 1024);
}

// ── Database (app stopped) ───────────────────────────────────────────

// What PR #92 fixed: a binding saved with a null cursor failed every send.
function clearCursor(threadId) {
  const db = new DatabaseSync(dbPath, { timeout: 5_000 });
  try {
    const { changes } = db
      .prepare(
        "UPDATE provider_session_runtime SET resume_cursor_json = 'null' WHERE thread_id = ?",
      )
      .run(threadId);
    assert(changes === 1, `No provider binding saved for thread ${threadId}`);
  } finally {
    db.close();
  }
}

async function waitForLongThreadProjection() {
  const db = new DatabaseSync(dbPath, { readOnly: true, timeout: 5_000 });
  try {
    const count = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_thread_messages WHERE thread_id = ?",
    );
    const deadline = Date.now() + 120_000;
    while (count.get(LONG_THREAD.id).n !== LONG_THREAD.messages) {
      assert(Date.now() < deadline, "The seeded long thread was never projected");
      await sleep(250);
    }
  } finally {
    db.close();
  }
}

// ── Flows ────────────────────────────────────────────────────────────

const chats = {
  first: "hello alpha",
  effort: "effort one",
  account: "account check",
};
const ids = {};
const sessions = {};

async function firstLaunch() {
  const running = await launch();
  const { page } = running;
  metrics.coldLaunchToComposerMs = await composerUsableMs(running, { typed: false });
  // A returning user has dismissed the welcome and tour; these are what Skip writes.
  await page.evaluate(() => {
    localStorage.setItem("djl:first-run-tour:v1", '{"seenVersion":1}');
    localStorage.setItem("djl:model-guide:v1", '{"seenVersion":1}');
    localStorage.setItem("djl.account.welcome.dismissed", "true");
  });
  // A minimal React DevTools hook, so the picker check can see the composer re-render.
  await page.addInitScript(() => {
    window.__e2eRoots = new Set();
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      renderers: new Map(),
      inject: () => 1,
      onCommitFiberRoot: (_id, root) => window.__e2eRoots.add(root),
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      checkDCE: () => {},
    };
  });
  await page.reload();
  await composerUsableMs(running);

  await check("new chat streams a reply", async () => {
    // The default model depends on which providers look installed; pick a Claude one.
    await pickModel(page, "Opus 5.5");
    metrics.newChatEnterToFirstWordMs = await send(page, chats.first);
    ids.first = await threadIdOf(page);
    const cli = cliFor(chats.first);
    sessions.first = flag(cli.argv, "--session-id");
    assert(sessions.first, "A new chat should start the CLI with --session-id");
    assert(!cli.argv.includes("--resume"), "A new chat must not resume");
    metrics.enterToFirstWordMs = await send(page, "hello again");
    assert(cliFor("hello again").pid === cli.pid, "A follow-up should reuse the running CLI");
  });

  await check("stop ends a reply mid-stream", async () => {
    await send(page, "slow reply please", { waitForReply: false });
    await waitForText(page, "word3");
    await page.getByRole("button", { name: "Stop generation" }).click();
    await page.getByRole("button", { name: "Stop generation" }).waitFor({ state: "hidden" });
    await sleep(1_500);
    const reply = await page.evaluate(
      () => [...document.querySelectorAll('[data-message-role="assistant"]')].at(-1).textContent,
    );
    assert(
      reply.includes("word3") && !reply.includes("word60"),
      `Reply was not cut short: ${reply}`,
    );
    assert(
      cliFor("slow reply please").requests.some((r) => r.subtype === "interrupt"),
      "Stop never sent an interrupt to the CLI",
    );
  });

  await check("picker model and effort reach the CLI", async () => {
    await newThread(page);
    await pickModel(page, "Opus 5.5");
    await setEffort(page, "Max");
    await send(page, chats.effort);
    ids.effort = await threadIdOf(page);
    const first = cliFor(chats.effort);
    assert(
      flag(first.argv, "--model") === "claude-opus-5-5",
      `--model was ${flag(first.argv, "--model")}`,
    );
    assert(flag(first.argv, "--effort") === "max", `--effort was ${flag(first.argv, "--effort")}`);
    sessions.effort = flag(first.argv, "--session-id");

    await setEffort(page, "Low");
    await send(page, "effort two");
    const second = cliFor("effort two");
    assert(second.pid !== first.pid, "Changing effort should restart the CLI");
    assert(
      flag(second.argv, "--effort") === "low",
      `--effort was ${flag(second.argv, "--effort")}`,
    );
    assert(
      flag(second.argv, "--resume") === sessions.effort,
      "The restart should --resume the chat",
    );

    await pickModel(page, "Sonnet 5.5");
    await send(page, "model only");
    const third = cliFor("model only");
    assert(third.pid === second.pid, "A model-only change must not restart the CLI");
    assert(third.model === "claude-sonnet-5-5", `The CLI ran the turn on ${third.model}`);
  });

  await check("picker keeps its scroll when the panel re-renders", async () => {
    await openClaudeTab(page);
    const list = panel(page).getByRole("listbox");
    // Scroll with the wheel as a person does: the pointer ends up over a row and highlights it.
    const box = await list.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 80);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 12);
    const drift = await within(
      list.evaluate(async (node) => {
        // The option arrays the composer passes to the picker, read from React's committed tree.
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
        const options = () => {
          for (const root of window.__e2eRoots)
            for (const stack = [root.current]; stack.length; ) {
              const fiber = stack.pop();
              const props = fiber.memoizedProps;
              if (props?.modelOptionsByProvider && props.renderAccounts)
                return props.modelOptionsByProvider;
              if (fiber.sibling) stack.push(fiber.sibling);
              if (fiber.child) stack.push(fiber.child);
            }
        };
        await new Promise((r) => setTimeout(r, 300));
        const top = node.scrollTop;
        const before = options();
        // What a settings change does (here or in another window): the composer re-renders
        // with new option arrays. Before #92 that scrolled the list back to the selected model.
        window.dispatchEvent(
          new CustomEvent("djl:local_storage_change", { detail: { key: "djl:app-settings:v1" } }),
        );
        let lowest = top;
        for (const until = performance.now() + 1_500; performance.now() < until; ) {
          await new Promise(requestAnimationFrame);
          lowest = Math.min(lowest, node.isConnected ? node.scrollTop : 0);
        }
        return { top, lowest, rerendered: before !== undefined && options() !== before };
      }),
      15_000,
      "Watching the picker list",
    );
    assert(drift.top > 0, "The model list was too short to scroll");
    assert(drift.rerendered, "The composer never re-rendered with new model options");
    assert(drift.lowest >= drift.top - 2, `The list jumped from ${drift.top} to ${drift.lowest}`);
  });

  await check("picker search keeps accounts and picks a result", async () => {
    await openClaudeTab(page);
    const accounts = panel(page).getByRole("radiogroup", { name: "Account" });
    await accounts.waitFor();
    await panel(page).getByRole("searchbox").fill("haiku 5.5");
    await panel(page)
      .getByRole("option", { name: /^Haiku 5\.5/ })
      .waitFor();
    assert(await accounts.isVisible(), "Searching hid the Claude accounts row");
    await panel(page)
      .getByRole("option", { name: /^Haiku 5\.5/ })
      .click();
    await panel(page).waitFor({ state: "hidden" });
    const trigger = await page
      .getByRole("button", { name: "Change model and reasoning" })
      .textContent();
    assert(trigger.includes("Haiku 5.5"), `The picker shows ${trigger}`);
  });

  await check("a chat on another account runs with that account's config", async () => {
    await newThread(page);
    await openClaudeTab(page);
    await panel(page)
      .getByRole("radio", { name: /Work \(e2e\)/ })
      .click();
    await page.keyboard.press("Escape");
    await send(page, chats.account);
    const cli = cliFor(chats.account);
    assert(cli.configDir === workAccountDir, `CLAUDE_CONFIG_DIR was ${cli.configDir}`);
  });

  await close(running);
}

async function secondLaunch() {
  const running = await launch();
  const { page } = running;
  await composerUsableMs(running);
  await waitForLongThreadProjection();

  await check("a chat resumes after quitting and relaunching", async () => {
    await openThread(page, chats.first, ids.first);
    await waitForText(page, replyTo("hello again"));
    await send(page, "after relaunch");
    const cli = cliFor("after relaunch");
    assert(flag(cli.argv, "--resume") === sessions.first, "The relaunched chat did not --resume");
  });

  await check("a chat whose saved cursor is null still replies", async () => {
    await openThread(page, chats.effort, ids.effort);
    await waitForText(page, replyTo(chats.effort));
    await send(page, "null cursor", { waitForReply: false })
      // With no session to resume, the reply starts a new one that carries the chat so far, which
      // the fake echoes before the latest message.
      .then(() =>
        page.waitForFunction(
          () =>
            [...document.querySelectorAll('[data-message-role="assistant"]')].some((n) =>
              /Fake reply:[\s\S]*<LATEST_USER_MESSAGE>\s*NULL CURSOR/.test(n.textContent),
            ),
          null,
          { timeout: 30_000 },
        ),
      )
      .catch(async (error) => {
        const text = await page.locator("main").innerText();
        throw /Expected object, got null/.test(text)
          ? Error("The null-cursor error is back")
          : error;
      });
    const cli = cliFor("null cursor");
    assert(!cli.argv.includes("--resume"), "A null cursor should start a fresh session");
    assert(cli.text.includes("Fake reply: MODEL ONLY"), "The fresh session lost the chat so far");
  });

  await close(running);
}

async function measuredLaunch() {
  const running = await launch();
  const { page } = running;
  strictClicks = true;
  metrics.relaunchToComposerMs = await composerUsableMs(running);

  await check("thread switching and long-thread scrolling", async () => {
    const newest = `Fixture e2e message ${LONG_THREAD.messages - 1}`;
    await switchMs(page, chats.first, ids.first, replyTo("after relaunch"));
    const toLong = [];
    const toShort = [];
    for (let i = 0; i < 3; i++) {
      toLong.push(await switchMs(page, LONG_THREAD.title, LONG_THREAD.id, newest));
      toShort.push(await switchMs(page, chats.first, ids.first, replyTo("after relaunch")));
    }
    metrics.switchToLongThreadMs = Math.max(...toLong);
    metrics.switchToShortThreadMs = Math.max(...toShort);

    await switchMs(page, LONG_THREAD.title, LONG_THREAD.id, newest);
    const scroll = await within(
      page.evaluate(async (prefix) => {
        const scroller = document.querySelector("[data-chat-scroll-container]");
        if (!scroller) throw Error("Timeline missing");
        // The oldest message on screen, by its index in the thread.
        const oldest = () =>
          Math.min(
            ...[...document.querySelectorAll(`[data-message-id^="${prefix}"]`)].map((n) =>
              Number(n.dataset.messageId.slice(prefix.length)),
            ),
          );
        const oldestBefore = oldest();
        let longTasks = 0;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) longTasks += entry.duration;
        });
        observer.observe({ type: "longtask" });
        const frames = [];
        let scrolled = 0;
        let previous = await new Promise(requestAnimationFrame);
        for (let i = 0; i < 180; i++) {
          const top = scroller.scrollTop;
          scroller.scrollTop -= 40;
          const now = await new Promise(requestAnimationFrame);
          frames.push(now - previous);
          previous = now;
          scrolled += Math.max(0, top - scroller.scrollTop);
        }
        await new Promise((r) => setTimeout(r, 100));
        observer.disconnect();
        frames.sort((a, b) => a - b);
        return {
          p95: frames[Math.floor(frames.length * 0.95)],
          max: frames.at(-1),
          dropped: frames.filter((f) => f > 50).length,
          longTasks,
          scrolled,
          oldestBefore,
          oldestAfter: oldest(),
        };
      }, `${LONG_THREAD.id}-`),
      30_000,
      "Scrolling the long thread",
    );
    // Frames spent waiting at the top for an older page would not be scrolling frames.
    assert(scroll.scrolled >= 3_600, `Only ${scroll.scrolled} px of the thread scrolled`);
    assert(
      scroll.oldestAfter < scroll.oldestBefore,
      `No older message rendered (oldest stayed ${scroll.oldestBefore})`,
    );
    metrics.scrollDistancePx = Math.round(scroll.scrolled);
    metrics.scrollFrameP95Ms = Math.round(scroll.p95);
    metrics.scrollFrameMaxMs = Math.round(scroll.max);
    metrics.scrollDroppedFrames = scroll.dropped;
    metrics.scrollLongTasksMs = Math.round(scroll.longTasks);
  });

  metrics.rssMb = appRssMb(running.child.pid);
  await close(running);
}

// ── Main ─────────────────────────────────────────────────────────────

const startedAt = Date.now();
let fatal;
try {
  console.log(`Real-app e2e in ${root}`);
  await firstLaunch();
  console.log("Seeding a long thread and a null session cursor");
  seedHistoryFixture(root, false, { e2e: LONG_THREAD.messages });
  await check("seed a null session cursor", () => clearCursor(ids.effort));
  await secondLaunch();
  await measuredLaunch();
} catch (error) {
  fatal = error;
  console.error("Run failed:", error?.stack ?? error);
  await app?.page
    ?.screenshot({ path: values.out.replace(/\.json$/, "-fatal.png") })
    .catch(() => {});
} finally {
  await close();
}
await interrupted;

const overBudget = Object.entries(budgets)
  .filter(([name, limit]) => !(metrics[name] <= limit))
  .map(([name, limit]) => `${name}: ${metrics[name] ?? "not measured"} (budget ${limit})`);
const failed = checks.filter((c) => !c.ok);
const result = {
  platform: `${process.platform}-${process.arch}`,
  totalMs: Date.now() - startedAt,
  metrics,
  budgets,
  overBudget,
  checks,
  clickRetries,
  // What the app tried to run that the stubs stopped (expected: `security` lookups on macOS).
  blockedCalls: readLines(blockedLog),
};
writeFileSync(values.out, JSON.stringify(result, null, 2) + "\n");
console.log("\nMetrics (budget):");
for (const [name, value] of Object.entries(metrics))
  console.log(`  ${name.padEnd(28)} ${String(value).padStart(6)}  (${budgets[name] ?? "-"})`);
console.log(`Results: ${values.out}`);

if (fatal || failed.length || overBudget.length) {
  for (const line of overBudget) console.error(`Over budget: ${line}`);
  for (const c of failed) console.error(`Failed: ${c.name}: ${c.error}`);
  console.error(
    "\nLast app output:\n" + readFileSync(appLog, "utf8").split("\n").slice(-60).join("\n"),
  );
  // Keep the logs with the results (CI uploads that folder).
  for (const file of [appLog, fakeLog])
    if (existsSync(file))
      copyFileSync(file, values.out.replace(/\.json$/, `-${file.split(/[\\/]/).at(-1)}`));
  if (!values.keep) rmSync(root, { recursive: true, force: true, maxRetries: 4 });
  process.exit(1);
}
if (!values.keep) rmSync(root, { recursive: true, force: true, maxRetries: 4 });
console.log(`All ${checks.length} checks passed in ${Math.round(result.totalMs / 1000)} s.`);
