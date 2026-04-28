import { cookies } from "next/headers";
import { getSettings } from "./settings";

const COOKIE_NAME = "sms_settings_session";
const SESSION_MAX_AGE_S = 60 * 60 * 24 * 7; // 7 days

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEY_LEN = 32; // bytes

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const enc = new TextEncoder();

/** Constant-time string compare to avoid timing attacks. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Hash a 6-digit PIN with PBKDF2-SHA256 + random salt.
 * Returns "v1.<salt-hex>.<hash-hex>".
 */
export async function hashPin(pin: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await pbkdf2(pin, salt);
  return `v1.${bytesToHex(salt)}.${bytesToHex(hash)}`;
}

export async function verifyPin(
  pin: string,
  stored: string,
): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const salt = hexToBytes(parts[1]);
  const expected = parts[2];
  const hash = await pbkdf2(pin, salt);
  return timingSafeEqual(bytesToHex(hash), expected);
}

async function pbkdf2(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    PBKDF2_KEY_LEN * 8,
  );
  return new Uint8Array(bits);
}

/**
 * Sign a token tying a session to a specific PIN hash. Cookies become
 * automatically invalid when the PIN is rotated or removed (because the hash
 * inside the HMAC payload changes).
 */
async function signSession(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, enc.encode(payload)),
  );
  return bytesToHex(sig);
}

type SessionPayload = {
  iat: number;
  exp: number;
  /** First 12 hex chars of pin hash — invalidates session when PIN changes. */
  pinTag: string;
};

function pinTag(pinHash: string): string {
  // Use the salted hash itself (which already changes per PIN), but only the
  // last segment so we don't leak the salt directly.
  const parts = pinHash.split(".");
  return (parts[2] ?? pinHash).slice(0, 16);
}

export async function createSessionCookie(): Promise<string> {
  const settings = await getSettings();
  const payload: SessionPayload = {
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_S,
    pinTag: pinTag(settings.settingsPinHash),
  };
  const body = btoa(JSON.stringify(payload));
  const sig = await signSession(body, settings.appSecret);
  return `${body}.${sig}`;
}

async function verifySessionToken(token: string): Promise<boolean> {
  const dot = token.lastIndexOf(".");
  if (dot < 0) return false;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const settings = await getSettings();
  const expected = await signSession(body, settings.appSecret);
  if (!timingSafeEqual(sig, expected)) return false;

  let payload: SessionPayload;
  try {
    payload = JSON.parse(atob(body));
  } catch {
    return false;
  }
  if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) {
    return false;
  }
  if (payload.pinTag !== pinTag(settings.settingsPinHash)) return false;
  return true;
}

export async function isSettingsAuthorized(): Promise<boolean> {
  const settings = await getSettings();
  // No PIN configured yet → access is implicitly allowed (first-run setup).
  if (!settings.settingsPinHash) return true;

  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return false;
  return verifySessionToken(token);
}

export async function setSessionCookie(): Promise<void> {
  const value = await createSessionCookie();
  const jar = await cookies();
  jar.set(COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}
