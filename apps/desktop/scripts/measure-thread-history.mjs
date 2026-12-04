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
import { verifyThreadHistory } from "./verify-thread-history.mjs";
import { DatabaseSync } from "node:sqlite";
import { buildSmokeEnvironment, terminateSmokeProcessTree } from "./smoke-test-process.mjs";
import {
  historyThreads,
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
    verify: { type: "boolean" },
    keyboard: { type: "boolean" },
    runs: { type: "string", default: "3" },
    out: { type: "string", default: "thread-history-results.json" },
  },
});
const root = values.root ?? mkdtempSync(join(tmpdir(), "djl-history-"));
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
      env: { ...buildSmokeEnvironment(process.env, root, "27971"), DJL_STARTUP_TRACE_FILE: trace },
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
async function milestones(page, size, start) {
  const id = threadId(size);
  const last = messageId(size, historyThreads[size] - 1);
  // Test viewport intersection and occlusion. An overscanned or splash-covered
  // DOM row does not count as visible. Capture the first and newest separately.
  const paint = (selector) =>
    page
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
  const visible = paint('[data-message-id^="' + id + '-"]');
  const newest = paint('[data-message-id="' + last + '"]');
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
  await app.page.waitForSelector(
    '[data-message-id="' + messageId(size, historyThreads[size] - 1) + '"]',
  );
  const draftPreserved = (await editor.textContent()).includes(probe);
  await editor.fill("");
  return { size, keyboardMs, draftPreserved };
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
  seedHistoryFixture(root);
  const setup = await launch();
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"), { readOnly: true });
  try {
    const allProjected = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_thread_messages WHERE thread_id LIKE 'history-fixture-%'",
    );
    const expected = Object.values(historyThreads).reduce((sum, n) => sum + n, 0);
    const deadline = Date.now() + 300_000;
    const completed = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_turns WHERE thread_id LIKE 'history-fixture-%' AND state = 'completed'",
    );
    const shellRows = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_threads WHERE thread_id LIKE 'history-fixture-%' AND deleted_at IS NULL",
    );
    while (
      allProjected.get().n !== expected ||
      completed.get().n !== expected / 2 ||
      shellRows.get().n !== Object.keys(historyThreads).length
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
if (values.verify) {
  const app = await launch();
  try {
    console.log(
      "History integrity",
      await verifyThreadHistory(app.page, root, () => mb(processes(app.child.pid))),
    );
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
