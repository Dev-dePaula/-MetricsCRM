// Uso: npm run create-user -- email@dominio.com "senha-forte-12+" admin|viewer
import { createClient } from "@libsql/client";
import { randomBytes, scryptSync } from "node:crypto";

const [email, password, role = "viewer"] = process.argv.slice(2);
if (!email || !password || !["admin", "viewer"].includes(role)) {
  console.error('Uso: npm run create-user -- email senha [admin|viewer]');
  process.exit(1);
}
if (password.length < 12) {
  console.error("Use uma senha com 12+ caracteres.");
  process.exit(1);
}

const db = createClient({ url: process.env.TURSO_DATABASE_URL || "file:local.db", authToken: process.env.TURSO_AUTH_TOKEN || undefined });
await db.execute(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin','viewer')), created_at TEXT NOT NULL DEFAULT (datetime('now')))`);

const salt = randomBytes(16);
const hash = `scrypt$${salt.toString("hex")}$${scryptSync(password, salt, 64).toString("hex")}`;
await db.execute({
  sql: `INSERT INTO users (email, password_hash, role) VALUES (?,?,?)
        ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role`,
  args: [email.trim().toLowerCase(), hash, role],
});
console.log(`Usuario ${email} (${role}) salvo.`);
