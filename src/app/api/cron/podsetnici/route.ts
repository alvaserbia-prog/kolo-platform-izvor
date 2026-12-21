import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { jeCronPoziv } from "@/lib/cron-auth";
import { pitajDaLiOglasiVaze, podsetiNaNeprocitanePoruke } from "@/lib/protokol/podsetnici";
import { posaljiPodsetnikePozivnica } from "@/lib/protokol/pozivnica";

/**
 * POST/GET /api/cron/podsetnici — podsetnici za izlog Pijace (29.11.2026): nepročitana
 * poruka posle 48 sati i pitanje „Da li tvoji oglasi još važe?" posle 30 dana odsustva.
 * Nije vezan za obračunski period, pa ima sopstveni raspored u `vercel.json` (ujutru,
 * ne u ponoćnom nizu — mejl u ponoć se ne čita). Uz njih ide i jedini podsetnik
 * pozivaocu, tri dana posle „Poznajemo se" pozvanog (pozivnica, stavka 452).
 */
export async function POST(req: NextRequest) {
  if (!jeCronPoziv(req)) {
    return await greska("Neautorizovano.", 401);
  }
  const sada = new Date();
  const poruke = await podsetiNaNeprocitanePoruke(sada);
  const oglasi = await pitajDaLiOglasiVaze(sada);
  const pozivnice = (await posaljiPodsetnikePozivnica(sada)).poslato;
  console.log(`[Podsetnici] poruke: ${poruke}, oglasi: ${oglasi}, pozivnice: ${pozivnice}`);
  return NextResponse.json({ ok: true, poruke, oglasi, pozivnice });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
