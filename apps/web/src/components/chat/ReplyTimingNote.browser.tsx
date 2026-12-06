import "../../index.css";

import type { RuntimeTurnTiming } from "@djl/contracts";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ReplyTimingNote } from "./ReplyTimingNote";

afterEach(() => cleanup());

const cold: RuntimeTurnTiming = {
  provider: "claudeAgent",
  start: "cold",
  acceptedAt: "2026-12-06T10:00:00.000Z",
  sessionMs: 0,
  spawnMs: 100,
  hooksMs: 1100,
  readyMs: 2500,
  sentMs: 2500,
  firstTokenMs: 2800,
  doneMs: 3400,
  hooks: [{ ms: 1100, source: "plugin", name: "stripe" }],
};

it("adds the start time to a reply's footer and explains it on hover", async () => {
  render(<ReplyTimingNote timing={cold} meta="10:00 AM" />);
  const note = page.getByText("10:00 AM • Started in 2.8s");
  await expect.element(note).toBeVisible();
  await note.hover();
  await expect
    .element(
      page.getByText(
        "Started in 2.8s — Claude startup 1.1s, startup hooks 1.4s (stripe 1.1s), model 0.3s",
      ),
    )
    .toBeVisible();
  await expect
    .element(page.getByText("Started a new Claude session · finished in 3.4s"))
    .toBeVisible();
});

it("says when the first turn waited for MCP servers", async () => {
  render(
    <ReplyTimingNote
      timing={{
        ...cold,
        preparedMs: 29_000,
        firstTokenMs: 29_800,
        doneMs: 30_100,
        mcpPending: ["firebase", "slow"],
      }}
      meta="10:00 AM"
    />,
  );
  const note = page.getByText("10:00 AM • Started in 29.8s");
  await expect.element(note).toBeVisible();
  await note.hover();
  await expect
    .element(
      page.getByText(
        /Claude waiting for MCP servers 26\.5s \(firebase, slow not ready\), model 0\.8s/,
      ),
    )
    .toBeVisible();
});
