import { db, ensureSchema } from "./db";

export type AppSettings = {
  appName: string;
  ingestApiKey: string;
  requireApiKey: boolean;
  retentionDays: number;
  autoRefreshSeconds: number;
  /** Hash of the 6-digit PIN protecting the settings page. Empty = no PIN. */
  settingsPinHash: string;
  /** App-wide secret used to HMAC-sign session cookies. */
  appSecret: string;
};

export const DEFAULT_SETTINGS: AppSettings = {
  appName: "OTP Inbox",
  ingestApiKey: "",
  requireApiKey: true,
  retentionDays: 30,
  autoRefreshSeconds: 10,
  settingsPinHash: "",
  appSecret: "",
};

/** Public-facing settings shape — never includes secret/hash material. */
export type PublicSettings = Omit<
  AppSettings,
  "settingsPinHash" | "appSecret"
> & {
  hasSettingsPin: boolean;
};

export function toPublic(s: AppSettings): PublicSettings {
  const { settingsPinHash, appSecret: _appSecret, ...rest } = s;
  return { ...rest, hasSettingsPin: !!settingsPinHash };
}

export async function getSettings(): Promise<AppSettings> {
  await ensureSchema();
  const res = await db.execute("SELECT key, value FROM settings");
  const map = new Map<string, string>();
  for (const row of res.rows) {
    map.set(String(row.key), String(row.value));
  }

  const merged: AppSettings = { ...DEFAULT_SETTINGS };
  if (map.has("appName")) merged.appName = map.get("appName")!;
  if (map.has("ingestApiKey")) merged.ingestApiKey = map.get("ingestApiKey")!;
  if (map.has("requireApiKey")) {
    merged.requireApiKey = map.get("requireApiKey") !== "false";
  }
  if (map.has("retentionDays")) {
    const n = Number(map.get("retentionDays"));
    if (Number.isFinite(n) && n >= 0) merged.retentionDays = n;
  }
  if (map.has("autoRefreshSeconds")) {
    const n = Number(map.get("autoRefreshSeconds"));
    if (Number.isFinite(n) && n >= 0) merged.autoRefreshSeconds = n;
  }
  if (map.has("settingsPinHash")) {
    merged.settingsPinHash = map.get("settingsPinHash")!;
  }
  if (map.has("appSecret")) merged.appSecret = map.get("appSecret")!;

  // First-run: seed a random API key so /api/sms isn't world-writable.
  if (!merged.ingestApiKey) {
    merged.ingestApiKey = randomKey(32);
    await setSetting("ingestApiKey", merged.ingestApiKey);
  }

  // First-run: ensure we have a stable secret to sign session cookies with.
  if (!merged.appSecret) {
    merged.appSecret = randomKey(32);
    await setSetting("appSecret", merged.appSecret);
  }

  return merged;
}

export async function updateSettings(
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  await ensureSchema();
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    await setSetting(key, typeof value === "boolean" ? String(value) : String(value));
  }
  return getSettings();
}

export async function setSetting(key: string, value: string): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: `INSERT INTO settings (key, value, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`,
    args: [key, value, Date.now()],
  });
}

export function randomKey(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}
