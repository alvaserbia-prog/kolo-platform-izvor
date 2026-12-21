/**
 * POST { kod } — veže prijavljen nalog za pozivnicu iz linka (korak 7 toka): posle
 * otvaranja naloga, Google prijave ili prijave, kod stiže iz kolačića. Pozivalac ne
 * dobija ništa; vraća se samo šta pozvani vidi (stavka 464).
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { veziPozivnicu } from "@/lib/protokol/pozivnica";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return await greska("Nisi prijavljen.", 401);
  const body = (await req.json().catch(() => null)) as { kod?: unknown } | null;
  try {
    return NextResponse.json(await veziPozivnicu(session.user.id, body?.kod));
  } catch (e) {
    console.error("[POST /api/pozivnica/vezi]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
