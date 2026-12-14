// FILE: usePdfViewerActions.browser.tsx
// Purpose: The PDF viewer is never fullscreen before its root element mounts.
// Layer: Browser hook test

import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { usePdfViewerActions } from "./usePdfViewerActions";

function Probe(props: { attachRoot: boolean }) {
  const actions = usePdfViewerActions("/pdf/test.pdf");
  return (
    <div
      ref={props.attachRoot ? actions.setRoot : undefined}
      data-testid="probe"
      data-fullscreen={String(actions.isFullscreen)}
      className={actions.fullscreenClassName}
    />
  );
}

describe("usePdfViewerActions", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("is not fullscreen while the viewer root has not mounted (loading state)", async () => {
    const screen = await render(<Probe attachRoot={false} />);
    const probe = screen.getByTestId("probe");
    await expect.element(probe).toHaveAttribute("data-fullscreen", "false");
    expect(probe.element().className).not.toContain("fixed");
  });

  it("is not fullscreen once the viewer root mounts", async () => {
    const screen = await render(<Probe attachRoot />);
    await expect.element(screen.getByTestId("probe")).toHaveAttribute("data-fullscreen", "false");
  });
});
