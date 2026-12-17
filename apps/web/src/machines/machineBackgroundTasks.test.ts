import { describe, expect, it } from "vitest";

import { startMachineTask } from "./machineBackgroundTasks";

describe("startMachineTask", () => {
  it("refuses a second start while the first runs, then allows one after it ends", async () => {
    let finish!: (value: string) => void;
    const first = startMachineTask(
      "desktop-setup:a",
      () => new Promise<string>((resolve) => (finish = resolve)),
    );
    expect(first).not.toBeNull();
    expect(startMachineTask("desktop-setup:a", async () => "again")).toBeNull();
    // Other keys are independent.
    await expect(startMachineTask("desktop-setup:b", async () => "b")).resolves.toBe("b");

    finish("done");
    await expect(first).resolves.toBe("done");
    await expect(startMachineTask("desktop-setup:a", async () => "next")).resolves.toBe("next");
  });

  it("frees the key when the task fails", async () => {
    await expect(
      startMachineTask("ssh-install:s", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    await expect(startMachineTask("ssh-install:s", async () => 1)).resolves.toBe(1);
  });
});
