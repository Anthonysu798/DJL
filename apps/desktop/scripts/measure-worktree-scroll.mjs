// Scroll the same distance up and back. Count attached/replaced message nodes,
// including a virtualizer reusing the same element for another message ID.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { messageId, threadId, worktreeThreads } from "./thread-history-fixture.mjs";

async function scrollSample(page, cdp) {
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
    );
  const before = await metrics();
  const sample = await page.evaluate(async () => {
    const list = document.querySelector("[data-chat-scroll-container]");
    const frame = () => new Promise(requestAnimationFrame);
    list.scrollTop = Math.max(1400, list.scrollHeight - list.clientHeight - 1200);
    await new Promise((resolve) => setTimeout(resolve, 350));
    const start = list.scrollTop;
    const rowsAtStart = list.querySelectorAll("[data-timeline-row-kind]").length;
    const step = Math.min(40, (start - list.clientHeight) / 90);
    if (step < 4) throw Error("Fixture scroll range is too short");
    const area = list.getBoundingClientRect();
    const frames = [];
    let adds = 0,
      removes = 0,
      rebinds = 0,
      blanks = 0;
    const count = (nodes) =>
      [...nodes].reduce(
        (sum, node) =>
          node.nodeType === 1
            ? sum +
              Number(node.matches("[data-message-id]")) +
              node.querySelectorAll("[data-message-id]").length
            : sum,
        0,
      );
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") {
          if (r.oldValue !== r.target.getAttribute("data-message-id")) rebinds++;
        } else {
          adds += count(r.addedNodes);
          removes += count(r.removedNodes);
        }
      }
    });
    observer.observe(list, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ["data-message-id"],
    });
    let prev = await frame();
    for (let i = 0; i < 180; i++) {
      list.scrollTop += i < 90 ? -step : step;
      const now = await frame();
      frames.push(now - prev);
      prev = now;
      const x = (area.left + area.right) / 2;
      if (
        ![0.25, 0.5, 0.75].some((f) =>
          document
            .elementFromPoint(x, area.top + f * area.height)
            ?.closest("[data-timeline-row-kind]"),
        )
      )
        blanks++;
    }
    observer.disconnect();
    return {
      rowsAtStart,
      adds,
      removes,
      rebinds,
      blankFrames: blanks,
      frames,
      rows: list.querySelectorAll("[data-timeline-row-kind]").length,
      roundTripPx: Math.round(list.scrollTop - start),
    };
  });
  const after = await metrics();
  return {
    ...sample,
    rendererTaskMs: 1000 * (after.TaskDuration - before.TaskDuration),
    layoutMs: 1000 * (after.LayoutDuration - before.LayoutDuration),
    scriptMs: 1000 * (after.ScriptDuration - before.ScriptDuration),
  };
}

export async function checkFloatingContext(page) {
  const list = page.locator("[data-chat-scroll-container]");
  const area = await list.boundingBox();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 3);
  const meter = page.getByRole("button", { name: /^Context window/i });
  await meter.focus();
  await page.keyboard.press("Enter");
  const popup = page.locator('[data-slot="popover-popup"]').filter({ hasText: /context window/i });
  await popup.waitFor();
  const start = await list.evaluate((n) => n.scrollTop);
  await page.mouse.wheel(0, -700);
  await page.waitForFunction(
    (start) => document.querySelector("[data-chat-scroll-container]").scrollTop < start - 100,
    start,
  );
  await sleep(280);
  const moved = start - (await list.evaluate((n) => n.scrollTop));
  const popupDuringScroll = await popup.isVisible();
  await page.keyboard.press("Escape");
  // Choose a normal message at a known position. A tall code block may span
  // the entire viewport and has no fully visible row top.
  await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  const anchor = page.locator('[data-message-id="' + messageId("large", 9990) + '"]');
  await anchor.waitFor();
  await anchor.evaluate((row) => row.scrollIntoView({ block: "start" }));
  await sleep(350);
  const top = () =>
    anchor.evaluate(
      (row) =>
        row.getBoundingClientRect().top -
        row.closest("[data-chat-scroll-container]").getBoundingClientRect().top,
    );
  const before = await top();
  const orig = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  await page.setViewportSize({ width: Math.max(700, orig.width - 200), height: orig.height });
  await sleep(450);
  const resizeDrift = (await anchor.count()) ? Math.round((await top()) - before) : null;
  await page.setViewportSize(orig);
  return { wheelTravel: Math.round(moved), popupDuringScroll, resizeDrift };
}

