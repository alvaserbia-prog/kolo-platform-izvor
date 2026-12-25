import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { potpisiUgovorDobra, odgovorNaGresku } from "@/lib/protokol/pokroviteljstvo-dobrima";

/**
 * POST /api/pokroviteljstvo/dobra/[id]/potpisi — podnosilac potpisuje ugovor na platformi, sa
 * sopstvenog naloga, jednim dugmetom (donacije čl. 32 st. 1). Posle potpisa prijava čeka
 * prihvatanje Fondacije; tek tada se izdaju vaučeri i beleži POEN (čl. 32 st. 2, čl. 33).
 *
 * 🔴 Ruta ne čita IP adresu ni zaglavlja uređaja — dokaz zaključenja su vreme i
 * kontrolni broj teksta.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    const r = await potpisiUgovorDobra(id, session.user.id, req.nextUrl.origin);
    return NextResponse.json({ ok: true, cekaFondaciju: "cekaFondaciju" in r });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}
