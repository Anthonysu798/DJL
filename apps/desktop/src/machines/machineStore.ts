// FILE: machineStore.ts
// Purpose: The saved remote DJL machines and which one the windows show, kept in Electron's
//          userData. Device tokens of link machines live in a separate file encrypted with
//          Electron safeStorage; they are never written as plain JSON.
// Layer: Desktop main process

import * as Crypto from "node:crypto";
import * as FS from "node:fs";
import * as Path from "node:path";

export const LOCAL_MACHINE_ID = "local";

export interface SavedMachine {
  readonly id: string;
  readonly name: string;
  readonly kind: "ssh" | "link";
  readonly serverId: string | null;
  readonly endpoint: string | null;
  readonly version: string | null;
  readonly createdAt: number;
}

/** Electron's safeStorage, or a stand-in in tests. */
export interface TokenCipher {
  isEncryptionAvailable(): boolean;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export interface MachineStore {
  machines(): ReadonlyArray<SavedMachine>;
  saveMachines(machines: ReadonlyArray<SavedMachine>): void;
  /** The machine the windows should show at the next launch. */
  activeId(): string;
  saveActiveId(id: string): void;
  /** Throws when tokens could not be stored encrypted. */
  assertTokenStorage(): void;
  setToken(id: string, token: string): void;
  token(id: string): string | null;
  deleteToken(id: string): void;
}

export const MACHINES_FILE = "machines.json";
export const MACHINE_TOKENS_FILE = "machine-tokens.bin";

const TOKEN_STORAGE_UNAVAILABLE =
  "This computer's secure storage is unavailable, so DJL can't keep the machine's access token safe.";

export function newMachineId(): string {
  return `m_${Crypto.randomBytes(9).toString("hex")}`;
}

function writePrivateFile(path: string, data: string | Buffer): void {
  FS.mkdirSync(Path.dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  FS.writeFileSync(temp, data, { mode: 0o600 });
  FS.renameSync(temp, path);
}

function parseMachine(value: unknown): SavedMachine | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : null);
  const id = text("id");
  const name = text("name");
  const kind = raw.kind === "ssh" || raw.kind === "link" ? raw.kind : null;
  if (!id || id === LOCAL_MACHINE_ID || !name || !kind) return null;
  const serverId = text("serverId");
  const endpoint = text("endpoint");
  if (kind === "ssh" && !serverId) return null;
  if (kind === "link" && !endpoint) return null;
  return {
    id,
    name,
    kind,
    serverId,
    endpoint,
    version: text("version"),
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : 0,
  };
}

export function createMachineStore(options: {
  readonly dir: string;
  readonly cipher: TokenCipher;
}): MachineStore {
  const listPath = Path.join(options.dir, MACHINES_FILE);
  const tokensPath = Path.join(options.dir, MACHINE_TOKENS_FILE);

  let machines: SavedMachine[] = [];
  let activeId = LOCAL_MACHINE_ID;
  try {
    const parsed = JSON.parse(FS.readFileSync(listPath, "utf8")) as Record<string, unknown>;
    if (Array.isArray(parsed.machines)) {
      machines = parsed.machines.flatMap((entry) => {
        const machine = parseMachine(entry);
        return machine ? [machine] : [];
      });
    }
    if (typeof parsed.activeId === "string" && machines.some((m) => m.id === parsed.activeId)) {
      activeId = parsed.activeId;
    }
  } catch {
    // Missing or unreadable: start with no saved machines and this computer active.
  }

  const writeList = () =>
    writePrivateFile(listPath, `${JSON.stringify({ version: 1, activeId, machines }, null, 2)}\n`);

  const readTokens = (): Record<string, string> => {
    let encrypted: Buffer;
    try {
      encrypted = FS.readFileSync(tokensPath);
    } catch {
      return {};
    }
    try {
      if (!options.cipher.isEncryptionAvailable()) return {};
      const parsed = JSON.parse(options.cipher.decryptString(encrypted)) as unknown;
      if (typeof parsed !== "object" || parsed === null) return {};
      return Object.fromEntries(
        Object.entries(parsed).filter((entry): entry is [string, string] => {
          return typeof entry[1] === "string";
        }),
      );
    } catch {
      return {};
    }
  };

  const writeTokens = (tokens: Record<string, string>) => {
    if (!options.cipher.isEncryptionAvailable()) throw new Error(TOKEN_STORAGE_UNAVAILABLE);
    writePrivateFile(tokensPath, options.cipher.encryptString(JSON.stringify(tokens)));
  };

  return {
    machines: () => machines,
    saveMachines: (next) => {
      machines = [...next];
      if (activeId !== LOCAL_MACHINE_ID && !machines.some((m) => m.id === activeId)) {
        activeId = LOCAL_MACHINE_ID;
      }
      writeList();
    },
    activeId: () => activeId,
    saveActiveId: (id) => {
      activeId =
        id === LOCAL_MACHINE_ID || machines.some((m) => m.id === id) ? id : LOCAL_MACHINE_ID;
      writeList();
    },
    assertTokenStorage: () => {
      if (!options.cipher.isEncryptionAvailable()) throw new Error(TOKEN_STORAGE_UNAVAILABLE);
    },
    setToken: (id, token) => {
      writeTokens({ ...readTokens(), [id]: token });
    },
    token: (id) => readTokens()[id] ?? null,
    deleteToken: (id) => {
      const tokens = readTokens();
      if (!(id in tokens)) return;
      delete tokens[id];
      writeTokens(tokens);
    },
  };
}
