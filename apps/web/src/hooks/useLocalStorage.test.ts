import * as Schema from "effect/Schema";
import { expect, it, vi } from "vitest";

import { getLocalStorageItem, setLocalStorageItem } from "./useLocalStorage";

vi.mock("effect/Schema", async (importOriginal) => {
  const actual = await importOriginal<typeof import("effect/Schema")>();
  return { ...actual, fromJsonString: vi.fn(actual.fromJsonString) };
});

const Layout = Schema.Struct({ width: Schema.Finite, pinned: Schema.Boolean });

it("reads back stored values and derives the JSON codec once per schema", () => {
  setLocalStorageItem("layout", { width: 320, pinned: true }, Layout);
  setLocalStorageItem("count", 7, Schema.Finite);

  expect(getLocalStorageItem("layout", Layout)).toEqual({ width: 320, pinned: true });
  expect(getLocalStorageItem("layout", Layout)).toEqual({ width: 320, pinned: true });
  expect(getLocalStorageItem("count", Schema.Finite)).toBe(7);
  expect(getLocalStorageItem("missing", Layout)).toBeNull();

  // Deriving the codec copies the whole schema; five reads and writes must not do it five times.
  expect(Schema.fromJsonString).toHaveBeenCalledTimes(2);
});

it("still rejects stored data that does not match the schema", () => {
  setLocalStorageItem("count", 7, Schema.Finite);
  expect(() => getLocalStorageItem("count", Layout)).toThrow();
});
