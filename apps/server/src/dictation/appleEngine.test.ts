import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { DictationError } from "./audio";
import { appleStatusFromHelper, createAppleEngine } from "./appleEngine";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A fake helper: prints the JSON lines given for each command. */
function fakeHelper(byCommand: Record<string, unknown[]>): string {
  const dir = mkdtempSync(join(tmpdir(), "djl-apple-helper-"));
  dirs.push(dir);
  const path = join(dir, "djl-dictation-helper");
  writeFileSync(
    path,
    `#!${process.execPath}\nconst out = ${JSON.stringify(byCommand)}[process.argv[2]] ?? [{type:"error",code:"badInput",message:"unknown"}];\nfor (const line of out) console.log(JSON.stringify(line));\nprocess.exit(out.at(-1)?.type === "error" ? 1 : 0);\n`,
  );
  chmodSync(path, 0o755);
  return path;
}

const readyStatus = {
  type: "status",
  available: true,
  api: "speechTranscriber",
  locale: "en-US",
  localeSupported: true,
  assetsInstalled: true,
  authorization: "notRequired",
};

describe.skipIf(process.platform === "win32")("Apple dictation engine", () => {
  it("is unsupported off macOS or without a helper", async () => {
    expect(createAppleEngine({ helperPath: "/x", platform: "win32" }).supported).toBe(false);
    expect(
      await createAppleEngine({ helperPath: null, platform: "darwin" }).status("en-US"),
    ).toBeNull();
    expect(appleStatusFromHelper(null).state).toBe("unsupported");
  });

  it("maps helper status to the engine state", async () => {
    const engine = createAppleEngine({
      helperPath: fakeHelper({ status: [readyStatus] }),
      platform: "darwin",
    });
    const status = await engine.status("en-US");
    expect(appleStatusFromHelper(status)).toMatchObject({
      state: "ready",
      api: "speechTranscriber",
    });
    expect(appleStatusFromHelper({ ...readyStatus, assetsInstalled: false } as never).state).toBe(
      "needsAssets",
    );
    expect(appleStatusFromHelper({ ...readyStatus, localeSupported: false } as never).state).toBe(
      "localeUnsupported",
    );
    expect(
      appleStatusFromHelper({ ...readyStatus, api: "sfSpeech", authorization: "denied" } as never)
        .state,
    ).toBe("permissionNeeded");
  });

  it("reports progress while installing a language pack", async () => {
    const engine = createAppleEngine({
      helperPath: fakeHelper({
        "install-assets": [
          { type: "progress", fraction: 0.25 },
          { type: "progress", fraction: 1 },
          { type: "result" },
        ],
      }),
      platform: "darwin",
    });
    const seen: number[] = [];
    await engine.installAssets(
      "en-US",
      (fraction) => seen.push(fraction),
      new AbortController().signal,
    );
    expect(seen).toEqual([0.25, 1]);
  });

  it("returns the transcript or a typed error", async () => {
    const ok = createAppleEngine({
      helperPath: fakeHelper({
        transcribe: [{ type: "result", text: " hello world ", locale: "en-US" }],
      }),
      platform: "darwin",
    });
    expect(await ok.transcribe("/tmp/clip.wav", "en-US", new AbortController().signal)).toBe(
      "hello world",
    );

    const silent = createAppleEngine({
      helperPath: fakeHelper({
        transcribe: [{ type: "error", code: "noSpeech", message: "none" }],
      }),
      platform: "darwin",
    });
    await expect(
      silent.transcribe("/tmp/clip.wav", "en-US", new AbortController().signal),
    ).rejects.toMatchObject({
      code: "noSpeech",
    });

    const missing = createAppleEngine({
      helperPath: fakeHelper({
        transcribe: [
          { type: "error", code: "assetsMissing", message: "Download the language first." },
        ],
      }),
      platform: "darwin",
    });
    const error = await missing
      .transcribe("/tmp/clip.wav", "en-US", new AbortController().signal)
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(DictationError);
    expect((error as DictationError).code).toBe("engineUnavailable");
  });
});
