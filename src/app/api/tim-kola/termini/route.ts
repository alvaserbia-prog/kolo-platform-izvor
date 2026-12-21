import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { TimGreska, napraviTermin, terminiOdseka } from "@/lib/protokol/tim-kola";

/**
 * GET  /api/tim-kola/termini?odsek= — raspored odseka. Vide ga samo aktivni volonteri
 *      tog odseka i admin; pseudonime prijavljenih vide samo oni (radnja br. 30).
 * POST /api/tim-kola/termini — `{ odsek, pocetak, kraj, opis, mesta }`; koordinator
 *      odseka ili admin (operativni čl. 30).
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const odsek = req.nextUrl.searchParams.get("odsek");
  try {
    return NextResponse.json(await terminiOdseka(session.user.id, jeAdmin(session.user), odsek));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(await napraviTermin(session.user.id, jeAdmin(session.user), body ?? {}));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
