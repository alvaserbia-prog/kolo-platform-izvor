import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { jeCronPoziv } from "@/lib/cron-auth";
import { posaljiAdminSazetak } from "@/lib/admin-sazetak";

/**
 * GET /api/cron/admin-sazetak
 * Jednom dnevno (06:00 UTC: 07:00 zimi, 08:00 leti) šalje na ADMIN_EMAIL jedan mejl sa
 * rutinskim upozorenjima (`{ mejl: "sazetak" }`) i briše upozorenja starija od 30 dana.
 */
export async function GET(req: NextRequest) {
  if (!jeCronPoziv(req)) {
    return await greska("Neautorizovano.", 401);
  }
  const rezultat = await posaljiAdminSazetak();
  console.log(`[Admin sažetak] Poslato: ${rezultat.poslato}, obrisano: ${rezultat.obrisano}, ok: ${rezultat.ok}`);
  return NextResponse.json(rezultat, { status: rezultat.ok ? 200 : 500 });
}

export async function POST(req: NextRequest) {
  return GET(req);
}
