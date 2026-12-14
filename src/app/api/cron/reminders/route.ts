import { timingSafeEqual } from "node:crypto";
import { getRepository } from "@/lib/repo";
import { createRelayMailer, runReminders } from "@/lib/services/reminders";

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Vercel Cron wysyła Authorization: Bearer $CRON_SECRET. Bez sekretu endpoint jest zamknięty.
export async function GET(req: Request): Promise<Response> {
  if (!authorized(req.headers.get("authorization"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const origin = process.env.APP_URL ?? "";
  const result = await runReminders(getRepository(), createRelayMailer(), new Date(), origin);
  return Response.json(result);
}
