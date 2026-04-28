import { db, ensureSchema, extractOtp, type MessageRow } from "./db";

export type InsertMessageInput = {
  phone: string;
  text: string;
  sim?: string | null;
  device?: string | null;
  extra1?: string | null;
  extra2?: string | null;
  receivedAt?: number;
};

export async function insertMessage(
  input: InsertMessageInput,
): Promise<MessageRow> {
  await ensureSchema();
  const receivedAt = input.receivedAt ?? Date.now();
  const otp = extractOtp(input.text);

  const result = await db.execute({
    sql: `INSERT INTO messages
          (phone, text, sim, device, extra1, extra2, otp, received_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          RETURNING *`,
    args: [
      input.phone,
      input.text,
      input.sim ?? null,
      input.device ?? null,
      input.extra1 ?? null,
      input.extra2 ?? null,
      otp,
      receivedAt,
    ],
  });

  return rowToMessage(result.rows[0]);
}

export type ListMessagesQuery = {
  q?: string;
  phone?: string;
  device?: string;
  sim?: string;
  from?: number;
  to?: number;
  hasOtp?: boolean;
  limit?: number;
  offset?: number;
};

export type ListMessagesResult = {
  items: MessageRow[];
  total: number;
  limit: number;
  offset: number;
};

export async function listMessages(
  query: ListMessagesQuery = {},
): Promise<ListMessagesResult> {
  await ensureSchema();

  const where: string[] = [];
  const args: (string | number)[] = [];

  if (query.q && query.q.trim()) {
    where.push("(text LIKE ? OR phone LIKE ?)");
    const like = `%${query.q.trim()}%`;
    args.push(like, like);
  }
  if (query.phone) {
    where.push("phone = ?");
    args.push(query.phone);
  }
  if (query.device) {
    where.push("device = ?");
    args.push(query.device);
  }
  if (query.sim) {
    where.push("sim = ?");
    args.push(query.sim);
  }
  if (typeof query.from === "number" && Number.isFinite(query.from)) {
    where.push("received_at >= ?");
    args.push(query.from);
  }
  if (typeof query.to === "number" && Number.isFinite(query.to)) {
    where.push("received_at <= ?");
    args.push(query.to);
  }
  if (query.hasOtp) {
    where.push("otp IS NOT NULL");
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const limit = clamp(query.limit ?? 50, 1, 500);
  const offset = Math.max(0, query.offset ?? 0);

  const [rowsRes, countRes] = await Promise.all([
    db.execute({
      sql: `SELECT * FROM messages ${whereSql}
            ORDER BY received_at DESC, id DESC
            LIMIT ? OFFSET ?`,
      args: [...args, limit, offset],
    }),
    db.execute({
      sql: `SELECT COUNT(*) AS c FROM messages ${whereSql}`,
      args,
    }),
  ]);

  return {
    items: rowsRes.rows.map(rowToMessage),
    total: Number(countRes.rows[0]?.c ?? 0),
    limit,
    offset,
  };
}

export async function deleteMessage(id: number): Promise<boolean> {
  await ensureSchema();
  const res = await db.execute({
    sql: "DELETE FROM messages WHERE id = ?",
    args: [id],
  });
  return res.rowsAffected > 0;
}

export async function clearMessages(): Promise<number> {
  await ensureSchema();
  const res = await db.execute("DELETE FROM messages");
  return res.rowsAffected;
}

export async function pruneOldMessages(retentionDays: number): Promise<number> {
  if (!retentionDays || retentionDays <= 0) return 0;
  await ensureSchema();
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const res = await db.execute({
    sql: "DELETE FROM messages WHERE received_at < ?",
    args: [cutoff],
  });
  return res.rowsAffected;
}

function rowToMessage(row: Record<string, unknown>): MessageRow {
  return {
    id: Number(row.id),
    phone: String(row.phone ?? ""),
    text: String(row.text ?? ""),
    sim: row.sim == null ? null : String(row.sim),
    device: row.device == null ? null : String(row.device),
    extra1: row.extra1 == null ? null : String(row.extra1),
    extra2: row.extra2 == null ? null : String(row.extra2),
    otp: row.otp == null ? null : String(row.otp),
    received_at: Number(row.received_at),
    created_at: Number(row.created_at),
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
