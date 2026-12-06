import "../../../index.css";
import "./remoteSettings.css";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { RemoteHero } from "./RemoteHero";
import RemoteMotionPlayer from "./RemoteMotionPlayer";

afterEach(() => vi.restoreAllMocks());

const sceneAnimations = () =>
  document.querySelector('[data-testid="remote-scene"]')?.getAnimations({ subtree: true }) ?? [];

it("loops as a CSS animation that changes no DOM while it plays", async () => {
  await page.viewport(900, 600);
  const screen = await render(
    <div className="remote-settings">
      <RemoteHero />
    </div>,
  );
  await expect.element(screen.getByRole("button", { name: "Pause animation" })).toBeVisible();
  await expect.poll(() => sceneAnimations().length).toBeGreaterThan(0);
  expect(sceneAnimations().every((animation) => animation.playState === "running")).toBe(true);
  expect(
    sceneAnimations().every(
      (animation) => animation.effect?.getComputedTiming().iterations === Infinity,
    ),
  ).toBe(true);

  // The Remotion player rewrote about 800 SVG circles 30 times a second (121k mutations in 4 s).
  let mutations = 0;
  const observer = new MutationObserver((records) => {
    mutations += records.length;
  });
  observer.observe(screen.container, { attributes: true, childList: true, subtree: true });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  observer.disconnect();
  expect(mutations).toBe(0);
});

it("pauses offscreen and keeps an explicit user pause when it becomes visible again", async () => {
  const screen = await render(<RemoteMotionPlayer visible />);
  await expect.element(screen.getByRole("button", { name: "Pause animation" })).toBeVisible();
  await screen.rerender(<RemoteMotionPlayer visible={false} />);
  await expect.element(screen.getByRole("button", { name: "Play animation" })).toBeVisible();
  await expect
    .poll(() => sceneAnimations().every((animation) => animation.playState === "paused"))
    .toBe(true);
  await screen.rerender(<RemoteMotionPlayer visible />);
  await expect
    .poll(() => sceneAnimations().every((animation) => animation.playState === "running"))
    .toBe(true);
  await screen.getByRole("button", { name: "Pause animation" }).click();
  await screen.rerender(<RemoteMotionPlayer visible={false} />);
  await screen.rerender(<RemoteMotionPlayer visible />);
  await expect.element(screen.getByRole("button", { name: "Play animation" })).toBeVisible();
  expect(sceneAnimations().every((animation) => animation.playState === "paused")).toBe(true);
});

it("uses a static illustration for reduced motion and fits a narrow viewport", async () => {
  await page.viewport(390, 844);
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: () => true,
  }));
  const screen = await render(
    <div className="remote-settings">
      <RemoteHero />
    </div>,
  );
  await expect.element(screen.getByRole("heading", { name: "Your work. Anywhere." })).toBeVisible();
  await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  expect(
    document.querySelectorAll('[data-testid="remote-motion-stage"] svg').length,
  ).toBeGreaterThan(0);
});
