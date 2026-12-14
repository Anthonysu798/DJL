import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { DesktopShellChrome } from "./DesktopShellChrome";
import { DesktopHeaderPortal } from "./DesktopHeaderPortal";
import { SidebarProvider } from "./ui/sidebar";
import "../index.css";

afterEach(cleanup);

describe("Desktop window chrome", () => {
  it("stays anchored to the window outside a translucent sidebar and hosts the toolbar", async () => {
    await page.viewport(1280, 800);
    const root = createRootRoute({
      component: () => (
        <SidebarProvider className="djl-desktop-shell">
          <div id="djl-desktop-chrome" />
          <div
            style={{
              position: "fixed",
              left: 0,
              top: 46,
              width: 272,
              backdropFilter: "blur(8px)",
            }}
          >
            <DesktopShellChrome
              titleOpensTab
              title="Test chat"
              newChatLabel="New chat"
              onNewChat={vi.fn()}
              statusBar={<button data-testid="usage-status">Usage</button>}
            />
            <DesktopHeaderPortal enabled>
              <button data-testid="thread-controls">Thread controls</button>
            </DesktopHeaderPortal>
          </div>
        </SidebarProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByTestId("thread-controls")).toBeVisible();
    expect(document.querySelector(".djl-desktop-topbar")?.getBoundingClientRect().y).toBe(0);
    // There is no icon rail any more: the sidebar is the only navigation column.
    expect(document.querySelector(".djl-desktop-rail")).toBeNull();
    // Provider usage sits in a status bar along the window's whole bottom edge.
    const statusBar = page.getByTestId("usage-status").element().closest("footer")!;
    expect(statusBar.getBoundingClientRect()).toMatchObject({ x: 0, y: 800 - 28, width: 1280 });
    expect(
      page.getByTestId("thread-controls").element().closest("#djl-desktop-toolbar"),
    ).not.toBeNull();
  });

  it("underlines the top bar and carries the sidebar's seam up through it", async () => {
    await page.viewport(1280, 800);
    const root = createRootRoute({
      component: () => (
        <SidebarProvider className="djl-desktop-shell">
          <div data-slot="sidebar" data-state="expanded" data-testid="sidebar" />
          <div id="djl-desktop-chrome" />
          <DesktopShellChrome
            titleOpensTab
            title="Test chat"
            newChatLabel="New chat"
            onNewChat={vi.fn()}
            statusBar={null}
          />
          <div data-slot="sidebar" data-side="right" data-state="expanded">
            <div data-slot="sidebar-container" data-testid="right-panel" className="fixed top-0" />
          </div>
        </SidebarProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("button", { name: "New chat" })).toBeVisible();
    const topbar = document.querySelector<HTMLElement>(".djl-desktop-topbar")!;
    const hairline = () => getComputedStyle(topbar, "::after");
    const seam = () => getComputedStyle(topbar, "::before");

    // The sidebar (16rem) ends 256px from the window's left edge: the content's seam.
    expect(hairline().height).toBe("1px");
    expect(hairline().left).toBe("256px");
    expect(hairline().right).toBe("0px");
    // It sits on the same row as the sidebar card's top outline, just under the bar.
    expect(hairline().bottom).toBe("-1px");
    expect(seam().width).toBe("1px");
    expect(seam().left).toBe("256px");
    expect(seam().display).not.toBe("none");
    // The bar is clear over the sidebar column, which runs up to the window's top edge.
    expect(getComputedStyle(topbar).backgroundImage).toContain("rgba(0, 0, 0, 0) 256px");

    // A right-hand panel starts under the bar, so the bar never covers its header.
    expect(page.getByTestId("right-panel").element().getBoundingClientRect().y).toBe(46);

    // With the sidebar collapsed the content starts at the window edge, with no seam to carry.
    page.getByTestId("sidebar").element().setAttribute("data-state", "collapsed");
    expect(hairline().left).toBe("0px");
    expect(seam().display).toBe("none");
  });
});
