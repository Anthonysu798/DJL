import * as FS from "node:fs";
import * as OS from "node:os";
import * as Path from "node:path";

import { encodeMachineAccessLink, type DesktopMachinesState } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LocalBackendRpc } from "./localBackendRpc";
import {
  createMachineController,
  linkMachineWsUrl,
  MachineAccessRevokedError,
  remotePathError,
  tunnelWsUrl,
  type MachineControllerDeps,
} from "./machineController";
import { createMachineStore, type MachineStore, type TokenCipher } from "./machineStore";

const LOCAL_WS = "ws://127.0.0.1:4000/?token=local-owner";
const LOCAL_HTTP = "http://127.0.0.1:4000";

function cipher(available = true): TokenCipher {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (text) => Buffer.from(Buffer.from(text).map((b) => b ^ 0x33)),
    decryptString: (data) => Buffer.from(data.map((b) => b ^ 0x33)).toString(),
  };
}

function fakeRpc(overrides: Partial<LocalBackendRpc> = {}): LocalBackendRpc {
  return {
    listServers: vi.fn(async () => [
      { id: "srv1", name: "Hetzner", host: "h.example", username: "root" },
    ]),
    sshInspect: vi.fn(async () => ({
      os: "Linux",
      arch: "x86_64",
      supported: true,
      installedVersion: null,
      running: false,
      bundledVersion: "0.8.0",
      message: null,
    })),
    sshInstall: vi.fn(async () => ({ version: "0.8.0", remotePort: 41000 })),
    sshConnect: vi.fn(async () => ({ localPort: 52000, token: "remote-owner", version: "0.8.0" })),
    sshDisconnect: vi.fn(async () => undefined),
    sshStop: vi.fn(async () => undefined),
    sshLogs: vi.fn(async () => "log text"),
    waitUntilReady: vi.fn(async () => undefined),
    ...overrides,
  };
}

let dir: string;
let store: MachineStore;
let states: DesktopMachinesState[];
let reloads: number;

beforeEach(() => {
  dir = FS.mkdtempSync(Path.join(OS.tmpdir(), "djl-machine-ctl-"));
  store = createMachineStore({ dir, cipher: cipher() });
  states = [];
  reloads = 0;
});
afterEach(() => {
  FS.rmSync(dir, { recursive: true, force: true });
});

function controller(overrides: Partial<MachineControllerDeps> = {}) {
  return createMachineController({
    store,
    rpc: fakeRpc(),
    localWsUrl: () => LOCAL_WS,
    localHttpUrl: () => LOCAL_HTTP,
    localName: () => "My Mac",
    hostname: () => "my-mac",
    fetch: vi.fn() as unknown as typeof fetch,
    probe: vi.fn(async () => undefined),
    emit: (state) => states.push(state),
    reloadWindows: () => {
      reloads += 1;
    },
    setInterval: () => ({ unref: () => undefined }),
    clearInterval: () => undefined,
    ...overrides,
  });
}

function claimFetch(response: { status: number; body: unknown }) {
  return vi.fn(
    async () =>
      new Response(JSON.stringify(response.body), {
        status: response.status,
        headers: { "content-type": "application/json" },
      }),
  );
}

const link = encodeMachineAccessLink({
  endpoint: "http://100.64.1.2:3773",
  code: "one-time",
  name: "box",
});

describe("machine URLs", () => {
  it("builds link and tunnel WebSocket URLs", () => {
    expect(linkMachineWsUrl("http://100.64.1.2:3773", "t/k")).toBe(
      "ws://100.64.1.2:3773/?token=t%2Fk",
    );
    expect(linkMachineWsUrl("https://box.example", "abc")).toBe("wss://box.example/?token=abc");
    expect(tunnelWsUrl(52000, "abc")).toBe("ws://127.0.0.1:52000/?token=abc");
  });
});

