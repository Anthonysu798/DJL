import * as childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import { guardAgainstOrphan } from "../orphanGuard";
import {
  assertOpenCodeServerCompatibility,
  inspectInstalledOpenCodeProtocol,
  OpenCodeProtocolError,
  validateOpenCodeProtocol,
} from "./openCodeInstalledProtocol";

vi.mock("node:child_process", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:child_process")>();
  return { ...original, spawn: vi.fn(original.spawn) };
});
// The fixture's pid is made up: a real guard must never be pointed at it.
vi.mock("../orphanGuard", () => ({ guardAgainstOrphan: vi.fn() }));

function document() {
  return {
    openapi: "3.1.0",
    paths: Object.fromEntries(
      [
        ["/session", ["permission"]],
        ["/session/{sessionID}/message", ["parts", "model"]],
        ["/session/{sessionID}/prompt_async", ["parts", "model"]],
        ["/permission/{requestID}/reply", ["reply"]],
      ].map(([path, fields]) => [
        path,
        {
          post: {
            requestBody: {
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: Object.fromEntries(
                      (fields as string[]).map((name) => [
                        name,
                        {
                          type: name === "model" ? "object" : name === "reply" ? "string" : "array",
                        },
                      ]),
                    ),
                  },
                },
              },
            },
            responses: { "200": {} },
          },
        },
      ]),
    ),
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
describe("installed OpenCode protocol", () => {
  it.skipIf(process.platform === "win32")(
    "times out an unresponsive CLI and terminates its process",
    async () => {
      vi.useFakeTimers();
      const child = Object.assign(new EventEmitter(), {
        stdout: new EventEmitter(),
        stderr: new EventEmitter(),
        pid: 123,
        exitCode: null,
        kill: vi.fn(() => {
          queueMicrotask(() => child.emit("exit", 0));
          return true;
        }),
      });
      const spawn = vi
        .mocked(childProcess.spawn)
        .mockReturnValue(child as unknown as childProcess.ChildProcessWithoutNullStreams);
      const disarmOrphanGuard = vi.fn();
      vi.mocked(guardAgainstOrphan).mockReturnValue(disarmOrphanGuard);
      const result = inspectInstalledOpenCodeProtocol(process.execPath, "1.18.29-timeout-fixture");
      await vi.waitFor(() => expect(spawn).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(15_001);
      await expect(result).resolves.toMatchObject({
        compatible: false,
        compatibilityMessage: expect.stringContaining("timed out"),
      });
      expect(child.kill).toHaveBeenCalledWith("SIGTERM");
      expect(guardAgainstOrphan).toHaveBeenCalledWith(123);
      expect(disarmOrphanGuard).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["1.17.18", "1.18.29"])("accepts supported CLI %s and endpoint schemas", (version) => {
    expect(() => validateOpenCodeProtocol(document(), version)).not.toThrow();
  });
  it.each(["2.0.0", "unknown", undefined])("rejects unsupported version %s", (version) => {
    expect(() => validateOpenCodeProtocol(document(), version)).toThrow(OpenCodeProtocolError);
  });
  it("rejects missing endpoints and malformed request schemas", () => {
    const doc = document();
    delete doc.paths["/permission/{requestID}/reply"];
    expect(() => validateOpenCodeProtocol(doc, "1.18.29")).toThrow("incompatible");
    expect(() => validateOpenCodeProtocol({ openapi: "3.1.0", paths: {} }, "1.18.29")).toThrow(
      "incompatible",
    );
  });
  it("validates server health and doc without sending a model prompt", async () => {
    const fetch = vi.fn(async (url: URL) =>
      Response.json(url.pathname === "/doc" ? document() : { version: "1.18.29" }),
    );
    vi.stubGlobal("fetch", fetch);
    await assertOpenCodeServerCompatibility("http://127.0.0.1:5000", "secret-fixture");
    expect(fetch.mock.calls.map(([url]) => url.pathname).toSorted()).toEqual([
      "/doc",
      "/global/health",
    ]);
  });
  it.each([
    ["accepts a slow valid server", 6_000, true],
    ["still rejects an unresponsive server", 20_000, false],
  ] as const)("%s during HTTP protocol validation", async (_name, delay, compatible) => {
    vi.useFakeTimers();
    vi.spyOn(AbortSignal, "timeout").mockImplementation((milliseconds) => {
      const controller = new AbortController();
      setTimeout(
        () => controller.abort(new DOMException("Timed out", "TimeoutError")),
        milliseconds,
      );
      return controller.signal;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (url: URL, init?: RequestInit) =>
          new Promise<Response>((resolve, reject) => {
            const timer = setTimeout(
              () =>
                resolve(
                  Response.json(url.pathname === "/doc" ? document() : { version: "1.18.29" }),
                ),
              delay,
            );
            init?.signal?.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(init?.signal?.reason);
              },
              { once: true },
            );
          }),
      ),
    );
    const result = assertOpenCodeServerCompatibility("http://127.0.0.1:5000").then(
      () => ({ compatible: true }),
      (error: OpenCodeProtocolError) => ({ compatible: false, code: error.code }),
    );
    await vi.advanceTimersByTimeAsync(15_001);
    expect(await result).toMatchObject(
      compatible ? { compatible: true } : { compatible: false, code: "timeout" },
    );
  });
  it("reports timeouts without leaking response or credential details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("secret credential", "TimeoutError")),
    );
    await expect(
      assertOpenCodeServerCompatibility("http://127.0.0.1:5000", "secret"),
    ).rejects.toMatchObject({ code: "timeout" });
  });
  it("sanitizes malformed server JSON errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("secret credential")),
    );
    await expect(assertOpenCodeServerCompatibility("http://127.0.0.1:5000")).rejects.toMatchObject({
      code: "incompatible",
    });
  });
});
