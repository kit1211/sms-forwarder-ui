import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSettings } from "@/lib/settings";
import { setSetting } from "@/lib/settings";
import {
  hashPin,
  isSettingsAuthorized,
  setSessionCookie,
  verifyPin,
  clearSessionCookie,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PutSchema = z.object({
  currentPin: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  newPin: z.string().regex(/^\d{6}$/, "PIN must be 6 digits"),
});

const DeleteSchema = z.object({
  currentPin: z.string().regex(/^\d{6}$/, "PIN must be 6 digits"),
});

/**
 * Set or change the settings PIN.
 *
 * - If no PIN is set yet, anyone can set one (first-run setup).
 * - If a PIN is already set, caller must either be authorized via cookie OR
 *   provide the current PIN in the request body.
 */
export async function PUT(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = PutSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const settings = await getSettings();

  if (settings.settingsPinHash) {
    const authorized = await isSettingsAuthorized();
    if (!authorized) {
      if (!parsed.data.currentPin) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      }
      const ok = await verifyPin(parsed.data.currentPin, settings.settingsPinHash);
      if (!ok) {
        return NextResponse.json({ error: "invalid current pin" }, { status: 401 });
      }
    }
  }

  const newHash = await hashPin(parsed.data.newPin);
  await setSetting("settingsPinHash", newHash);
  // Cookie is bound to the old hash — refresh so the user stays signed in.
  await setSessionCookie();
  return NextResponse.json({ ok: true });
}

/** Remove the PIN entirely (returns settings page to no-auth mode). */
export async function DELETE(req: NextRequest) {
  const settings = await getSettings();
  if (!settings.settingsPinHash) {
    return NextResponse.json({ ok: true });
  }

  const authorized = await isSettingsAuthorized();
  if (!authorized) {
    const json = await req.json().catch(() => null);
    const parsed = DeleteSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const ok = await verifyPin(parsed.data.currentPin, settings.settingsPinHash);
    if (!ok) {
      return NextResponse.json({ error: "invalid pin" }, { status: 401 });
    }
  }

  await setSetting("settingsPinHash", "");
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
