import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useLocation,
} from "@tanstack/react-router";
import { act, useState } from "react";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import {
  DesktopWorkspaceTabs,
  nextWorkspaceTabs,
  replaceActiveDesktopTabOnNextNavigation,
} from "./DesktopWorkspaceTabs";
import "../index.css";

describe("Desktop workspace tabs", () => {
  it("opens visited routes, returns to an earlier tab, and closes the active tab", async () => {
    const onNewChat = vi.fn();
    function Shell() {
      const title = useLocation({
        select: (location) => (location.pathname === "/first" ? "First chat" : "Second chat"),
      });
      return (
        <>
          <div style={{ width: 270 }}>
            <DesktopWorkspaceTabs
              opensTab
              title={title}
              onNewChat={onNewChat}
              newChatLabel="New chat"
            />
          </div>
          <Outlet />
        </>
      );
    }
    const root = createRootRoute({ component: Shell });
    const first = createRoute({
      getParentRoute: () => root,
      path: "/first",
      component: () => <h1>First conversation</h1>,
    });
    const second = createRoute({
      getParentRoute: () => root,
      path: "/second",
      component: () => <h1>Second conversation</h1>,
    });
    const history = createHashHistory();
    history.replace("/first");
    const router = createRouter({ routeTree: root.addChildren([first, second]), history });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("heading", { name: "First conversation" })).toBeVisible();
    history.push("/second");
    await expect.element(page.getByRole("link", { name: "Second chat" })).toBeVisible();
    const selected = page
      .getByRole("link", { name: "Second chat" })
      .element()
      .closest(".djl-desktop-tab")!;
    const strip = selected.parentElement!;
    expect(selected.getBoundingClientRect().right).toBeLessThanOrEqual(
      strip.getBoundingClientRect().right + 1,
    );
    await page.getByRole("link", { name: "First chat" }).click();
    await expect.element(page.getByRole("heading", { name: "First conversation" })).toBeVisible();
    await page.getByRole("button", { name: "Close: First chat" }).click();
    await expect.element(page.getByRole("heading", { name: "Second conversation" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: "First chat" })).not.toBeInTheDocument();
    await page.getByRole("button", { name: "New chat", exact: true }).click();
    expect(onNewChat).toHaveBeenCalledOnce();
    history.destroy();
  });

  it("gives a draft chat no tab until its first message makes it a real chat", async () => {
    let promote: (() => void) | undefined;
    function Shell() {
      const pathname = useLocation({ select: (location) => location.pathname });
      const [promoted, setPromoted] = useState(false);
      promote = () => setPromoted(true);
      const isDraft = pathname === "/draft" && !promoted;
      const title = pathname === "/first" ? "First chat" : isDraft ? "New chat" : "Real chat";
      return (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            opensTab
            title={title}
            isDraft={isDraft}
            onNewChat={() => {}}
            newChatLabel="New thread"
          />
          <Outlet />
        </div>
      );
    }
    const root = createRootRoute({ component: Shell });
    const routes = ["/first", "/draft"].map((path) =>
      createRoute({ getParentRoute: () => root, path, component: () => <h1>{path}</h1> }),
    );
    const history = createHashHistory();
    history.replace("/first");
    const router = createRouter({ routeTree: root.addChildren(routes), history });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("link", { name: "First chat" })).toBeVisible();

    history.push("/draft");
    await expect.element(page.getByRole("heading", { name: "/draft" })).toBeVisible();
    expect(page.getByRole("link").elements()).toHaveLength(1);
    expect(page.getByRole("link", { name: "New chat" }).elements()).toHaveLength(0);
    // Nothing is highlighted while the draft is open.
    expect(page.getByRole("link", { name: "First chat" }).element()).not.toHaveAttribute(
      "aria-current",
    );

    act(() => promote?.());
    await expect
      .element(page.getByRole("link", { name: "Real chat" }))
      .toHaveAttribute("aria-current", "page");
    expect(page.getByRole("link").elements()).toHaveLength(2);
    history.destroy();
  });

  it("drops a tab whose route turns out to be a draft", async () => {
    let markDraft: (() => void) | undefined;
    function Shell() {
      const [isDraft, setIsDraft] = useState(false);
      markDraft = () => setIsDraft(true);
      return (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            opensTab
            title="New chat"
            isDraft={isDraft}
            onNewChat={() => {}}
            newChatLabel="New thread"
          />
          <Outlet />
        </div>
      );
    }
    const root = createRootRoute({ component: Shell });
    const draft = createRoute({
      getParentRoute: () => root,
      path: "/draft",
      component: () => <h1>Draft</h1>,
    });
    const history = createHashHistory();
    history.replace("/draft");
    const router = createRouter({ routeTree: root.addChildren([draft]), history });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("link", { name: "New chat" })).toBeVisible();
    act(() => markDraft?.());
    await expect.element(page.getByRole("link", { name: "New chat" })).not.toBeInTheDocument();
    history.destroy();
  });

  it("shows an empty tab bar when the app opens on a draft", async () => {
    const root = createRootRoute({
      component: () => (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            opensTab
            title="New chat"
            isDraft
            onNewChat={() => {}}
            newChatLabel="New thread"
          />
          <Outlet />
        </div>
      ),
    });
    const draft = createRoute({
      getParentRoute: () => root,
      path: "/draft",
      component: () => <h1>Draft</h1>,
    });
    const history = createHashHistory();
    history.replace("/draft");
    const router = createRouter({ routeTree: root.addChildren([draft]), history });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("heading", { name: "Draft" })).toBeVisible();
    expect(page.getByRole("link").elements()).toHaveLength(0);
    await expect.element(page.getByRole("button", { name: "New thread" })).toBeVisible();
    history.destroy();
  });

  it("keeps one tab when the Work / Code switch swaps the draft", async () => {
    function Shell() {
      const title = useLocation({ select: (location) => `Draft ${location.pathname}` });
      return (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            opensTab
            title={title}
            onNewChat={() => {}}
            newChatLabel="New chat"
          />
          <Outlet />
        </div>
      );
    }
    const root = createRootRoute({ component: Shell });
    const routes = ["/a", "/b", "/c"].map((path) =>
      createRoute({ getParentRoute: () => root, path, component: () => <h1>{path}</h1> }),
    );
    const history = createHashHistory();
    history.replace("/a");
    const router = createRouter({ routeTree: root.addChildren(routes), history });
    render(<RouterProvider router={router} />);
    await expect.element(page.getByRole("link", { name: "Draft /a" })).toBeVisible();
    for (const path of ["/b", "/c"]) {
      replaceActiveDesktopTabOnNextNavigation();
      history.push(path);
      await expect.element(page.getByRole("link", { name: `Draft ${path}` })).toBeVisible();
    }
    expect(page.getByRole("link").elements()).toHaveLength(1);
    // A plain navigation afterwards opens its own tab again.
    history.push("/a");
    await expect.element(page.getByRole("link", { name: "Draft /a" })).toBeVisible();
    expect(page.getByRole("link").elements()).toHaveLength(2);
    history.destroy();
  });

  function mountRoutePagesShell(onNewChat: () => void = () => {}) {
    function Shell() {
      const pathname = useLocation({ select: (location) => location.pathname });
      const opensTab = pathname.startsWith("/chat-");
      return (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            title={opensTab ? "Chat A" : pathname === "/settings" ? "Settings" : "Plugins"}
            opensTab={opensTab}
            onNewChat={onNewChat}
            newChatLabel="New thread"
          />
          <Outlet />
        </div>
      );
    }
    const root = createRootRoute({ component: Shell });
    const routes = ["/chat-a", "/settings", "/plugins"].map((path) =>
      createRoute({ getParentRoute: () => root, path, component: () => <h1>{path}</h1> }),
    );
    const history = createHashHistory();
    history.replace("/chat-a");
    const router = createRouter({ routeTree: root.addChildren(routes), history });
    render(<RouterProvider router={router} />);
    return { history, router };
  }

  it("route pages never open tabs and leave chat tabs unhighlighted", async () => {
    const { history, router } = mountRoutePagesShell();
    await expect.element(page.getByRole("link", { name: "Chat A" })).toBeVisible();
    history.push("/settings");
    await expect.element(page.getByRole("heading", { name: "/settings" })).toBeVisible();
    history.push("/plugins");
    await expect.element(page.getByRole("heading", { name: "/plugins" })).toBeVisible();

    const tabs = document.querySelectorAll(".djl-desktop-tab");
    expect(tabs).toHaveLength(1);
    expect(tabs[0]?.textContent).toContain("Chat A");
    expect(document.querySelectorAll('.djl-desktop-tab[data-active="true"]')).toHaveLength(0);

    await page.getByRole("link", { name: "Chat A" }).click();
    await expect.element(page.getByRole("heading", { name: "/chat-a" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/chat-a");
    await expect
      .element(page.getByRole("link", { name: "Chat A" }))
      .toHaveAttribute("aria-current", "page");
    expect(document.querySelector(".djl-desktop-tab")).toHaveAttribute("data-active", "true");
    history.destroy();
  });

  it("closing a tab on a route page does not navigate", async () => {
    const onNewChat = vi.fn();
    const { history, router } = mountRoutePagesShell(onNewChat);
    await expect.element(page.getByRole("link", { name: "Chat A" })).toBeVisible();
    history.push("/plugins");
    await expect.element(page.getByRole("heading", { name: "/plugins" })).toBeVisible();

    await page.getByRole("button", { name: "Close: Chat A" }).click();
    await expect.element(page.getByRole("link", { name: "Chat A" })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/plugins");
    expect(document.querySelectorAll(".djl-desktop-tab")).toHaveLength(0);
    expect(onNewChat).not.toHaveBeenCalled();
    history.destroy();
  });

  it("stacks a switched chat's current provider logo in front of the previous one", async () => {
    function Shell() {
      return (
        <div style={{ width: 600 }}>
          <DesktopWorkspaceTabs
            opensTab
            title="Switched chat"
            provider="claudeAgent"
            previousProvider="codex"
            onNewChat={() => {}}
            newChatLabel="New chat"
          />
          <Outlet />
        </div>
      );
    }
    const root = createRootRoute({ component: Shell });
    const chat = createRoute({
      getParentRoute: () => root,
      path: "/switched",
      component: () => <h1>Switched</h1>,
    });
    const history = createHashHistory();
    history.replace("/switched");
    const router = createRouter({ routeTree: root.addChildren([chat]), history });
    render(<RouterProvider router={router} />);
    const link = page.getByRole("link", { name: "Switched chat" });
    await expect.element(link).toBeVisible();
    const stack = link.element().querySelector("[data-slot=stacked-provider-icon]");
    expect(
      [...(stack?.querySelectorAll<HTMLElement>(":scope > span") ?? [])].map(
        (circle) => circle.dataset.provider,
      ),
    ).toEqual(["codex", "claudeAgent"]);
    history.destroy();
  });
});

const tab = (path: string) => ({ path, href: path, title: path, provider: null });

describe("nextWorkspaceTabs", () => {
  it("adds, refreshes in place, or takes over the replaced tab", () => {
    expect(nextWorkspaceTabs([tab("/a")], tab("/b"), null).map((t) => t.path)).toEqual([
      "/a",
      "/b",
    ]);
    expect(nextWorkspaceTabs([tab("/a"), tab("/b")], tab("/c"), "/a").map((t) => t.path)).toEqual([
      "/c",
      "/b",
    ]);
    expect(nextWorkspaceTabs([tab("/a"), tab("/b")], tab("/b"), "/a").map((t) => t.path)).toEqual([
      "/a",
      "/b",
    ]);
  });
});
