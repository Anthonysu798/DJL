import "../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { SpreadsheetFilePreview } from "./SpreadsheetFilePreview";

async function mountSheet(body: string, status = 200) {
  vi.spyOn(window, "fetch").mockResolvedValue(new Response(body, { status }));
  const host = document.createElement("div");
  host.style.cssText = "width: 640px; height: 480px; display: flex;";
  document.body.append(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = await render(
    <QueryClientProvider client={client}>
      <SpreadsheetFilePreview filePath="data/ideas.csv" cwd="/work" previewGrant={null} />
    </QueryClientProvider>,
    { container: host },
  );
  return {
    async [Symbol.asyncDispose]() {
      await screen.unmount();
      host.remove();
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SpreadsheetFilePreview", () => {
  it("shows a CSV as a grid with column letters and row numbers", async () => {
    await using _ = await mountSheet('Month,Hours,Notes\nJan,4.5,"Budget, tracker"\n');
    await expect.element(page.getByRole("columnheader", { name: "C" })).toBeVisible();
    await expect.element(page.getByRole("cell", { name: "Budget, tracker" })).toBeVisible();
    await expect.element(page.getByRole("rowheader", { name: "2" })).toBeVisible();
  });

  it("says so when the file cannot be read", async () => {
    await using _ = await mountSheet("", 404);
    await expect.element(page.getByText("Couldn't read this spreadsheet.")).toBeVisible();
  });
});
