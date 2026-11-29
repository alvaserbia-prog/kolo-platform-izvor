import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { jeCronPoziv } from "@/lib/cron-auth";
import { pitajDaLiOglasiVaze, podsetiNaNeprocitanePoruke } from "@/lib/protokol/podsetnici";

/**
 * POST/GET /api/cron/podsetnici — podsetnici za izlog Pijace (29.11.2026): nepročitana
 * poruka posle 48 sati i pitanje „Da li tvoji oglasi još važe?" posle 30 dana odsustva.
 * Nije vezan za obračunski period, pa ima sopstveni raspored u `vercel.json` (ujutru,
 * ne u ponoćnom nizu — mejl u ponoć se ne čita).
 */
export async function POST(req: NextRequest) {
  if (!jeCronPoziv(req)) {
    return await greska("Neautorizovano.", 401);
  }
  const sada = new Date();
  const poruke = await podsetiNaNeprocitanePoruke(sada);
  const oglasi = await pitajDaLiOglasiVaze(sada);
  console.log(`[Podsetnici] poruke: ${poruke}, oglasi: ${oglasi}`);
  return NextResponse.json({ ok: true, poruke, oglasi });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
