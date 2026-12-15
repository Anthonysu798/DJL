import * as FS from "node:fs";
import * as OS from "node:os";
import * as Path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  createMachineStore,
  LOCAL_MACHINE_ID,
  MACHINE_TOKENS_FILE,
  MACHINES_FILE,
  type SavedMachine,
  type TokenCipher,
} from "./machineStore";

function fakeCipher(available = true): TokenCipher & { available: boolean } {
  const cipher = {
    available,
    isEncryptionAvailable: () => cipher.available,
    encryptString: (text: string) =>
      Buffer.from(Buffer.from(text, "utf8").map((byte) => byte ^ 0x5a)),
    decryptString: (data: Buffer) => Buffer.from(data.map((byte) => byte ^ 0x5a)).toString("utf8"),
  };
  return cipher;
}

const linkMachine: SavedMachine = {
  id: "m_link",
  name: "VPS",
  kind: "link",
  serverId: null,
  endpoint: "http://100.64.1.2:3773",
  version: "0.8.0",
  createdAt: 1,
};

let dir: string;
beforeEach(() => {
  dir = FS.mkdtempSync(Path.join(OS.tmpdir(), "djl-machines-"));
});
afterEach(() => {
  FS.rmSync(dir, { recursive: true, force: true });
});

describe("machine store", () => {
  it("starts empty with this computer active", () => {
    const store = createMachineStore({ dir, cipher: fakeCipher() });
    expect(store.machines()).toEqual([]);
    expect(store.activeId()).toBe(LOCAL_MACHINE_ID);
  });

  it("round-trips machines and the active machine", () => {
    const store = createMachineStore({ dir, cipher: fakeCipher() });
    store.saveMachines([linkMachine]);
    store.saveActiveId("m_link");
    const reopened = createMachineStore({ dir, cipher: fakeCipher() });
    expect(reopened.machines()).toEqual([linkMachine]);
    expect(reopened.activeId()).toBe("m_link");
    expect(FS.statSync(Path.join(dir, MACHINES_FILE)).mode & 0o777).toBe(0o600);
  });

  it("falls back to this computer when the active machine is gone", () => {
    const store = createMachineStore({ dir, cipher: fakeCipher() });
    store.saveMachines([linkMachine]);
    store.saveActiveId("m_link");
    store.saveMachines([]);
    expect(createMachineStore({ dir, cipher: fakeCipher() }).activeId()).toBe(LOCAL_MACHINE_ID);
  });

  it("treats a corrupt file as no machines", () => {
    FS.writeFileSync(Path.join(dir, MACHINES_FILE), "{not json");
    const store = createMachineStore({ dir, cipher: fakeCipher() });
    expect(store.machines()).toEqual([]);
    expect(store.activeId()).toBe(LOCAL_MACHINE_ID);
  });

  it("drops malformed entries and never accepts the local id", () => {
    FS.writeFileSync(
      Path.join(dir, MACHINES_FILE),
      JSON.stringify({
        activeId: "local",
        machines: [
          linkMachine,
          { id: "local", name: "x", kind: "link", endpoint: "http://a" },
          { id: "m_ssh", name: "No server", kind: "ssh" },
          7,
        ],
      }),
    );
    expect(createMachineStore({ dir, cipher: fakeCipher() }).machines()).toEqual([linkMachine]);
  });

  it("keeps tokens encrypted, never as plain text", () => {
    const store = createMachineStore({ dir, cipher: fakeCipher() });
    store.setToken("m_link", "device-secret-token");
    const raw = FS.readFileSync(Path.join(dir, MACHINE_TOKENS_FILE));
    expect(raw.toString("utf8")).not.toContain("device-secret-token");
    expect(createMachineStore({ dir, cipher: fakeCipher() }).token("m_link")).toBe(
      "device-secret-token",
    );
    store.deleteToken("m_link");
    expect(store.token("m_link")).toBeNull();
  });

  it("refuses to store a token when secure storage is unavailable", () => {
    const store = createMachineStore({ dir, cipher: fakeCipher(false) });
    expect(() => store.assertTokenStorage()).toThrow(/secure storage is unavailable/);
    expect(() => store.setToken("m_link", "secret")).toThrow(/secure storage is unavailable/);
    expect(FS.existsSync(Path.join(dir, MACHINE_TOKENS_FILE))).toBe(false);
  });

  it("reads no token from a corrupt token file", () => {
    FS.writeFileSync(Path.join(dir, MACHINE_TOKENS_FILE), Buffer.from([1, 2, 3]));
    expect(createMachineStore({ dir, cipher: fakeCipher() }).token("m_link")).toBeNull();
  });
});
