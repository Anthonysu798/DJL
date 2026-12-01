import "../index.css";

import type { NativeApi } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { initializeI18nInstance, rendererI18n } from "../i18n";
import { BranchToolbarBranchSelector } from "./BranchToolbarBranchSelector";

const CWD = "/repo";

function installGitApi() {
  const git = {
    listBranches: async () => ({
      isRepo: true,
      hasOriginRemote: true,
      branches: [
        { name: "main", current: true, isDefault: true, worktreePath: null },
        { name: "feature/popovers", current: false, isDefault: false, worktreePath: null },
        { name: "fix/dictation", current: false, isDefault: false, worktreePath: null },
      ],
    }),
    status: async () => ({
      branch: "main",
      hasWorkingTreeChanges: false,
      workingTree: { files: [], insertions: 0, deletions: 0 },
    }),
  };
  window.nativeApi = { git } as unknown as NativeApi;
}

async function renderSelector() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <div style={{ padding: 320, display: "flex", justifyContent: "flex-end" }}>
        <BranchToolbarBranchSelector
          activeProjectCwd={CWD}
          activeThreadBranch="main"
          activeWorktreePath={null}
          branchCwd={CWD}
          effectiveEnvMode="local"
          envLocked={false}
          hasServerThread={false}
          onSetThreadWorkspace={() => {}}
        />
      </div>
    </QueryClientProvider>,
  );
}

describe("BranchToolbarBranchSelector picker", () => {
  beforeAll(async () => {
    await initializeI18nInstance({
      preference: "en",
      instance: rendererI18n,
      documentElement: document.documentElement,
    });
  });

  afterEach(async () => {
    await cleanup();
    delete (window as { nativeApi?: NativeApi }).nativeApi;
  });

  it("filters branches as you type and offers to create a missing one", async () => {
    installGitApi();
    await renderSelector();
    await page.getByRole("combobox").click();
    await expect.element(page.getByRole("option", { name: /feature\/popovers/ })).toBeVisible();
    await expect.element(page.getByRole("option", { name: /fix\/dictation/ })).toBeVisible();

    await page.getByPlaceholder("Search branches").fill("dict");
    await expect.element(page.getByRole("option", { name: /fix\/dictation/ })).toBeVisible();
    await expect
      .element(page.getByRole("option", { name: /feature\/popovers/ }))
      .not.toBeInTheDocument();

    await page.getByPlaceholder("Search branches").fill("release/2");
    await expect.element(page.getByText("No branches match “release/2”")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Create and check out release/2" }))
      .toBeVisible();
  });
});
