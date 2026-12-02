import * as Schema from "effect/Schema";
import { useEffect } from "react";
import { expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { useLocalStorage } from "../hooks/useLocalStorage";

const KEY = "djl:test:layout";
const Layout = Schema.Struct({ width: Schema.Finite });
const renders = { count: 0 };

/** Like the app settings hook: every instance rewrites its stored value once after mounting. */
function Panel({ label }: { label: string }) {
  const [layout, setLayout] = useLocalStorage(KEY, { width: 320 }, Layout);
  renders.count += 1;
  useEffect(() => {
    setLayout((previous) => ({ ...previous }));
  }, [setLayout]);
  return (
    <button type="button" onClick={() => setLayout({ width: layout.width + 1 })}>
      {label}: {layout.width}
    </button>
  );
}

it("tells other instances about a write only when the stored value changed", async () => {
  localStorage.setItem(KEY, JSON.stringify({ width: 320 }));
  renders.count = 0;
  let changes = 0;
  const countChange = () => {
    changes += 1;
  };
  window.addEventListener("djl:local_storage_change", countChange);

  const screen = await render(
    <>
      <Panel label="First" />
      <Panel label="Second" />
      <Panel label="Third" />
    </>,
  );
  await expect.element(screen.getByRole("button", { name: "Third: 320" })).toBeVisible();
  // Three instances each rewrote the value that was already stored: nothing changed.
  expect(changes).toBe(0);
  // Each instance renders on mount and once more for its own rewrite.
  expect(renders.count).toBeLessThanOrEqual(6);

  await screen.getByRole("button", { name: "First: 320" }).click();
  await expect.element(screen.getByRole("button", { name: "Third: 321" })).toBeVisible();
  expect(changes).toBe(1);

  window.removeEventListener("djl:local_storage_change", countChange);
  localStorage.removeItem(KEY);
  await screen.unmount();
});
