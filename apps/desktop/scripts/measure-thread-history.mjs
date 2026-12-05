// macOS/Linux. Run after build:desktop. See the performance report for definitions.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import electron from "electron";
import { cloneWorktreeFixture, verifyWorktreeStreams } from "./verify-worktree-streams.mjs";
import { checkFloatingContext, measureWorktreeScroll } from "./measure-worktree-scroll.mjs";
import { verifyThreadHistory } from "./verify-thread-history.mjs";
import { DatabaseSync } from "node:sqlite";
import { buildSmokeEnvironment, terminateSmokeProcessTree } from "./smoke-test-process.mjs";
import {
  historyThreads,
  worktreeThreads,
  messageId,
  seedHistoryFixture,
  threadId,
} from "./thread-history-fixture.mjs";
const { chromium } = createRequire(new URL("../../web/package.json", import.meta.url))(
  "playwright",
);
const { values } = parseArgs({
  options: {
    root: { type: "string" },
    baseline: { type: "string" },
    prepare: { type: "boolean" },
    worktrees: { type: "boolean" },
    "live-worktrees": { type: "boolean" },
    verify: { type: "boolean" },
    keyboard: { type: "boolean" },
    runs: { type: "string", default: "3" },
    out: { type: "string", default: "thread-history-results.json" },
  },
});
const live = values["live-worktrees"];
if (live && !values.root) throw Error("Pass --root with a prepared worktree fixture to clone");
const root = live || !values.root ? mkdtempSync(join(tmpdir(), "djl-history-")) : values.root;
if (live) cloneWorktreeFixture(values.root, root);
const runs = Number(values.runs);
const port = 20000 + (process.pid % 15000);
const trace = join(root, "trace.json");
const candidateMain = fileURLToPath(new URL("../dist-electron/main.js", import.meta.url));
for (const dir of ["state", "home", "profile", "workspace"])
  mkdirSync(join(root, dir), { recursive: true });
console.log("Disposable profile", root);

