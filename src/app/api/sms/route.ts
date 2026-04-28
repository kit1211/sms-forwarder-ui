import { NextRequest, NextResponse } from "next/server";
import { insertMessage } from "@/lib/messages";
import { getSettings } from "@/lib/settings";
import { pruneOldMessages } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ingest endpoint for the "Forward SMS to REST API" Android app.
 *
 * The app sends `phone`, `text`, optionally `sim`, `device`, `extra1`, `extra2`.
 * Method may be GET (query string) or POST (form-urlencoded, JSON, or multipart).
 *
 * IMPORTANT: the app expects the body to be exactly the string "OK" (or it will
 * mark the message as failed and retry). We always return text/plain "OK" on
 * success and a non-2xx code on failure.
 */
async function handle(req: NextRequest): Promise<Response> {
  const settings = await getSettings();

  const params = await readParams(req);

  if (settings.requireApiKey && settings.ingestApiKey) {
    const provided =
      params.get("key") ??
      params.get("apikey") ??
      req.headers.get("x-api-key") ??
      authHeaderToken(req.headers.get("authorization"));
    if (provided !== settings.ingestApiKey) {
      return text("unauthorized", 401);
    }
  }

  const phone = params.get("phone")?.trim();
  const body = params.get("text") ?? params.get("message") ?? params.get("msg");

  if (!phone || !body) {
    return text("missing phone or text", 400);
  }

  await insertMessage({
    phone,
    text: body,
    sim: params.get("sim") ?? null,
    device: params.get("device") ?? null,
    extra1: params.get("extra1") ?? null,
    extra2: params.get("extra2") ?? null,
  });

  // Best-effort retention. Don't fail the ingest if pruning errors out.
  if (settings.retentionDays > 0) {
    pruneOldMessages(settings.retentionDays).catch(() => {});
  }

  return text("OK", 200);
}

export const GET = handle;
export const POST = handle;

async function readParams(req: NextRequest): Promise<URLSearchParams> {
  const merged = new URLSearchParams();

  for (const [k, v] of req.nextUrl.searchParams) merged.append(k, v);

  if (req.method === "POST") {
    const ctype = (req.headers.get("content-type") ?? "").toLowerCase();
    try {
      if (ctype.includes("application/json")) {
        const json = (await req.json()) as Record<string, unknown>;
        for (const [k, v] of Object.entries(json ?? {})) {
          if (v != null) merged.append(k, String(v));
        }
      } else if (
        ctype.includes("application/x-www-form-urlencoded") ||
        ctype.includes("multipart/form-data") ||
        ctype === ""
      ) {
        const form = await req.formData();
        for (const [k, v] of form.entries()) {
          if (typeof v === "string") merged.append(k, v);
        }
      } else {
        // Fall back to raw text — try urlencoded parse.
        const raw = await req.text();
        if (raw) {
          for (const [k, v] of new URLSearchParams(raw)) merged.append(k, v);
        }
      }
    } catch {
      // Body wasn't parseable; rely on query string only.
    }
  }

  return merged;
}

function authHeaderToken(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : header.trim();
}

function text(body: string, status: number): Response {
  return new NextResponse(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
