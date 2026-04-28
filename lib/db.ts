import { createClient, type Client } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

/**
 * libSQL client.
 *
 * - Local dev / non-Vercel: uses a file-based SQLite via `file:./data/sms.db`
 *   (compatible with stock SQLite — same wire format).
 * - Vercel / production: set `TURSO_DATABASE_URL` (libsql://...) and
 *   `TURSO_AUTH_TOKEN` to point at a Turso (libSQL) database.
 *
 * Vercel's runtime filesystem is read-only, so a file: URL won't persist
 * across requests in production. We fall back to file: only in dev.
 */
function buildClient(): Client {
  const url = process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL;
  const authToken =
    process.env.TURSO_AUTH_TOKEN ?? process.env.DATABASE_AUTH_TOKEN;

  if (url && url.startsWith("libsql://")) {
    return createClient({ url, authToken });
  }

  // Local SQLite file (dev). On Vercel this won't persist — set TURSO_*.
  const fileUrl = url ?? "file:./data/sms.db";
  ensureFileDir(fileUrl);
  return createClient({ url: fileUrl });
}

function ensureFileDir(fileUrl: string): void {
  if (!fileUrl.startsWith("file:")) return;
  const path = fileUrl.slice("file:".length).replace(/^\/\//, "/");
  const absPath = resolve(path);
  try {
    mkdirSync(dirname(absPath), { recursive: true });
  } catch {
    // Best-effort. If we don't have permission (e.g. Vercel runtime),
    // libSQL will surface a clearer error when we try to connect.
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __libsql_client: Client | undefined;
  // eslint-disable-next-line no-var
  var __libsql_initialized: boolean | undefined;
}

export const db: Client = globalThis.__libsql_client ?? buildClient();
if (!globalThis.__libsql_client) {
  globalThis.__libsql_client = db;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    phone       TEXT    NOT NULL,
    text        TEXT    NOT NULL,
    sim         TEXT,
    device      TEXT,
    extra1      TEXT,
    extra2      TEXT,
    otp         TEXT,
    received_at INTEGER NOT NULL,
    created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_received_at ON messages(received_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_phone ON messages(phone)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_device ON messages(device)`,
  `CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
  )`,
];

export async function ensureSchema(): Promise<void> {
  if (globalThis.__libsql_initialized) return;
  for (const stmt of SCHEMA) {
    await db.execute(stmt);
  }
  globalThis.__libsql_initialized = true;
}

export type MessageRow = {
  id: number;
  phone: string;
  text: string;
  sim: string | null;
  device: string | null;
  extra1: string | null;
  extra2: string | null;
  otp: string | null;
  received_at: number;
  created_at: number;
};

/**
 * Best-effort OTP extractor. Looks for sequences of 4–8 digits that aren't
 * embedded inside a longer number (e.g. phone numbers).
 */
export function extractOtp(text: string): string | null {
  if (!text) return null;
  // Prefer "code: 123456" / "OTP 123456" / "รหัส 123456" style hits first.
  const labelled = text.match(
    /(?:otp|code|pin|password|รหัส|รหัสผ่าน|ยืนยัน)[^\d]{0,8}(\d{4,8})/i,
  );
  if (labelled) return labelled[1];
  // Otherwise pick the first standalone 4–8 digit token.
  const standalone = text.match(/(?<!\d)(\d{4,8})(?!\d)/);
  return standalone ? standalone[1] : null;
}
