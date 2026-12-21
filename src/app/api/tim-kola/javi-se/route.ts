import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { TimGreska, javiSe } from "@/lib/protokol/tim-kola";

/**
 * POST /api/tim-kola/javi-se — `{ odsek, poverljivost? }`. Učesnik se javlja sam
 * (operativni čl. 28–29); volonterom postaje kad admin upiše zaključen ugovor o
 * volontiranju. Za odseke K i Č uz javljanje ide izjava o poverljivosti (čl. 28 st. 4).
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "TIM_KOLA");
  if (zatvoreno) return zatvoreno;
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(await javiSe(session.user.id, body?.odsek, body?.poverljivost));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
