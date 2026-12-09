import type { NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";

/**
 * Poređenje tajne u konstantnom vremenu (`!==` odaje dužinu poklopljenog
 * prefiksa kroz vreme odgovora). Prazna ili nepostavljena tajna nikad ne prolazi.
 */
export function jednakaTajna(primljeno: string | null | undefined, ocekivano: string | undefined): boolean {
  if (!primljeno || !ocekivano) return false;
  const a = Buffer.from(primljeno);
  const b = Buffer.from(ocekivano);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Provera zakazanog poziva: Vercel Cron šalje GET sa `Authorization: Bearer
 * <CRON_SECRET>`, ručni poziv nosi `x-cron-secret`. Do 25.10.2026 je šest ruta
 * čitalo samo `x-cron-secret`, pa ih Vercel nikad nije pokrenuo.
 */
export function jeCronPoziv(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  const bearerSecret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const secret = bearerSecret ?? req.headers.get("x-cron-secret");
  return jednakaTajna(secret, process.env.CRON_SECRET);
}
