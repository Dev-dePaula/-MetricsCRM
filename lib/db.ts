import { createClient, type Client } from "@libsql/client";

let client: Client | null = null;
let schemaReady: Promise<void> | null = null;

/** Cliente libSQL (Turso em producao, arquivo local em desenvolvimento). */
export function db(): Client {
  if (!client) {
    client = createClient({
      url: process.env.TURSO_DATABASE_URL || "file:local.db",
      authToken: process.env.TURSO_AUTH_TOKEN || undefined,
    });
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin','viewer')),
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL,
     ip TEXT NOT NULL,
     at TEXT NOT NULL DEFAULT (datetime('now'))
   )`,
  `CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts (email, ip, at)`,
  `CREATE TABLE IF NOT EXISTS ads (
     ad_id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     status TEXT,
     platform_status TEXT,
     review_status TEXT,
     headline TEXT,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS ad_daily (
     date TEXT NOT NULL,
     ad_id TEXT NOT NULL,
     ad_name TEXT NOT NULL,
     spend REAL NOT NULL DEFAULT 0,
     impressions INTEGER NOT NULL DEFAULT 0,
     reach INTEGER NOT NULL DEFAULT 0,
     clicks INTEGER NOT NULL DEFAULT 0,
     link_clicks INTEGER NOT NULL DEFAULT 0,
     lpv INTEGER NOT NULL DEFAULT 0,
     synced_at TEXT NOT NULL,
     PRIMARY KEY (date, ad_id)
   )`,
  `CREATE TABLE IF NOT EXISTS platform_daily (
     date TEXT NOT NULL,
     platform TEXT NOT NULL,
     spend REAL NOT NULL DEFAULT 0,
     impressions INTEGER NOT NULL DEFAULT 0,
     clicks INTEGER NOT NULL DEFAULT 0,
     link_clicks INTEGER NOT NULL DEFAULT 0,
     synced_at TEXT NOT NULL,
     PRIMARY KEY (date, platform)
   )`,
  `CREATE TABLE IF NOT EXISTS alerts_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     kind TEXT NOT NULL,
     dedupe_key TEXT NOT NULL UNIQUE,
     message TEXT NOT NULL,
     emailed INTEGER NOT NULL DEFAULT 0,
     at TEXT NOT NULL DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sync_runs (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     at TEXT NOT NULL DEFAULT (datetime('now')),
     ok INTEGER NOT NULL,
     detail TEXT NOT NULL
   )`,
];

/** Cria as tabelas se ainda nao existirem (idempotente, roda uma vez por processo). */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = db()
      .batch(SCHEMA, "write")
      .then(async () => {
        // Migracao leve: coluna de conversas (ignora o erro se ja existir).
        try {
          await db().execute("ALTER TABLE ad_daily ADD COLUMN convs INTEGER NOT NULL DEFAULT 0");
        } catch {
          /* coluna ja existe */
        }
      })
      .catch((e) => {
        schemaReady = null;
        throw e;
      });
  }
  return schemaReady;
}

export type Row = Record<string, string | number | null>;

/** Executa uma consulta e devolve linhas como objetos simples. */
export async function query(sql: string, args: (string | number | null)[] = []): Promise<Row[]> {
  await ensureSchema();
  const res = await db().execute({ sql, args });
  return res.rows.map((r) => {
    const o: Row = {};
    res.columns.forEach((c, i) => {
      o[c] = r[i] as string | number | null;
    });
    return o;
  });
}

export async function run(sql: string, args: (string | number | null)[] = []): Promise<void> {
  await ensureSchema();
  await db().execute({ sql, args });
}
