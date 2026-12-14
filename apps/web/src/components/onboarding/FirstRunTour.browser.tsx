import "../../index.css";

import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { userEvent, page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { SidebarProvider } from "~/components/ui/sidebar";
import {
  FIRST_RUN_TOUR_STORAGE_KEY,
  FIRST_RUN_TOUR_VERSION,
  FIRST_RUN_TUTORIAL_REPLAY_TARGET,
  MODEL_PICKER_TARGET,
  requestFirstRunTourReplay,
} from "~/onboarding/firstRunTour";
import { useStore } from "~/store";
import { FirstRunTour } from "./FirstRunTour";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

/** Stand-ins for the real surfaces; "usage" is left out, like in a browser. */
function TourFixture() {
  return (
    <QueryClientProvider client={queryClient}>
      <SidebarProvider open>
        <div className="flex h-screen w-screen items-start gap-3 p-6">
          <nav data-onboarding-target="sidebar-nav">Sidebar</nav>
          <form data-onboarding-target="composer">
            <textarea aria-label="Message" />
          </form>
          <button data-onboarding-target={MODEL_PICKER_TARGET} type="button">
            Model
          </button>
          <button data-onboarding-target="work-mode" type="button">
            Work
          </button>
          <button data-onboarding-target={FIRST_RUN_TUTORIAL_REPLAY_TARGET} type="button">
            Account
          </button>
        </div>
        <FirstRunTour />
        <Outlet />
      </SidebarProvider>
    </QueryClientProvider>
  );
}

function createTourRouter(initialEntry = "/") {
  const rootRoute = createRootRoute({ component: TourFixture });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => null,
  });
  const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings",
    component: () => null,
  });
  return createRouter({
    routeTree: rootRoute.addChildren([indexRoute, settingsRoute]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
}

function seenVersion(): number {
  return JSON.parse(window.localStorage.getItem(FIRST_RUN_TOUR_STORAGE_KEY) ?? "{}").seenVersion;
}

describe("FirstRunTour", () => {
  beforeEach(async () => {
    await page.viewport(1440, 900);
  });

  afterEach(async () => {
    await cleanup();
    queryClient.clear();
    window.localStorage.clear();
    useStore.setState({ threadsHydrated: false });
  });

  it("opens the welcome once for a new profile and Skip remembers it", async () => {
    useStore.setState({ threadsHydrated: true });
    await render(<RouterProvider router={createTourRouter()} />);

    await expect.element(page.getByRole("heading", { name: "Welcome to DJL" })).toBeVisible();
    await expect.element(page.getByText("Agents that team up")).toBeVisible();
    await page.getByRole("button", { name: "Skip for now" }).click();

    await expect
      .element(page.getByRole("heading", { name: "Welcome to DJL" }))
      .not.toBeInTheDocument();
    expect(seenVersion()).toBe(FIRST_RUN_TOUR_VERSION);
  });

  it("does not reopen for a profile that has seen this version", async () => {
    window.localStorage.setItem(
      FIRST_RUN_TOUR_STORAGE_KEY,
      JSON.stringify({ seenVersion: FIRST_RUN_TOUR_VERSION }),
    );
    useStore.setState({ threadsHydrated: true });
    await render(<RouterProvider router={createTourRouter()} />);
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
    expect(document.body.textContent).not.toContain("Welcome to DJL");
  });

  it("walks every step on screen, skips a missing one, and lands in the composer", async () => {
    window.localStorage.setItem(
      FIRST_RUN_TOUR_STORAGE_KEY,
      JSON.stringify({ seenVersion: FIRST_RUN_TOUR_VERSION }),
    );
    useStore.setState({ threadsHydrated: true });
    const router = createTourRouter("/settings");
    await render(<RouterProvider router={router} />);

    requestFirstRunTourReplay();
    await page.getByRole("button", { name: "Show me around" }).click();
    // The tour starts on the home screen.
    await expect.poll(() => router.state.location.pathname).toBe("/");

    await expect.element(page.getByText("Ask for anything")).toBeVisible();
    await expect.element(page.getByText("1 of 6")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect.element(page.getByText("Choose the AI")).toBeVisible();
    // Arrow keys move too.
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByText("Work or Code", { exact: true })).toBeVisible();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(page.getByText("Choose the AI")).toBeVisible();
    await userEvent.keyboard("{ArrowRight}");
    await page.getByRole("button", { name: "Next" }).click();
    await expect.element(page.getByText("Everything else lives here")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    // No usage bar here, so that step is skipped.
    await expect.element(page.getByText("Account, settings and this guide")).toBeVisible();
    await page.getByRole("button", { name: "Start working" }).click();

    await expect
      .element(page.getByText("Account, settings and this guide"))
      .not.toBeInTheDocument();
    await expect.poll(() => document.activeElement?.getAttribute("aria-label")).toBe("Message");
  });

  it("closes the tour with Escape", async () => {
    window.localStorage.setItem(
      FIRST_RUN_TOUR_STORAGE_KEY,
      JSON.stringify({ seenVersion: FIRST_RUN_TOUR_VERSION }),
    );
    useStore.setState({ threadsHydrated: true });
    await render(<RouterProvider router={createTourRouter()} />);

    requestFirstRunTourReplay();
    await page.getByRole("button", { name: "Show me around" }).click();
    await expect.element(page.getByText("Ask for anything")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByText("Ask for anything")).not.toBeInTheDocument();
  });
});
