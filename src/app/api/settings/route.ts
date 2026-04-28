import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSettings,
  randomKey,
  setSetting,
  toPublic,
  updateSettings,
} from "@/lib/settings";
import { isSettingsAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  appName: z.string().min(1).max(64).optional(),
  ingestApiKey: z.string().min(8).max(128).optional(),
  requireApiKey: z.boolean().optional(),
  retentionDays: z.coerce.number().int().min(0).max(3650).optional(),
  autoRefreshSeconds: z.coerce.number().int().min(0).max(3600).optional(),
  rotateApiKey: z.boolean().optional(),
});

export async function GET() {
  if (!(await isSettingsAuthorized())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const s = await getSettings();
  return NextResponse.json(toPublic(s));
}

export async function PUT(req: NextRequest) {
  if (!(await isSettingsAuthorized())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { rotateApiKey, ...patch } = parsed.data;

  if (rotateApiKey) {
    await setSetting("ingestApiKey", randomKey(32));
  }

  const updated = await updateSettings(patch);
  return NextResponse.json(toPublic(updated));
}
