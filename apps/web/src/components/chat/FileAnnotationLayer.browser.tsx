import "../../index.css";

import type { ThreadId } from "@djl/contracts";
import { page, userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { FileAnnotationLayer } from "./FileAnnotationLayer";

const threadId = "thread-annotate" as ThreadId;

async function mountLayer() {
  const host = document.createElement("div");
  host.style.cssText = "width: 480px; height: 520px; display: flex;";
  document.body.append(host);
  const screen = await render(
    <FileAnnotationLayer
      threadId={threadId}
      filePath="docs/report.pdf"
      absolutePath="/work/docs/report.pdf"
    >
      <div className="flex-1 overflow-auto bg-white">
        <div style={{ height: 1400 }}>Quarterly report</div>
      </div>
    </FileAnnotationLayer>,
    { container: host },
  );
  return {
    async [Symbol.asyncDispose]() {
      await screen.unmount();
      host.remove();
    },
  };
}

async function clickLayer(x: number, y: number) {
  const layer = document.querySelector<HTMLElement>("[data-annotation-layer]")!;
  const rect = layer.getBoundingClientRect();
  const init = { bubbles: true, clientX: rect.left + x, clientY: rect.top + y, button: 0 };
  layer.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerId: 1 }));
  layer.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerId: 1 }));
  await expect.poll(() => document.activeElement?.tagName).toBe("INPUT");
}

afterEach(() => {
  useComposerDraftStore.getState().clearDraftThread(threadId);
});

describe("FileAnnotationLayer", () => {
  it("numbers comment pins, drops empty ones and sends one annotation to the composer", async () => {
    await using _ = await mountLayer();
    await page.getByRole("button", { name: "Annotate", exact: true }).click();
    await expect.element(page.getByRole("toolbar", { name: "Annotation tools" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();

    await clickLayer(80, 90);
    await userEvent.keyboard("Make the title bigger{Enter}");
    // A pin left empty is removed, so the next real one is still number 2.
    await clickLayer(200, 200);
    await userEvent.keyboard("{Enter}");
    await clickLayer(220, 260);
    await userEvent.keyboard("Wrong total{Enter}");

    await expect.element(page.getByRole("button", { name: "Comment 1" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Comment 2" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Comment 3" })).not.toBeInTheDocument();

    await page.getByRole("button", { name: "Send", exact: true }).click();

    await expect
      .poll(
        () => useComposerDraftStore.getState().draftsByThreadId[threadId]?.browserFindings ?? [],
        // The web fallback renders the view to an image, which takes a moment.
        { timeout: 10_000 },
      )
      .toHaveLength(1);
    const draft = useComposerDraftStore.getState().draftsByThreadId[threadId]!;
    const finding = draft.browserFindings[0]!;
    expect(finding.comment).toBe(
      "Annotated report.pdf: (1) Make the title bigger; (2) Wrong total.",
    );
    expect(finding.page).toEqual({ url: "file:///work/docs/report.pdf", title: "report.pdf" });
    expect(draft.images.map((image) => image.id)).toContain(finding.imageId);
    // Sending closes the tools and clears the marks.
    await expect.element(page.getByRole("button", { name: "Annotate", exact: true })).toBeVisible();
  });

  it("closes with Escape and starts clean next time", async () => {
    await using _ = await mountLayer();
    await page.getByRole("button", { name: "Annotate", exact: true }).click();
    await clickLayer(60, 60);
    await userEvent.keyboard("Note{Enter}");
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("toolbar", { name: "Annotation tools" }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "Annotate", exact: true }).click();
    await expect.element(page.getByRole("button", { name: "Comment 1" })).not.toBeInTheDocument();
  });
});