async function launch(main = candidateMain) {
  const start = Date.now();
  const child = spawn(
    electron,
    [main, "--user-data-dir=" + join(root, "profile"), "--remote-debugging-port=" + port],
    {
      env: {
        ...buildSmokeEnvironment(process.env, root, "27971"),
        DJL_STARTUP_TRACE_FILE: trace,
      },
      detached: true,
      stdio: "ignore",
    },
  );
  try {
    while (Date.now() - start < 60_000 && child.exitCode === null) {
      if (
        await fetch("http://127.0.0.1:" + port + "/json/version")
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await sleep(25);
    }
    const browser = await chromium.connectOverCDP("http://127.0.0.1:" + port);
    const context = browser.contexts()[0];
    const page =
      context.pages().find((p) => p.url().startsWith("djl-app:")) ??
      context.pages()[0] ??
      (await context.waitForEvent("page"));
    await page.waitForURL(/^djl-app:/);
    return { start, child, browser, page };
  } catch (error) {
    terminateSmokeProcessTree(child);
    throw error;
  }
}
async function close(app) {
  await app.browser.close();
  terminateSmokeProcessTree(app.child);
  for (let i = 0; i < 100 && app.child.exitCode === null && !app.child.signalCode; i++)
    await sleep(50);
  terminateSmokeProcessTree(app.child, "SIGKILL");
}
async function nextCold(page, size) {
  await page.evaluate((id) => {
    const scope = window.desktopBridge.getStartupScope();
    localStorage.setItem(
      "djl:startup:v1:" + scope + ":draft:home",
      JSON.stringify({
        version: 1,
        id: crypto.randomUUID(),
        surface: "home",
        threadId: id,
        text: "",
        model: { provider: "codex", model: "gpt-5.4" },
        sendState: "editing",
        revision: 1,
        updatedAt: Date.now(),
      }),
    );
  }, threadId(size));
}
// Test viewport intersection and occlusion. An overscanned or splash-covered
// DOM row does not count as visible. Capture the first and newest separately.
function messagePaintMs(page, selector, start) {
  return page
    .waitForFunction((selector) => {
      for (const e of document.querySelectorAll(selector)) {
        if (e.closest("[inert]")) continue;
        const r = e.getBoundingClientRect();
        const list = e.closest("[data-chat-scroll-container]")?.getBoundingClientRect();
        if (!list) continue;
        const y = (Math.max(list.top, r.top) + Math.min(list.bottom, r.bottom)) / 2;
        if (
          y >= r.top &&
          y < r.bottom &&
          e.contains(document.elementFromPoint(r.left + r.width / 2, y))
        )
          return true;
      }
      return false;
    }, selector)
    .then(() => Date.now() - start);
}
async function milestones(page, size, start) {
  const id = threadId(size);
  const last = messageId(size, historyThreads[size] - 1);
  const visible = messagePaintMs(page, '[data-message-id^="' + id + '-"]', start);
  const newest = messagePaintMs(page, '[data-message-id="' + last + '"]', start);
  const input = (async () => {
    const probe = "input probe " + start;
    await page.waitForFunction(
      (id) =>
        !!document.querySelector(
          '#app-startup:not([inert]) textarea[data-resume-thread="' + id + '"]:not([readonly])',
        ) ||
        (location.hash.endsWith("/" + id) &&
          !!document.querySelector('a[href$="/' + id + '"]') &&
          !document.getElementById("root")?.inert),
      id,
    );
    const editor = page.getByTestId("composer-editor");
    const target = page
      .locator(
        '#app-startup:not([inert]) textarea[data-resume-thread="' +
          id +
          '"], #root:not([inert]) [data-testid="composer-editor"]',
      )
      .first();
    await target.click();
    await page.keyboard.insertText(probe);
    await page.waitForFunction(
      (probe) =>
        document.querySelector('[data-testid="composer-editor"]')?.textContent.includes(probe) ||
        document.querySelector("textarea[data-resume-thread]")?.value.includes(probe),
      probe,
    );
    const time = Date.now() - start;
    await page.waitForFunction(
      (probe) =>
        !document.getElementById("root")?.inert &&
        document.querySelector('[data-testid="composer-editor"]')?.textContent.includes(probe),
      probe,
    );
    await editor.fill("");
    return time;
  })();
  const [messagesMs, newestMs, inputMs] = await Promise.all([visible, newest, input]);
  return { size, messagesMs, newestMs, inputMs };
}
// A separate launch measures resuming by keyboard without waiting for a mouse
// target to stop moving. Confirm the typed draft survives the transcript paint.
async function keyboardResume(app, size) {
  const newest = messagePaintMs(
    app.page,
    '[data-message-id="' + messageId(size, historyThreads[size] - 1) + '"]',
    app.start,
  );
  const editor = app.page.getByTestId("composer-editor");
  await app.page.waitForFunction(
    (id) =>
      document.activeElement?.matches(
        'textarea[data-resume-thread="' + id + '"]:not([readonly])',
      ) ||
      (location.hash.endsWith("/" + id) &&
        !document.getElementById("root")?.inert &&
        document.activeElement?.matches('[data-testid="composer-editor"][contenteditable="true"]')),
    threadId(size),
  );
  const probe = "keyboard resume probe " + app.start;
  await app.page.keyboard.insertText(probe);
  await app.page.waitForFunction(
    (probe) =>
      document.activeElement?.textContent?.includes(probe) ||
      document.activeElement?.value?.includes(probe),
    probe,
  );
  const keyboardMs = Date.now() - app.start;
  const newestMs = await newest;
  const draftPreserved = (await editor.textContent()).includes(probe);
  await editor.fill("");
  return { size, keyboardMs, newestMs, draftPreserved };
}
async function frames(page) {
  return page.evaluate(async () => {
    const scroller = document.querySelector("[data-chat-scroll-container]");
    if (!scroller) throw Error("Timeline missing");
    const samples = [];
    let previous = await new Promise(requestAnimationFrame);
    for (let i = 0; i < 120; i++) {
      scroller.scrollTop -= 16;
      const t = await new Promise(requestAnimationFrame);
      samples.push(t - previous);
      previous = t;
    }
    scroller.scrollTop = scroller.scrollHeight;
    return samples;
  });
}
function processes(pid) {
  const rows = execFileSync("ps", ["-S", "-axo", "pid=,ppid=,rss=,time="], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/));
  const ids = new Set([String(pid)]);
  for (let size = 0; size !== ids.size; ) {
    size = ids.size;
    for (const [id, parent] of rows) if (ids.has(parent)) ids.add(id);
  }
  return rows
    .filter(([id]) => ids.has(id))
    .map(([id, , rss, clock]) => ({
      id,
      mb: Number(rss) / 1024,
      seconds: clock.split(":").reduce((s, p) => s * 60 + Number(p), 0),
    }));
}
const mb = (ps) => Math.round(ps.reduce((s, p) => s + p.mb, 0));
async function record(app, size) {
  const cold = await milestones(app.page, size, app.start);
  const openedMB = mb(processes(app.child.pid));
  const stages = JSON.parse(readFileSync(trace, "utf8")).marks;
  const switches = [];
  for (const target of size === "large"
    ? ["small", "medium", "large", "small", "large"]
    : ["large", "medium", "small", "large"]) {
    const row = app.page
      .locator("[data-thread-item]")
      .getByText("History " + target, { exact: true })
      .first();
    if (!(await row.isVisible()))
      await app.page.getByText("History fixture", { exact: true }).first().click();
    const start = Date.now();
    await row.click();
    switches.push(await milestones(app.page, target, start));
  }
  const scrolling = await frames(app.page);
  const switchedMB = mb(processes(app.child.pid));
  const result = { cold, switches, scrolling, stages, openedMB, switchedMB };
  // Both switch sequences end on the large thread. Sample the same 42-second
  // settling interval once per build per round.
  if (size !== "large") return result;
  await sleep(32_000);
  const before = processes(app.child.pid);
  const from = Date.now();
  await sleep(10_000);
  const after = processes(app.child.pid);
  // ps -S attributes reaped children to their parent, including short-lived CLI probes.
  const cpuSeconds = (sample) => sample.reduce((total, process) => total + process.seconds, 0);
  const cpu = ((cpuSeconds(after) - cpuSeconds(before)) * 100_000) / (Date.now() - from);
  return {
    ...result,
    idleStartMB: mb(before),
    settledMB: mb(after),
    idleCPU: cpu,
  };
}
const prep = await launch();
try {
  await prep.page.getByTestId("composer-editor").waitFor();
  // Measure a returning reader. These are the preferences written by Skip and
  // Keep working locally, which can otherwise open asynchronously over the chat.
  await prep.page.evaluate(() => {
    localStorage.setItem("djl:first-run-tour:v1", '{"seenVersion":1}');
    localStorage.setItem("djl:model-guide:v1", '{"seenVersion":1}');
    localStorage.setItem("djl.account.welcome.dismissed", "true");
  });
  await nextCold(prep.page, "large");
} finally {
  await close(prep);
}
if (!values.root) {
  seedHistoryFixture(root, values.worktrees);
  const threads = values.worktrees ? worktreeThreads : historyThreads;
  const setup = await launch();
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"), { readOnly: true });
  try {
    const allProjected = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_thread_messages WHERE thread_id LIKE 'history-fixture-%'",
    );
    const expected = Object.values(threads).reduce((sum, n) => sum + n, 0);
    const deadline = Date.now() + (values.worktrees ? 900_000 : 300_000);
    const completed = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_turns WHERE thread_id LIKE 'history-fixture-%' AND state = 'completed'",
    );
    const shellRows = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_threads WHERE thread_id LIKE 'history-fixture-%' AND deleted_at IS NULL",
    );
    while (
      allProjected.get().n !== expected ||
      completed.get().n !== expected / 2 ||
      shellRows.get().n !== Object.keys(threads).length
    ) {
      if (Date.now() > deadline) throw Error("Fixture projection timed out");
      await sleep(250);
    }
    await setup.page.waitForFunction(
      () =>
        !document.getElementById("root")?.inert &&
        !!document.querySelector('[data-testid="composer-editor"]'),
      null,
      { timeout: 120_000 },
    );
    await nextCold(setup.page, "large");
  } finally {
    db.close();
    await close(setup);
  }
}
function resources(app) {
  const sample = processes(app.child.pid);
  return { mb: mb(sample), cpu: sample.reduce((sum, p) => sum + p.seconds, 0) };
}
if (live) {
  const app = await launch(values.baseline ? resolve(values.baseline) : candidateMain);
  try {
    const result = await verifyWorktreeStreams(app, root, () => resources(app));
    console.log(result);
    writeFileSync(resolve(values.out), JSON.stringify(result, null, 2) + "\n");
    if (!values.baseline && (!result.sameNode || result.anchorDriftPx > 2))
      throw Error("Live updates moved or replaced the reading anchor");
  } finally {
    await close(app);
  }
  process.exit(0);
}
if (values.verify) {
  const app = await launch(values.baseline ? resolve(values.baseline) : candidateMain);
  try {
    console.log(
      "History integrity",
      await verifyThreadHistory(
        app.page,
        root,
        () => mb(processes(app.child.pid)),
        values.worktrees,
      ),
    );
    if (values.worktrees) {
      const result = await checkFloatingContext(app.page);
      console.log("Context popover and resize", result);
      if (
        !result.popupDuringScroll ||
        result.resizeDrift === null ||
        Math.abs(result.resizeDrift) > 2
      )
        throw Error("Context popover or resize anchor changed during verification");
    }
  } finally {
    await close(app);
  }
  process.exit(0);
}
if (values.prepare) process.exit(0);
const records = [];
const builds = values.baseline
  ? [
      ["before", resolve(values.baseline)],
      ["after", candidateMain],
    ]
  : [["after", candidateMain]];
