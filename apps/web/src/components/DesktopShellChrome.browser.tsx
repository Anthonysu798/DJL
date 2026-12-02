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
  it("stays anchored to the window outside a translucent sidebar and preserves rail actions and order", async () => {
    await page.viewport(1280, 800);
    const onHome = vi.fn();
    const root = createRootRoute({
      component: () => (
        <SidebarProvider className="djl-desktop-shell">
          <div id="djl-desktop-chrome" />
          <div
            style={{
              position: "fixed",
              left: 52,
              top: 46,
              width: 238,
              backdropFilter: "blur(8px)",
            }}
          >
            <DesktopShellChrome
              titleOpensTab
              title="Test chat"
              newChatLabel="New chat"
              onNewChat={vi.fn()}
              account={<button data-testid="rail-account">Account</button>}
              usage={<button data-testid="rail-usage">Usage</button>}
              update={<button data-testid="rail-update">Update</button>}
              items={[{ label: "Home", icon: "home", active: true, onClick: onHome }]}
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
    await expect.element(page.getByRole("button", { name: "Home", exact: true })).toBeVisible();
    const rail = page.getByRole("navigation", { name: "DJL", exact: true }).element();
    expect(rail.getBoundingClientRect().x).toBe(0);
    expect(rail.getBoundingClientRect().y).toBe(46);
    expect(document.querySelector(".djl-desktop-topbar")?.getBoundingClientRect().y).toBe(0);
    const railBottom = ["rail-update", "rail-usage", "rail-account"].map(
      (testId) => page.getByTestId(testId).element().getBoundingClientRect().y,
    );
    expect(railBottom).toEqual(railBottom.toSorted((a, b) => a - b));
    expect(new Set(railBottom).size).toBe(3);
    expect(page.getByTestId("rail-usage").element().closest(".djl-desktop-rail")).toBe(rail);
    await expect.element(page.getByTestId("thread-controls")).toBeVisible();
    expect(
      page.getByTestId("thread-controls").element().closest("#djl-desktop-toolbar"),
    ).not.toBeNull();
    await page.getByRole("button", { name: "Home", exact: true }).click();
    expect(onHome).toHaveBeenCalledOnce();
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
            account={null}
            usage={null}
            update={null}
            items={[{ label: "Home", icon: "home", active: true, onClick: vi.fn() }]}
          />
        </SidebarProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("button", { name: "Home", exact: true })).toBeVisible();
    const topbar = document.querySelector<HTMLElement>(".djl-desktop-topbar")!;
    const hairline = () => getComputedStyle(topbar, "::after");
    const seam = () => getComputedStyle(topbar, "::before");

    // The sidebar (16rem) ends 52px + 256px from the window's left edge: the content's seam.
    expect(hairline().height).toBe("1px");
    expect(hairline().left).toBe("308px");
    expect(hairline().right).toBe("0px");
    // It sits on the same row as the sidebar card's top outline, just under the bar.
    expect(hairline().bottom).toBe("-1px");
    expect(seam().width).toBe("1px");
    expect(seam().left).toBe("308px");
    expect(seam().display).not.toBe("none");

    // With the sidebar collapsed the content starts at the rail, and there is no seam to carry.
    page.getByTestId("sidebar").element().setAttribute("data-state", "collapsed");
    expect(hairline().left).toBe("52px");
    expect(seam().display).toBe("none");
  });
});
