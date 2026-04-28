import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSettings } from "@/lib/settings";
import { setSessionCookie, verifyPin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z.object({
  pin: z.string().regex(/^\d{6}$/, "PIN must be 6 digits"),
});

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = Schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid pin" }, { status: 400 });
  }

  const settings = await getSettings();
  if (!settings.settingsPinHash) {
    return NextResponse.json(
      { error: "no pin configured" },
      { status: 400 },
    );
  }

  const ok = await verifyPin(parsed.data.pin, settings.settingsPinHash);
  if (!ok) {
    // Tiny synthetic delay to make brute-force unrewarding even on fast hosts.
    await new Promise((r) => setTimeout(r, 250));
    return NextResponse.json({ error: "invalid pin" }, { status: 401 });
  }

  await setSessionCookie();
  return NextResponse.json({ ok: true });
}
