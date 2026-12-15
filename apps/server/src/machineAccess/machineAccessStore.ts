// FILE: machineAccessStore.ts
// Purpose: Per-device access to this machine, Orca style: one-time access links (1 hour) that
//          another desktop trades for its own long-lived, revocable device token. Only hashes
//          are stored, in <baseDir>/serve/devices.json (0600). Works in desktop and serve mode.
// Layer: Server state (synchronous: the token check runs inside sync HTTP auth helpers)

import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import fs from "node:fs";

import { servePaths, writePrivateFileAtomically } from "../serve/serveFiles";

export const ACCESS_LINK_TTL_MS = 60 * 60 * 1000;
const LAST_SEEN_PERSIST_INTERVAL_MS = 60 * 1000;

interface StoredDevice {
  readonly id: string;
  readonly label: string;
  readonly tokenHash: string;
  readonly createdAt: number;
  lastSeenAt: number | null;
}

interface StoredLink {
  readonly id: string;
  readonly codeHash: string;
  readonly label: string | null;
  readonly createdAt: number;
  readonly expiresAt: number;
}

interface StoreFile {
  readonly version: 1;
  devices: StoredDevice[];
  links: StoredLink[];
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function hashesEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

function parseStoreFile(raw: string): StoreFile {
  const value = JSON.parse(raw) as Partial<StoreFile>;
  const devices = Array.isArray(value.devices)
    ? value.devices.filter(
        (device): device is StoredDevice =>
          typeof device?.id === "string" &&
          typeof device.tokenHash === "string" &&
          typeof device.createdAt === "number",
      )
    : [];
  const links = Array.isArray(value.links)
    ? value.links.filter(
        (link): link is StoredLink =>
          typeof link?.id === "string" &&
          typeof link.codeHash === "string" &&
          typeof link.expiresAt === "number",
      )
    : [];
  return {
    version: 1,
    devices: devices.map((device) => ({
      ...device,
      label: typeof device.label === "string" ? device.label : "Device",
      lastSeenAt: typeof device.lastSeenAt === "number" ? device.lastSeenAt : null,
    })),
    links: links.map((link) => ({ ...link, label: link.label ?? null })),
  };
}

export class MachineAccessStore {
  private data: StoreFile | null = null;
  private readonly tokenIndex = new Map<string, StoredDevice>();
  private readonly lastPersistedSeen = new Map<string, number>();
  private readonly revokeListeners = new Set<(deviceId: string) => void>();

  constructor(
    private readonly filePath: string,
    private readonly now: () => number = Date.now,
  ) {}

  private load(): StoreFile {
    if (this.data) return this.data;
    let data: StoreFile = { version: 1, devices: [], links: [] };
    try {
      data = parseStoreFile(fs.readFileSync(this.filePath, "utf8"));
    } catch {
      // Missing or unreadable: start empty. A corrupt file is replaced on the next write.
    }
    this.data = data;
    this.tokenIndex.clear();
    for (const device of data.devices) this.tokenIndex.set(device.tokenHash, device);
    return data;
  }

  private persist(): void {
    const data = this.load();
    writePrivateFileAtomically(this.filePath, `${JSON.stringify(data, null, 2)}\n`);
  }

  private pruneExpiredLinks(data: StoreFile): boolean {
    const now = this.now();
    const before = data.links.length;
    data.links = data.links.filter((link) => link.expiresAt > now);
    return data.links.length !== before;
  }

  /** A new one-time link code. The code itself is returned once and never stored. */
  createLink(label?: string): { id: string; code: string; expiresAt: number } {
    const data = this.load();
    this.pruneExpiredLinks(data);
    const createdAt = this.now();
    const code = randomBytes(24).toString("base64url");
    const link: StoredLink = {
      id: randomUUID(),
      codeHash: sha256Hex(code),
      label: label?.trim() || null,
      createdAt,
      expiresAt: createdAt + ACCESS_LINK_TTL_MS,
    };
    data.links.push(link);
    this.persist();
    return { id: link.id, code, expiresAt: link.expiresAt };
  }

  /** Consumes a link code for a new device token, or null when the code is unknown or expired. */
  claim(code: string, label: string): { deviceId: string; token: string } | null {
    const data = this.load();
    const pruned = this.pruneExpiredLinks(data);
    const codeHash = sha256Hex(code.trim());
    let match: StoredLink | undefined;
    for (const link of data.links) {
      // Compare every link so the time taken does not depend on which one matched.
      if (hashesEqual(link.codeHash, codeHash)) match = link;
    }
    if (!match) {
      if (pruned) this.persist();
      return null;
    }
    data.links = data.links.filter((link) => link.id !== match.id);
    const token = randomBytes(32).toString("hex");
    const device: StoredDevice = {
      id: randomUUID(),
      label: label.trim() || match.label || "Device",
      tokenHash: sha256Hex(token),
      createdAt: this.now(),
      lastSeenAt: null,
    };
    data.devices.push(device);
    this.tokenIndex.set(device.tokenHash, device);
    this.persist();
    return { deviceId: device.id, token };
  }

  list(): {
    links: Array<{ id: string; label: string | null; createdAt: number; expiresAt: number }>;
    devices: Array<{ id: string; label: string; createdAt: number; lastSeenAt: number | null }>;
  } {
    const data = this.load();
    if (this.pruneExpiredLinks(data)) this.persist();
    return {
      links: data.links.map(({ id, label, createdAt, expiresAt }) => ({
        id,
        label,
        createdAt,
        expiresAt,
      })),
      devices: data.devices.map(({ id, label, createdAt, lastSeenAt }) => ({
        id,
        label,
        createdAt,
        lastSeenAt,
      })),
    };
  }

  revokeLink(id: string): boolean {
    const data = this.load();
    const before = data.links.length;
    data.links = data.links.filter((link) => link.id !== id);
    if (data.links.length === before) return false;
    this.persist();
    return true;
  }

  revokeDevice(id: string): boolean {
    const data = this.load();
    const device = data.devices.find((entry) => entry.id === id);
    if (!device) return false;
    data.devices = data.devices.filter((entry) => entry.id !== id);
    this.tokenIndex.delete(device.tokenHash);
    this.lastPersistedSeen.delete(id);
    this.persist();
    for (const listener of this.revokeListeners) listener(id);
    return true;
  }

  /** The device a token belongs to, or null. Records when the device was last seen. */
  matchToken(token: string): string | null {
    if (!token) return null;
    this.load();
    const device = this.tokenIndex.get(sha256Hex(token));
    if (!device) return null;
    const now = this.now();
    device.lastSeenAt = now;
    const persistedAt = this.lastPersistedSeen.get(device.id) ?? 0;
    if (now - persistedAt >= LAST_SEEN_PERSIST_INTERVAL_MS) {
      this.lastPersistedSeen.set(device.id, now);
      try {
        this.persist();
      } catch {
        // Last-seen is best effort; a failed write must not fail the request.
      }
    }
    return device.id;
  }

  onDeviceRevoked(listener: (deviceId: string) => void): () => void {
    this.revokeListeners.add(listener);
    return () => this.revokeListeners.delete(listener);
  }
}

const stores = new Map<string, MachineAccessStore>();

/** The store for a DJL base directory, shared by every caller in this process. */
export function machineAccessStore(baseDir: string): MachineAccessStore {
  let store = stores.get(baseDir);
  if (!store) {
    store = new MachineAccessStore(servePaths(baseDir).devices);
    stores.set(baseDir, store);
  }
  return store;
}

export function resetMachineAccessStoresForTest(): void {
  stores.clear();
}
