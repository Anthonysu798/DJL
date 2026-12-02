import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import FadeContent from "./FadeContent";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

it("stops requesting animation frames after a mount fade has finished", async () => {
  const completed = vi.fn();
  const screen = await render(
    <FadeContent trigger="mount" duration={0.05} onComplete={completed}>
      <p>Weekly report</p>
    </FadeContent>,
  );
  await expect.element(screen.getByText("Weekly report")).toBeVisible();
  await expect.poll(() => completed.mock.calls.length).toBe(1);

  // GSAP's own ticker goes to sleep about two seconds after its last tween.
  await wait(3000);
  const requestFrame = vi.spyOn(window, "requestAnimationFrame");
  await wait(500);
  expect(requestFrame).not.toHaveBeenCalled();

  requestFrame.mockRestore();
  await screen.unmount();
});

it("still reveals scroll-triggered content that is already in view", async () => {
  const completed = vi.fn();
  const screen = await render(
    <FadeContent duration={0.05} onComplete={completed}>
      <p>Scheduled posts</p>
    </FadeContent>,
  );
  await expect.poll(() => completed.mock.calls.length).toBe(1);
  await expect.element(screen.getByText("Scheduled posts")).toBeVisible();
  await screen.unmount();
});
