import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { TimGreska, javiSe } from "@/lib/protokol/tim-kola";

/**
 * POST /api/tim-kola/javi-se — `{ odsek, poverljivost? }`. Učesnik se javlja sam
 * (operativni čl. 28–29); volonterom postaje kad admin upiše zaključen ugovor o
 * volontiranju. Za odseke K i Č uz javljanje ide izjava o poverljivosti (čl. 28 st. 4).
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nije prijavljen.", 401);
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(await javiSe(session.user.id, body?.odsek, body?.poverljivost));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
