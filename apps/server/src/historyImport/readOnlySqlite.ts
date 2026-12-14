// FILE: readOnlySqlite.ts
// Purpose: Reads rows from another app's SQLite file (OpenCode's history, Cursor's editor chats)
//          without ever writing to it, under Bun or Node, whichever runs the server.
// Layer: Server history import

// Loaded dynamically so bundlers don't try to resolve the runtime-only "bun:sqlite" specifier.
const importRuntimeModule = (specifier: string): Promise<unknown> =>
  Function("specifier", "return import(specifier)")(specifier) as Promise<unknown>;

interface Statement {
  all: (...params: ReadonlyArray<unknown>) => unknown[];
}

interface Database {
  query?: (sql: string) => Statement;
  prepare?: (sql: string) => Statement;
  close: () => unknown;
}

async function open(dbPath: string): Promise<Database> {
  if (process.versions.bun !== undefined) {
    const { Database } = (await importRuntimeModule("bun:sqlite")) as {
      Database: new (path: string, options: { readonly: boolean }) => Database;
    };
    return new Database(dbPath, { readonly: true });
  }
  const { DatabaseSync } = await import("node:sqlite");
  return new DatabaseSync(dbPath, { readOnly: true }) as unknown as Database;
}

/** Runs one query per `queries` entry in a single open; an unreadable file gives empty results. */
export async function readSqliteRows<T extends Record<string, unknown>>(
  dbPath: string,
  sql: string,
  params: ReadonlyArray<unknown> = [],
): Promise<T[]> {
  let database: Database | null = null;
  try {
    database = await open(dbPath);
    const statement = database.query?.(sql) ?? database.prepare?.(sql);
    return statement ? (statement.all(...params) as T[]) : [];
  } catch {
    return [];
  } finally {
    try {
      database?.close();
    } catch {
      // Already closed.
    }
  }
}

/** A cell that may come back as text or as bytes. */
export function cellText(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value instanceof Uint8Array) return Buffer.from(value).toString("utf8");
  return null;
}
