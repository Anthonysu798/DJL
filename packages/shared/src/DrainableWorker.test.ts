import { it } from "@effect/vitest";
import { describe, expect } from "vitest";
import { Deferred, Effect } from "effect";

import { makeDrainableWorker, makeKeyedDrainableWorker } from "./DrainableWorker";

describe("makeDrainableWorker", () => {
  it.live("waits for work enqueued during active processing before draining", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const processed: string[] = [];
        const firstStarted = yield* Deferred.make<void>();
        const releaseFirst = yield* Deferred.make<void>();
        const secondStarted = yield* Deferred.make<void>();
        const releaseSecond = yield* Deferred.make<void>();

        const worker = yield* makeDrainableWorker((item: string) =>
          Effect.gen(function* () {
            if (item === "first") {
              yield* Deferred.succeed(firstStarted, undefined).pipe(Effect.orDie);
              yield* Deferred.await(releaseFirst);
            }

            if (item === "second") {
              yield* Deferred.succeed(secondStarted, undefined).pipe(Effect.orDie);
              yield* Deferred.await(releaseSecond);
            }

            processed.push(item);
          }),
        );

        yield* worker.enqueue("first");
        yield* Deferred.await(firstStarted);

        const drained = yield* Deferred.make<void>();
        yield* Effect.forkChild(
          worker.drain.pipe(
            Effect.tap(() => Deferred.succeed(drained, undefined).pipe(Effect.orDie)),
          ),
        );

        yield* worker.enqueue("second");
        yield* Deferred.succeed(releaseFirst, undefined);
        yield* Deferred.await(secondStarted);

        expect(yield* Deferred.isDone(drained)).toBe(false);

        yield* Deferred.succeed(releaseSecond, undefined);
        yield* Deferred.await(drained);

        expect(processed).toEqual(["first", "second"]);
      }),
    ),
  );
});

describe("makeKeyedDrainableWorker", () => {
  it.live("keeps each key in order without one key holding up another", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const processed: string[] = [];
        const releaseSlow = yield* Deferred.make<void>();
        const fastDone = yield* Deferred.make<void>();
        const worker = yield* makeKeyedDrainableWorker(
          (item: string) => item[0]!,
          (item: string) =>
            Effect.gen(function* () {
              if (item === "a1") yield* Deferred.await(releaseSlow);
              processed.push(item);
              if (item === "b2") yield* Deferred.succeed(fastDone, undefined);
            }),
        );

        for (const item of ["a1", "a2", "b1", "b2"]) yield* worker.enqueue(item);
        yield* Deferred.await(fastDone);
        expect(processed).toEqual(["b1", "b2"]);

        yield* Deferred.succeed(releaseSlow, undefined);
        yield* worker.drain;
        expect(processed).toEqual(["b1", "b2", "a1", "a2"]);
      }),
    ),
  );

  it.live("carries on with a key after one of its items fails", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const processed: string[] = [];
        const worker = yield* makeKeyedDrainableWorker(
          () => "same",
          (item: string) =>
            item === "bad" ? Effect.die("broken") : Effect.sync(() => void processed.push(item)),
        );
        yield* worker.enqueue("bad");
        yield* worker.enqueue("good");
        yield* worker.drain;
        yield* worker.enqueue("later");
        yield* worker.drain;
        expect(processed).toEqual(["good", "later"]);
      }),
    ),
  );
});
