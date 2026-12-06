import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { LocalModelSnapshotCache, localModelsSnapshotFingerprint } from "./localModelSnapshotCache";

const temporaryDirectories: string[] = [];

async function makeStateDir(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "djl-local-model-snapshot-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

const snapshot = {
  totalMemoryBytes: 16 * 1024 ** 3,
  hardware: {
    totalMemoryBytes: 16 * 1024 ** 3,
    cpuModel: "Apple M2",
    cpuCores: 8,
    acceleration: "apple_unified",
    gpuName: "Apple M2",
    vramBytes: null,
    usableModelBytes: Math.floor(16 * 1024 ** 3 * 0.6 * 0.7),
  },
  freeDiskBytes: 64 * 1024 ** 3,
  recommendedModelId: "granite-4.1-3b",
  runtimes: [],
  recommendations: [],
  installedModels: [],
  installJobs: [],
  setupJobs: [],
} as const;

describe("LocalModelSnapshotCache", () => {
  it("restores the last local runtime snapshot", async () => {
    const stateDir = await makeStateDir();
    await new LocalModelSnapshotCache(stateDir).save(snapshot);

    await expect(new LocalModelSnapshotCache(stateDir).load()).resolves.toEqual(snapshot);
  });

  it("returns no snapshot for corrupt data", async () => {
    const stateDir = await makeStateDir();
    const path = join(stateDir, "local-models", "snapshot-v1.json");
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, "[]", "utf8");

    await expect(new LocalModelSnapshotCache(stateDir).load()).resolves.toBeNull();
  });
});

describe("localModelsSnapshotFingerprint", () => {
  const withHardware = {
    ...snapshot,
    hardwareProfile: {
      platform: "darwin",
      totalMemoryBytes: 16 * 1024 ** 3,
      availableMemoryBytes: 6 * 1024 ** 3,
      cpuLogicalCores: 8,
      cpuArchitecture: "arm64",
      gpus: [
        {
          id: "apple",
          name: "Apple M2",
          dedicatedMemoryBytes: null,
          availableMemoryBytes: 4 * 1024 ** 3,
          memoryType: "unified",
          computeCompatible: true,
          computeBackend: "metal",
        },
      ],
      freeDiskBytes: 64 * 1024 ** 3,
    },
  } as const;

  it("notices free disk moving by a gigabyte, so the Local models card stays current", () => {
    expect(
      localModelsSnapshotFingerprint({
        ...withHardware,
        freeDiskBytes: withHardware.freeDiskBytes - 2 * 1024 ** 3,
      }),
    ).not.toBe(localModelsSnapshotFingerprint(withHardware));
  });

  it("ignores free memory and small free-disk changes, which happen on every refresh", () => {
    const later = {
      ...withHardware,
      freeDiskBytes: withHardware.freeDiskBytes - 12_345,
      hardwareProfile: {
        ...withHardware.hardwareProfile,
        availableMemoryBytes: withHardware.hardwareProfile.availableMemoryBytes + 987_654,
        freeDiskBytes: withHardware.hardwareProfile.freeDiskBytes - 12_345,
        gpus: [{ ...withHardware.hardwareProfile.gpus[0], availableMemoryBytes: 1024 ** 3 }],
      },
    };

    expect(localModelsSnapshotFingerprint(later)).toBe(
      localModelsSnapshotFingerprint(withHardware),
    );
  });

  it("changes when something the app shows as state changes", () => {
    expect(
      localModelsSnapshotFingerprint({ ...withHardware, recommendedModelId: "gpt-oss-20b" }),
    ).not.toBe(localModelsSnapshotFingerprint(withHardware));
    expect(
      localModelsSnapshotFingerprint({
        ...withHardware,
        hardwareProfile: { ...withHardware.hardwareProfile, totalMemoryBytes: 32 * 1024 ** 3 },
      }),
    ).not.toBe(localModelsSnapshotFingerprint(withHardware));
  });
});
