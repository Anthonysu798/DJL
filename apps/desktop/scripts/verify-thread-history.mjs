// Exercise the built renderer and real RPC responses. Only the first page's
// delivery is held so the reading position can be sampled on both sides.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { verifyDeepWheel } from "./measure-worktree-scroll.mjs";
import { historyThreads, worktreeThreads, messageId, threadId } from "./thread-history-fixture.mjs";

export async function verifyThreadHistory(page, root, residentMiB, withWorktrees = false) {
  const id = threadId("large");
  const db = new DatabaseSync(join(root, "state/userdata/state.sqlite"), { readOnly: true });
  const expected = db
    .prepare(
      "SELECT message_id, role, text FROM projection_thread_messages WHERE thread_id = ? ORDER BY created_at, message_id",
    )
    .all(id);
  const tools = db
    .prepare(
      "SELECT activity_id, payload_json FROM projection_thread_activities WHERE thread_id = ? AND kind = 'tool.completed'",
    )
    .all(id);
  db.close();
  let remaining = expected.length;
  let pages = 0;
  let hold = true;
  let release;
  let releaseTail;
  let failure;
  const outputs = new Map();
  function check(batch) {
    const offset = remaining - batch.messages.length;
    for (const [i, message] of batch.messages.entries()) {
      const row = expected[offset + i];
      assert.equal(message.id, row?.message_id);
      assert.equal(message.role, row.role);
      assert.equal(message.text, row.text);
    }
    for (const activity of batch.activities) outputs.set(activity.id, activity.payload);
    remaining = offset;
    assert.equal(batch.hasOlderMessages, remaining > 0);
  }
  await page.routeWebSocket(/\/ws(?:\?|$)/, (socket) => {
    const server = socket.connectToServer();
    const requests = new Set();
    socket.onMessage((message) => {
      const packet = JSON.parse(message);
      if (packet.tag === "orchestration.getMessagePage" && packet.payload.threadId === id)
        requests.add(String(packet.id));
      server.send(message);
    });
    server.onMessage((message) => {
      const packet = JSON.parse(message);
      try {
        if (remaining === expected.length) {
          const snapshot = packet.values?.find(
            (item) => item.snapshot?.thread?.id === id,
          )?.snapshot;
          if (snapshot) {
            check(snapshot.thread);
            releaseTail = () => socket.send(message);
            return;
          }
        }
        if (packet._tag === "Exit" && requests.delete(String(packet.requestId))) {
          check(packet.exit.value);
          pages++;
          if (hold) {
            hold = false;
            release = () => socket.send(message);
            return;
          }
        }
      } catch (error) {
        failure = error;
      }
      socket.send(message);
    });
  });
  async function until(predicate) {
    const deadline = Date.now() + 30_000;
    while (!predicate()) {
      if (failure) throw failure;
      if (Date.now() > deadline)
        throw Error("Timed out checking history at " + remaining + " remaining messages");
      await sleep(25);
    }
    if (failure) throw failure;
  }
  await page.reload();
  await until(() => releaseTail !== undefined);
  const editor = page.getByTestId("composer-editor");
  await editor.click();
  await page.keyboard.insertText("Typing before the first snapshot");
  const typedDraft = await editor.textContent();
  assert.ok(typedDraft.includes("Typing before the first snapshot"));
  const owner = await editor.elementHandle();
  releaseTail();
  await page.waitForSelector('[data-message-id="' + messageId("large", 9999) + '"]');
  assert.equal(await editor.textContent(), typedDraft);
  assert.ok(
    await owner.evaluate((node) => node.isConnected && node === document.activeElement),
    "The editor retains focus and text when the first snapshot arrives",
  );
  await editor.fill("");
  await until(() => remaining < expected.length);
  const list = page.locator("[data-chat-scroll-container]");
  await list.evaluate((node) => {
    node.scrollTop = 130;
  });
  await until(() => release !== undefined);
  const anchor = await list.evaluate((node) => {
    const top = node.getBoundingClientRect().top;
    const visible = [...node.querySelectorAll("[data-message-id]")]
      .map((row) => ({ id: row.dataset.messageId, y: row.getBoundingClientRect().top - top }))
      .filter((row) => row.y >= 0 && row.y < node.clientHeight)
      .sort((a, b) => a.y - b.y);
    return visible[0];
  });
  assert.ok(anchor, "Visible anchor before prepend");
  release();
  await page.waitForFunction(({ id, y }) => {
    const row = document.querySelector('[data-message-id="' + id + '"]');
    const list = document.querySelector("[data-chat-scroll-container]");
    return (
      list?.scrollTop > 500 &&
      row &&
      Math.abs(row.getBoundingClientRect().top - list.getBoundingClientRect().top - y) <= 2
    );
  }, anchor);
  await sleep(300);
  const drift = await list.evaluate(
    (node, anchor) =>
      node.querySelector('[data-message-id="' + anchor.id + '"]').getBoundingClientRect().top -
      node.getBoundingClientRect().top -
      anchor.y,
    anchor,
  );
  assert.ok(Math.abs(drift) <= 2, "Anchor moved by " + drift + " px");
  // Repeated upward jumps traverse the real virtualization and pagination path.
  while (remaining > 0) {
    const previous = remaining;
    await list.evaluate((node) => {
      node.scrollTop = 0;
    });
    await until(() => remaining < previous);
    if (remaining > 0)
      await page.waitForFunction(
        () => document.querySelector("[data-chat-scroll-container]")?.scrollTop > 500,
      );
  }
  for (const row of tools)
    assert.deepEqual(outputs.get(row.activity_id), JSON.parse(row.payload_json));
  const deepWheel = withWorktrees ? await verifyDeepWheel(page) : undefined;
  if (deepWheel) console.log("Deep wheel traversal", deepWheel);
  await list.evaluate((node) => {
    node.scrollTop = 0;
  });
  await page.waitForSelector('[data-message-id="' + messageId("large", 0) + '"]');
  const rail = page.locator('nav[aria-label="Message navigation"]');
  const buttons = rail.getByRole("button");
  const rendered = await buttons.count();
  assert.ok(rendered > 0 && rendered < 300, "Bounded navigation rail on a wide desktop");
  await buttons.first().focus();
  await page.keyboard.press("End");
  await page.waitForFunction(() =>
    document.activeElement?.ariaLabel?.includes("Fixture large message 9998"),
  );
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-message-id="' + messageId("large", 9998) + '"]');
  const cdp = await page.context().newCDPSession(page);
  async function memory() {
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    return { rssMiB: residentMiB(), rendererHeapMiB: Math.round(usedSize / 1024 ** 2) };
  }
  const afterDeepScroll = await memory();
  for (let round = 0; round < 4; round++) {
    for (const size of withWorktrees
      ? ["worktree-2", "worktree-3", "large"]
      : ["small", "medium", "large"]) {
      await page
        .locator("[data-thread-item]")
        .getByText("History " + size, { exact: true })
        .first()
        .click();
      await page.waitForSelector(
        '[data-message-id="' +
          messageId(size, (withWorktrees ? worktreeThreads : historyThreads)[size] - 1) +
          '"]',
      );
      if (size === "large") {
        await page.waitForFunction(() =>
          document
            .querySelector('nav[aria-label="Message navigation"] button')
            ?.ariaLabel?.includes("Fixture large message 9936"),
        );
      }
    }
  }
  const afterSwitches = await memory();
  await sleep(32_000);
  const at32s = await memory();
  await sleep(10_000);
  const at42s = await memory();
  await cdp.send("HeapProfiler.collectGarbage");
  const afterGC = await memory();
  return {
    messages: expected.length,
    commandOutputs: tools.length,
    pages,
    ...(deepWheel ? { deepWheel } : {}),
    anchorDriftPx: drift,
    railButtons: rendered,
    memory: { afterDeepScroll, afterSwitches, at32s, at42s, afterGC },
  };
}