export async function measureWorktreeScroll(app, memory) {
  const { page } = app;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Performance.enable");
  const gitRequests = {};
  cdp.on("Network.webSocketFrameSent", ({ response }) => {
    if (!response.payloadData.includes('"git.')) return;
    const p = JSON.parse(response.payloadData);
    if (typeof p.tag === "string" && p.tag.startsWith("git."))
      gitRequests[p.tag] = (gitRequests[p.tag] ?? 0) + 1;
  });
  const navigate = async (key) => {
    const id = threadId(key);
    const start = Date.now();
    // Use the regular thread route, independent of project collapse and title truncation.
    await page.evaluate((id) => {
      location.hash = "/" + id;
    }, id);
    await page.waitForFunction(
      (last) => {
        const row = document.querySelector('[data-message-id="' + last + '"]');
        if (!row) return false;
        const r = row.getBoundingClientRect(),
          list = row.closest("[data-chat-scroll-container]").getBoundingClientRect();
        return r.bottom > list.top && r.top < list.bottom && !row.closest("[inert]");
      },
      messageId(key, worktreeThreads[key] - 1),
    );
    return Date.now() - start;
  };
  await navigate("large");
  // Expand all four projects so all 20 worktrees contribute Git status badges.
  for (let n = 1; n <= 4; n++) {
    const key = Object.keys(worktreeThreads)[(n - 1) * 5];
    if (
      !(await page
        .locator("[data-thread-item]")
        .getByText("History " + key, { exact: true })
        .first()
        .isVisible())
    )
      await page
        .getByText("history-project-" + n, { exact: true })
        .first()
        .click();
  }
  await sleep(1200);
  const opened = memory();
  const initial = await scrollSample(page, cdp);
  const list = page.locator("[data-chat-scroll-container]");
  await list.evaluate((node) => {
    node.scrollTop = 120;
  });
  await page.waitForFunction(
    () => document.querySelector("[data-chat-scroll-container]")?.scrollTop > 1000,
  );
  await sleep(500);
  const history = await scrollSample(page, cdp);
  console.log(
    "Scroll samples, additions/removals and final offsets",
    [initial, history].map(({ adds, removes, roundTripPx }) => [adds, removes, roundTripPx]),
  );
  const floating = await checkFloatingContext(page);
  const switches = [];
  for (const key of [...Object.keys(worktreeThreads).slice(1), "large"])
    switches.push(await navigate(key));
  const afterSwitches = memory();
  // One full badge-poll interval, including the 30s thread-cache expiry.
  await sleep(62_000);
  const idleStart = memory(),
    t = Date.now();
  await sleep(10_000);
  const idleEnd = memory();
  assert.ok(initial.frames.length === 180 && history.frames.length === 180);
  return {
    initial,
    history,
    switches,
    floating,
    openedMiB: opened.mb,
    afterSwitchesMiB: afterSwitches.mb,
    settledMiB: idleEnd.mb,
    idleCpu: (100000 * (idleEnd.cpu - idleStart.cpu)) / (Date.now() - t),
    gitRequests,
  };
}

// Cross many retained windows with real wheel input after loading the full
// history. DOM mounting is expected here; a viewport with no rows is not.
export async function verifyDeepWheel(page) {
  const list = page.locator("[data-chat-scroll-container]");
  const bounds = await list.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const origin = page.locator('[data-message-id="' + messageId("large", 9990) + '"]');
  for (let attempt = 0; attempt < 5; attempt++) {
    await list.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
    });
    await sleep(200);
    if (await origin.count()) break;
  }
  await origin.evaluate((row) => row.scrollIntoView({ block: "start" }));
  await sleep(400);
  await list.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const result = {
      start: node.scrollTop,
      frames: [],
      blankFrames: 0,
      added: 0,
      raf: 0,
      firstId: null,
      lastId: null,
    };
    window.worktreeWheelReachedTarget = false;
    const observer = new MutationObserver((changes) => {
      for (const change of changes)
        for (const n of change.addedNodes)
          if (n instanceof Element)
            result.added +=
              Number(n.matches("[data-message-id]")) +
              n.querySelectorAll("[data-message-id]").length;
    });
    observer.observe(node, { childList: true, subtree: true });
    let previous = performance.now();
    const tick = (t) => {
      result.frames.push(t - previous);
      previous = t;
      let occupied = false;
      for (const f of [0.03, 0.25, 0.5, 0.75]) {
        const row = document
          .elementFromPoint(rect.left + rect.width / 2, rect.top + f * rect.height)
          ?.closest("[data-timeline-row-kind]");
        if (row) occupied = true;
        if (row?.dataset.messageId) {
          result.lastId = row.dataset.messageId;
          result.firstId ??= result.lastId;
          if (Number(result.lastId.split("-").at(-1)) <= 9870)
            window.worktreeWheelReachedTarget = true;
          break;
        }
      }
      if (!occupied) result.blankFrames++;
      result.raf = requestAnimationFrame(tick);
    };
    result.raf = requestAnimationFrame(tick);
    window.finishWorktreeWheel = () => {
      cancelAnimationFrame(result.raf);
      observer.disconnect();
      const frames = result.frames.slice(1).sort((a, b) => a - b);
      return {
        travelPx: Math.round(result.start - node.scrollTop),
        firstId: result.firstId,
        lastId: result.lastId,
        reachedTarget: window.worktreeWheelReachedTarget,
        sampledFrames: frames.length,
        blankFrames: result.blankFrames,
        mountedRows: result.added,
        p95Ms: frames[Math.ceil(frames.length * 0.95) - 1],
      };
    };
  });
  const profilePath = process.env.DJL_DEEP_SCROLL_PROFILE;
  const profiler = profilePath ? await page.context().newCDPSession(page) : null;
  if (profiler) {
    await profiler.send("Profiler.enable");
    await profiler.send("Profiler.start");
  }
  let inputs = 0;
  while (inputs < 300 && !(await page.evaluate(() => window.worktreeWheelReachedTarget))) {
    await page.mouse.wheel(0, -240);
    inputs++;
    await sleep(12);
  }
  if (profiler) {
    const { profile } = await profiler.send("Profiler.stop");
    writeFileSync(profilePath, JSON.stringify(profile));
    await profiler.detach();
  }
  await sleep(120);
  const result = await page.evaluate(() => {
    const r = window.finishWorktreeWheel();
    delete window.finishWorktreeWheel;
    delete window.worktreeWheelReachedTarget;
    return r;
  });
  assert.ok(
    result.reachedTarget &&
      result.travelPx > 10_000 &&
      Number(result.firstId.split("-").at(-1)) >= 9989,
    "Deep wheel traversal crossed the same message range",
  );
  return { ...result, inputs };
}
