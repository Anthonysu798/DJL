import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import type { WorkLogEntry } from "~/session-logic";

import { BotApprovalCard } from "./BotApprovalCard";
import { PullRequestCard } from "./PullRequestCard";
import { StepsTimeline } from "./StepsTimeline";
import { TaskListCard } from "./TaskListCard";
import { describeWorkStep } from "./timelineSteps";
import "../../../index.css";

const state = vi.hoisted(() => ({
  approvals: [] as Array<Record<string, unknown>>,
  prState: "open" as "open" | "merged",
}));
const api = vi.hoisted(() => ({
  bots: {
    listApprovals: vi.fn(async () => ({ approvals: state.approvals })),
    resolveApproval: vi.fn(async (input: { id: string; action: string; body?: string }) => {
      state.approvals = state.approvals.map((entry) =>
        entry.id === input.id
          ? {
              ...entry,
              status: input.action === "approve" ? "approved" : "skipped",
              finalBody: input.body ?? entry.body,
            }
          : entry,
      );
      return state.approvals[0];
    }),
  },
  git: {
    pullRequestSnapshot: vi.fn(async () => ({
      pullRequest: {
        number: 214,
        title: "Add the free plan",
        url: "https://github.com/acme/site/pull/214",
        baseBranch: "main",
        headBranch: "free-plan",
        state: state.prState,
        isDraft: false,
        mergeability: "mergeable",
        additions: 38,
        deletions: 12,
        changedFiles: 4,
      },
      checks: [{ name: "CI", status: "success", url: null }],
      comments: [],
      commentsTruncated: false,
      commentsError: null,
    })),
    mergePullRequest: vi.fn(async () => {
      state.prState = "merged";
      return {};
    }),
    deletePullRequestBranch: vi.fn(async () => ({ branch: "free-plan" })),
  },
  shell: { openExternal: vi.fn(async () => {}) },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));

const wrap = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

afterEach(async () => {
  await cleanup();
  state.approvals = [];
  state.prState = "open";
  for (const group of [api.bots, api.git]) for (const fn of Object.values(group)) fn.mockClear();
});

describe("buddy output cards", () => {
  it("a plan shows its steps and how far along it is", async () => {
    await wrap(
      <TaskListCard
        taskList={{
          explanation: "Verify plan limits",
          tasks: [
            { task: "Read the release notes", status: "completed" },
            { task: "Check the pricing page", status: "completed" },
          ],
        }}
      />,
    );
    await expect.element(page.getByText("Verify plan limits")).toBeVisible();
    await expect.element(page.getByText("2 of 2 steps")).toBeVisible();
    await expect.element(page.getByText("Finished")).toBeVisible();
  });

  it("a draft can be edited, then approved with the new text", async () => {
    state.approvals = [
      {
        id: "a1",
        botId: "b1",
        threadId: "t1",
        kind: "email",
        title: "Reply to Dana about the refund",
        body: "Hi Dana, your refund is on its way.",
        recipient: "dana@example.com",
        status: "pending",
        createdAt: "2026-12-13T10:00:00.000Z",
        resolvedAt: null,
        finalBody: null,
      },
    ];
    await wrap(<BotApprovalCard approvalId="a1" />);
    await expect.element(page.getByText("Waiting for your OK")).toBeVisible();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("textbox").fill("Hi Dana, the refund went out today.");
    await page.getByRole("button", { name: "Approve and send" }).click();
    await vi.waitFor(() =>
      expect(api.bots.resolveApproval).toHaveBeenCalledWith({
        id: "a1",
        action: "approve",
        body: "Hi Dana, the refund went out today.",
      }),
    );
    await expect.element(page.getByText("Approved")).toBeVisible();
  });

  it("a ready pull request merges, then its branch can be deleted", async () => {
    await wrap(
      <PullRequestCard
        pullRequest={{
          url: "https://github.com/acme/site/pull/214",
          repo: "acme/site",
          number: 214,
        }}
        cwd="/repo"
      />,
    );
    await expect.element(page.getByText("Merge it?")).toBeVisible();
    await expect.element(page.getByText("Ready to merge")).toBeVisible();
    await expect.element(page.getByText("4 files · +38 −12")).toBeVisible();
    await page.getByRole("button", { name: "Merge" }).click();
    await vi.waitFor(() =>
      expect(api.git.mergePullRequest).toHaveBeenCalledWith({
        cwd: "/repo",
        reference: "https://github.com/acme/site/pull/214",
        method: "squash",
      }),
    );
    await expect.element(page.getByText("Merged")).toBeVisible();
    await page.getByRole("button", { name: "Delete branch" }).click();
    await expect.element(page.getByText("Deleted free-plan")).toBeVisible();
  });

  it("the steps read as a timeline of searches, reads and tool steps", async () => {
    const entry = (fields: Partial<WorkLogEntry>): WorkLogEntry => ({
      id: fields.id ?? "e",
      createdAt: "2026-12-13T10:00:00.000Z",
      label: "Tool call",
      tone: "tool",
      ...fields,
    });
    await wrap(
      <StepsTimeline
        steps={[
          entry({
            id: "1",
            itemType: "web_search",
            detail: 'WebSearch: {"query":"ICN to BKK fares"}',
          }),
          entry({
            id: "2",
            toolName: "WebFetch",
            detail: '{"url":"https://www.kayak.com/flights"}',
          }),
          entry({
            id: "3",
            label: "Ran command",
            command: "npm test",
            itemType: "command_execution",
          }),
        ].map(describeWorkStep)}
        live
      />,
    );
    await expect.element(page.getByText("Searched")).toBeVisible();
    await expect.element(page.getByText("ICN to BKK fares")).toBeVisible();
    await expect.element(page.getByText("kayak.com/flights")).toBeVisible();
    // The newest step is the live one.
    expect(document.querySelector('[data-state="live"]')?.getAttribute("data-step-kind")).toBe(
      "tool",
    );
  });
});