if (values.worktrees) {
  for (let round = 0; round < runs; round++) {
    for (const [build, main] of round % 2 ? builds.toReversed() : builds) {
      const app = await launch(main);
      try {
        const run = await measureWorktreeScroll(app, () => resources(app));
        records.push({ build, ...run });
        writeFileSync(resolve(values.out), JSON.stringify(records, null, 2) + "\n");
        console.log(
          build,
          round + 1,
          "initial/history row mounts",
          run.initial.adds,
          run.history.adds,
          "RSS",
          run.settledMiB,
          "idle CPU",
          run.idleCpu,
        );
      } finally {
        await close(app);
      }
    }
  }
  process.exit(0);
}
const cases = [];
for (let round = 0; round < runs; round++) {
  for (const size of ["large", "small"]) {
    for (const [build, main] of round % 2 === 0 ? builds : builds.toReversed())
      cases.push({ size, build, main });
  }
}
for (const [i, scenario] of cases.entries()) {
  const app = await launch(scenario.main);
  try {
    const result = values.keyboard
      ? await keyboardResume(app, scenario.size)
      : await record(app, scenario.size);
    records.push({ build: scenario.build, ...result });
    writeFileSync(resolve(values.out), JSON.stringify(records, null, 2) + "\n");
    console.log(
      i + 1,
      scenario.build,
      values.keyboard
        ? result
        : {
            cold: result.cold,
            switchedMB: result.switchedMB,
            settledMB: result.settledMB,
            idleCPU: result.idleCPU,
          },
    );
    await nextCold(app.page, cases[i + 1]?.size ?? "large");
  } finally {
    await close(app);
  }
}
