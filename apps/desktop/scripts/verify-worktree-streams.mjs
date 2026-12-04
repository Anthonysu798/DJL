import assert from "node:assert/strict";
import { chmodSync, copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { threadId, worktreeThreads } from "./thread-history-fixture.mjs";

export function cloneWorktreeFixture(source, root) {
  mkdirSync(join(root, "state/userdata"), { recursive: true });
  mkdirSync(join(root, "started"));
  const db = new DatabaseSync(join(source, "state/userdata/state.sqlite"), { readOnly: true });
  try {
    db.prepare("VACUUM INTO ?").run(join(root, "state/userdata/state.sqlite"));
  } finally {
    db.close();
  }
  const binaryPath = join(root, "fixture-provider.cjs");
  copyFileSync(
    fileURLToPath(new URL("./fixtures/worktree-stream-provider.cjs", import.meta.url)),
    binaryPath,
  );
  chmodSync(binaryPath, 0o700);
  writeFileSync(
    join(root, "state/userdata/settings.json"),
    JSON.stringify({ providers: { codex: { binaryPath } } }),
  );
}

export async function verifyWorktreeStreams({ page }, root, resources) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  let recording = false,
    replayCalls = 0,
    replayBytes = 0;
  const replayIds = new Set();
  cdp.on("Network.webSocketFrameSent", ({ response }) => {
    if (!recording || !response.payloadData.includes("orchestration.replayEvents")) return;
    const packet = JSON.parse(response.payloadData);
    if (packet.tag === "orchestration.replayEvents") {
      replayCalls++;
      replayIds.add(String(packet.id));
    }
  });
  cdp.on("Network.webSocketFrameReceived", ({ response }) => {
    if (!recording || !response.payloadData.includes('"requestId"')) return;
    const packet = JSON.parse(response.payloadData);
    if (packet._tag === "Exit" && replayIds.delete(String(packet.requestId)))
      replayBytes += Buffer.byteLength(response.payloadData);
  });
  const keys = [...Object.keys(worktreeThreads).slice(1), "large"];
  const promptFor = (key) => "Twenty-worktree streaming check: " + key;
  const expected = "Fixture reply 1 2 3 4 5 6 7 8 9 10 11 12";
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"), { readOnly: true });
  const messages = db.prepare(
    "SELECT thread_id,count(*) AS n FROM projection_thread_messages WHERE text=? GROUP BY thread_id",
  );
  async function until(check, timeout = 90_000) {
    const end = Date.now() + timeout;
    while (!check()) {
      if (Date.now() > end) throw Error("Timed out waiting for the streaming fixture");
      await sleep(100);
    }
  }
  const navigate = async (key) => {
    await page.evaluate((id) => {
      location.hash = "/" + id;
    }, threadId(key));
    await page.waitForFunction(
      (id) =>
        [...document.querySelectorAll("[data-message-id]")].some((e) =>
          e.dataset.messageId.startsWith(id + "-"),
        ),
      threadId(key),
    );
  };
  try {
    for (const key of keys) {
      await navigate(key);
      await sleep(300);
      const prompt = promptFor(key);
      const editor = page.getByTestId("composer-editor");
      await editor.click();
      await page.keyboard.insertText(prompt);
      await page.waitForFunction((text) => document.activeElement?.textContent === text, prompt);
      const send = page.getByRole("button", { name: "Send message", exact: true });
      await send.click({ trial: true });
      await send.click();
      await until(
        () => messages.all(prompt).some((row) => row.thread_id === threadId(key)),
        20_000,
      );
    }
    const runningCount = db.prepare(
      "SELECT COUNT(*) AS n FROM projection_thread_sessions WHERE status='running' AND thread_id LIKE 'history-fixture-%'",
    );
    await until(
      () => readdirSync(join(root, "started")).length === 20 && runningCount.get().n === 20,
    );
    const running = runningCount.get().n;
    const list = page.locator("[data-chat-scroll-container]");
    const box = await list.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
    await page.waitForFunction(() =>
      [...document.querySelectorAll('[data-message-role="assistant"]')].some((e) =>
        e.textContent.includes("Fixture reply"),
      ),
    );
    await sleep(400);
    const meter = page.getByRole("button", { name: /^Context window/i });
    await meter.focus();
    await page.keyboard.press("Enter");
    const popup = page
      .locator('[data-slot="popover-popup"]')
      .filter({ hasText: /context window/i });
    await popup.waitFor();
    await page.mouse.wheel(0, -2600);
    await page.waitForFunction(() => {
      const n = document.querySelector("[data-chat-scroll-container]");
      return n.scrollHeight - n.clientHeight - n.scrollTop > 1200;
    });
    await sleep(450);
    const distanceFromEnd = await list.evaluate(
      (n) => n.scrollHeight - n.clientHeight - n.scrollTop,
    );
    assert.ok(
      distanceFromEnd > 1200,
      "The verified reader must be in history, away from live output",
    );
    const readAnchor = () =>
      list.evaluate((n) => {
        const b = n.getBoundingClientRect();
        const e = document
          .elementFromPoint(b.left + b.width / 2, b.top + b.height / 3)
          ?.closest("[data-message-id]");
        return e ? { id: e.dataset.messageId, top: e.getBoundingClientRect().top - b.top } : null;
      });
    const anchor = await readAnchor();
    assert.ok(anchor);
    const before = resources(),
      startedAt = Date.now();
    recording = true;
    writeFileSync(join(root, "stream-now"), "");
    const labels = new Set();
    const capacities = new Set();
    let wheelRoundTrip = false;
    let wheelOffsetPx = 0;
    const positions = [];
    const originalNode = await list
      .locator('[data-message-id="' + anchor.id + '"]')
      .elementHandle();

    let maxDrift = 0,
      anchorRetained = true;
    while (messages.all(expected).length < 20) {
      if (Date.now() - startedAt > 60_000) throw Error("The twenty replies did not finish");
      labels.add(await meter.getAttribute("aria-label"));
      const capacity = (await popup.textContent()).match(/\/\s*(200k|400k)/i)?.[1];
      if (capacity) capacities.add(capacity.toLowerCase());
      if (!wheelRoundTrip && labels.size >= 3) {
        const top = await list.evaluate((n) => n.scrollTop);
        await page.mouse.wheel(0, -320);
        await page.waitForFunction(
          (top) => document.querySelector("[data-chat-scroll-container]").scrollTop < top - 300,
          top,
        );
        await sleep(220);
        const away = await list.evaluate((n) => n.scrollTop);
        await page.mouse.wheel(0, 320);
        await page.waitForFunction(
          (away) => document.querySelector("[data-chat-scroll-container]").scrollTop > away + 200,
          away,
        );
        await sleep(220);
        wheelOffsetPx = (await list.evaluate((n) => n.scrollTop)) - top;
        wheelRoundTrip = true;
      }
      const current = await readAnchor();
      if (current?.id !== anchor.id) anchorRetained = false;
      const top = await list.evaluate((n, id) => {
        const row = n.querySelector('[data-message-id="' + id + '"]');
        return row ? row.getBoundingClientRect().top - n.getBoundingClientRect().top : null;
      }, anchor.id);
      if (top !== null) {
        const drift = top - anchor.top;
        maxDrift = Math.max(maxDrift, Math.abs(drift));
        if (!positions.length || Math.abs(drift - positions.at(-1).drift) > 0.5)
          positions.push({
            atMs: Date.now() - startedAt,
            drift,
            afterWheel: wheelRoundTrip,
            ...(await list.evaluate((n) => ({
              scrollTop: n.scrollTop,
              height: n.clientHeight,
              scrollHeight: n.scrollHeight,
              rows: n.querySelectorAll("[data-message-id]").length,
            }))),
          });
      }
      await sleep(120);
    }
    recording = false;
    const after = resources();
    const streamCPU = (100000 * (after.cpu - before.cpu)) / (Date.now() - startedAt);
    assert.ok(
      wheelRoundTrip && capacities.size === 2,
      "Scroll reversals must work across both context capacities",
    );
    const sameNode = await originalNode.evaluate((n) => n.isConnected);
    console.log("Live reading point", {
      sameNode,
      maxDrift,
      wheelOffsetPx,
      anchorRetained,
      replayCalls,
      replayBytes,
    });
    assert.ok(labels.size > 1, "The floating token meter must receive live changes");
    assert.ok(await popup.isVisible(), "The context popover closed during streaming");
    await page.keyboard.press("Escape");
    await until(
      () =>
        db
          .prepare(
            "SELECT COUNT(*) AS n FROM projection_thread_sessions WHERE status='ready' AND thread_id LIKE 'history-fixture-%'",
          )
          .get().n === 20,
    );
    assert.deepEqual(
      messages
        .all(expected)
        .map((r) => r.thread_id)
        .sort(),
      keys.map(threadId).sort(),
    );
    assert.ok(messages.all(expected).every((row) => row.n === 1));
    for (const key of keys)
      assert.equal(
        messages.all(promptFor(key)).find((row) => row.thread_id === threadId(key))?.n,
        1,
      );
    const settledWait = 35_000;
    await sleep(settledWait);
    const settled = resources();
    return {
      settledMiB: settled.mb,
      simultaneousTurns: running,
      completedReplies: 20,
      contextUpdates: labels.size,
      contextCapacities: [...capacities],
      distanceFromEnd,
      wheelRoundTrip,
      wheelOffsetPx,
      anchorDriftPx: maxDrift,
      anchorRetained,
      sameNode,
      activeMiB: before.mb,
      endMiB: after.mb,
      streamCPU,
      replayCalls,
      replayBytes,
      positions,
    };
  } finally {
    db.close();
  }
}