describe("machine controller", () => {
  it("shows this computer by default", () => {
    const ctl = controller();
    expect(ctl.activeWsUrl()).toBe(LOCAL_WS);
    expect(ctl.activeHttpOrigin()).toBe(LOCAL_HTTP);
    expect(ctl.activeRemoteName()).toBeNull();
    expect(ctl.getState()).toMatchObject({
      activeId: "local",
      machines: [{ id: "local", kind: "local", status: "connected" }],
    });
  });

  it("claims an access link, keeps the token encrypted and uses it for the URL", async () => {
    const fetch = claimFetch({
      status: 200,
      body: { deviceId: "d1", token: "device-token", machineName: "Studio box", version: "0.8.0" },
    });
    const ctl = controller({ fetch: fetch as unknown as typeof globalThis.fetch });
    const state = await ctl.addLink({ link });
    expect(fetch).toHaveBeenCalledWith(
      "http://100.64.1.2:3773/api/machine/claim",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ code: "one-time", label: "my-mac (DJL desktop)" }),
      }),
    );
    const machine = state.machines.find((m) => m.kind === "link")!;
    expect(machine).toMatchObject({
      name: "Studio box",
      endpoint: "http://100.64.1.2:3773",
      status: "connected",
      version: "0.8.0",
    });
    expect(FS.readFileSync(Path.join(dir, "machines.json"), "utf8")).not.toContain("device-token");
    expect(store.token(machine.id)).toBe("device-token");

    await ctl.switchTo(machine.id);
    expect(ctl.activeWsUrl()).toBe("ws://100.64.1.2:3773/?token=device-token");
    expect(ctl.activeHttpOrigin()).toBe("http://100.64.1.2:3773");
    expect(ctl.activeRemoteName()).toBe("Studio box");
    expect(reloads).toBe(1);
  });

  it("rejects a bad link and a used code", async () => {
    const ctl = controller({
      fetch: claimFetch({ status: 401, body: {} }) as unknown as typeof fetch,
    });
    await expect(ctl.addLink({ link: "https://nope" })).rejects.toThrow(/not a DJL access link/);
    await expect(ctl.addLink({ link })).rejects.toThrow(/already used, expired, or revoked/);
    expect(ctl.getState().machines).toHaveLength(1);
  });

  it("does not spend the link's code when tokens can't be stored", async () => {
    store = createMachineStore({ dir, cipher: cipher(false) });
    const fetch = claimFetch({ status: 200, body: { token: "x", machineName: "a" } });
    const ctl = controller({ fetch: fetch as unknown as typeof globalThis.fetch });
    await expect(ctl.addLink({ link })).rejects.toThrow(/secure storage is unavailable/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("installs over SSH and switches through the tunnel", async () => {
    const rpc = fakeRpc();
    const ctl = controller({ rpc });
    const added = await ctl.addSsh({ serverId: "srv1" });
    const machine = added.machines.find((m) => m.kind === "ssh")!;
    expect(machine).toMatchObject({
      name: "Hetzner",
      serverId: "srv1",
      version: "0.8.0",
      status: "connected",
    });
    expect(states.some((s) => s.machines.some((m) => m.status === "installing"))).toBe(true);
    expect(added.activeId).toBe("local");

    await ctl.switchTo(machine.id);
    expect(ctl.activeWsUrl()).toBe("ws://127.0.0.1:52000/?token=remote-owner");
    expect(ctl.activeHttpOrigin()).toBe("http://127.0.0.1:52000");
    expect(store.activeId()).toBe(machine.id);
  });

  it("refuses an unsupported host before installing", async () => {
    const rpc = fakeRpc({
      sshInspect: vi.fn(async () => ({
        os: "Windows",
        arch: "x86_64",
        supported: false,
        installedVersion: null,
        running: false,
        bundledVersion: "0.8.0",
        message: "DJL needs Linux or macOS on the server.",
      })),
    });
    const ctl = controller({ rpc });
    await expect(ctl.addSsh({ serverId: "srv1" })).rejects.toThrow(
      "DJL needs Linux or macOS on the server.",
    );
    expect(rpc.sshInstall).not.toHaveBeenCalled();
    expect(ctl.getState().machines).toHaveLength(1);
  });

  it("forgets a failed install", async () => {
    const ctl = controller({
      rpc: fakeRpc({ sshInstall: vi.fn(async () => Promise.reject(new Error("tar failed"))) }),
    });
    await expect(ctl.addSsh({ serverId: "srv1" })).rejects.toThrow("tar failed");
    expect(ctl.getState().machines).toHaveLength(1);
    expect(store.machines()).toEqual([]);
  });

  it("keeps the current machine when switching fails", async () => {
    const probe = vi.fn(async () => undefined);
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ probe, fetch: fetch as unknown as typeof globalThis.fetch });
    const id = (await ctl.addLink({ link })).machines[1]!.id;
    probe.mockRejectedValueOnce(new Error("refused"));
    const state = await ctl.switchTo(id);
    expect(state.activeId).toBe("local");
    expect(state.machines[1]).toMatchObject({ status: "error", message: "Could not reach Box." });
    expect(ctl.activeWsUrl()).toBe(LOCAL_WS);
    expect(store.activeId()).toBe("local");
    expect(reloads).toBe(0);
  });

  it("goes connecting then connected, and offline when health checks fail", async () => {
    const probe = vi.fn(async () => undefined);
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ probe, fetch: fetch as unknown as typeof globalThis.fetch });
    const id = (await ctl.addLink({ link })).machines[1]!.id;
    states = [];
    await ctl.switchTo(id);
    expect(states.map((s) => s.machines[1]!.status)).toEqual([
      "connecting",
      "connected",
      "connected",
    ]);
    probe.mockRejectedValueOnce(new Error("down"));
    await ctl.checkActive();
    expect(ctl.getState().machines[1]).toMatchObject({
      status: "offline",
      message: "Box is not answering.",
    });
    await ctl.checkActive();
    expect(ctl.getState().machines[1]!.status).toBe("connected");
  });

  it("says when the machine revoked this desktop instead of calling it down", async () => {
    const probe = vi.fn(async () => undefined);
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ probe, fetch: fetch as unknown as typeof globalThis.fetch });
    const id = (await ctl.addLink({ link })).machines[1]!.id;
    await ctl.switchTo(id);
    probe.mockRejectedValueOnce(new MachineAccessRevokedError());
    await ctl.checkActive();
    expect(ctl.getState().machines[1]).toMatchObject({ status: "error" });
    expect(ctl.getState().machines[1]!.message).toMatch(/access was revoked/);

    probe.mockRejectedValueOnce(new MachineAccessRevokedError());
    const after = await ctl.connect(id);
    expect(after.machines[1]!.message).toMatch(/access was revoked/);
  });

  it("reopens a dropped SSH tunnel and reloads windows when its port moved", async () => {
    const rpc = fakeRpc();
    const probe = vi.fn(async () => undefined);
    const ctl = controller({ rpc, probe });
    const id = (await ctl.addSsh({ serverId: "srv1" })).machines[1]!.id;
    await ctl.switchTo(id);
    expect(reloads).toBe(1);
    probe.mockRejectedValueOnce(new Error("tunnel gone"));
    vi.mocked(rpc.sshConnect).mockResolvedValueOnce({
      localPort: 53000,
      token: "remote-owner",
      version: "0.8.0",
    });
    await ctl.checkActive();
    expect(ctl.activeWsUrl()).toBe("ws://127.0.0.1:53000/?token=remote-owner");
    expect(reloads).toBe(2);
  });

  it("falls back to this computer at startup when the saved machine does not answer", async () => {
    store.saveMachines([
      {
        id: "m_box",
        name: "Box",
        kind: "link",
        serverId: null,
        endpoint: "http://10.0.0.5:3773",
        version: null,
        createdAt: 1,
      },
    ]);
    store.setToken("m_box", "tok");
    store.saveActiveId("m_box");
    const ctl = controller({ probe: vi.fn(async () => Promise.reject(new Error("down"))) });
    // Windows opening during startup already go to the saved machine.
    expect(ctl.activeWsUrl()).toBe("ws://10.0.0.5:3773/?token=tok");
    await ctl.start();
    expect(ctl.getState().activeId).toBe("local");
    expect(ctl.getState().machines[1]!.status).toBe("offline");
    expect(ctl.activeWsUrl()).toBe(LOCAL_WS);
    expect(reloads).toBe(1);
    // The saved choice stays, so the next launch tries the machine again.
    expect(store.activeId()).toBe("m_box");
  });

  it("connects a saved SSH machine at startup once the local backend answers", async () => {
    store.saveMachines([
      {
        id: "m_ssh",
        name: "Hetzner",
        kind: "ssh",
        serverId: "srv1",
        endpoint: null,
        version: "0.8.0",
        createdAt: 1,
      },
    ]);
    store.saveActiveId("m_ssh");
    const rpc = fakeRpc();
    const ctl = controller({ rpc });
    expect(ctl.activeWsUrl()).toBe(LOCAL_WS);
    await ctl.start();
    expect(rpc.waitUntilReady).toHaveBeenCalled();
    expect(ctl.activeWsUrl()).toBe("ws://127.0.0.1:52000/?token=remote-owner");
    expect(reloads).toBe(1);
  });

  it("stop, restart, logs and update only work for SSH machines", async () => {
    const rpc = fakeRpc();
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ rpc, fetch: fetch as unknown as typeof globalThis.fetch });
    const linkId = (await ctl.addLink({ link })).machines[1]!.id;
    await expect(ctl.logs(linkId)).rejects.toThrow(/installed over SSH/);
    await expect(ctl.update(linkId)).rejects.toThrow(/installed over SSH/);

    const sshId = (await ctl.addSsh({ serverId: "srv1" })).machines[2]!.id;
    await ctl.switchTo(sshId);
    expect(await ctl.logs(sshId)).toBe("log text");
    await ctl.restart(sshId);
    expect(rpc.sshStop).toHaveBeenCalledWith("srv1");
    const stopped = await ctl.stop(sshId);
    expect(stopped.activeId).toBe("local");
    expect(stopped.machines[2]).toMatchObject({ status: "offline" });
  });

  it("forgets a link machine's token on remove and closes an SSH tunnel without uninstalling", async () => {
    const rpc = fakeRpc();
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ rpc, fetch: fetch as unknown as typeof globalThis.fetch });
    const linkId = (await ctl.addLink({ link })).machines[1]!.id;
    const sshId = (await ctl.addSsh({ serverId: "srv1" })).machines[2]!.id;
    await ctl.switchTo(linkId);
    const afterLink = await ctl.remove(linkId);
    expect(afterLink.activeId).toBe("local");
    expect(store.token(linkId)).toBeNull();
    await ctl.remove(sshId);
    expect(rpc.sshDisconnect).toHaveBeenCalledWith("srv1");
    expect(ctl.getState().machines).toHaveLength(1);
    expect(store.machines()).toEqual([]);
  });

  it("guards local file paths while a remote machine is on show", async () => {
    const fetch = claimFetch({ status: 200, body: { token: "t", machineName: "Box" } });
    const ctl = controller({ fetch: fetch as unknown as typeof globalThis.fetch });
    const id = (await ctl.addLink({ link })).machines[1]!.id;
    expect(ctl.activeRemoteName()).toBeNull();
    await ctl.switchTo(id);
    const name = ctl.activeRemoteName();
    expect(name).toBe("Box");
    expect(remotePathError(name!).message).toBe("This file is on Box, not on this computer.");
    await ctl.switchTo("local");
    expect(ctl.activeRemoteName()).toBeNull();
  });
});
