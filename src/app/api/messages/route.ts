import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearMessages, listMessages } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ListSchema = z.object({
  q: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  device: z.string().trim().optional(),
  sim: z.string().trim().optional(),
  from: z.coerce.number().int().optional(),
  to: z.coerce.number().int().optional(),
  hasOtp: z
    .union([z.literal("1"), z.literal("true")])
    .optional()
    .transform((v) => v != null),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export async function GET(req: NextRequest) {
  const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = ListSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid query", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = await listMessages(parsed.data);
  return NextResponse.json(data);
}

export async function DELETE() {
  const removed = await clearMessages();
  return NextResponse.json({ removed });
}
