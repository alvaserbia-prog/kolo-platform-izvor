/**
 * POST { odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM" } — odgovor pozvanog na pozivnicu
 * (korak 9 toka, stavka 462). „Poznajemo se" je pristanak da ga pozivalac uvede
 * (dokaz stvarnosti čl. 15 st. 4): tek tada pozivalac dobija obaveštenje.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { odgovorPozvanog, PozivnicaGreska } from "@/lib/protokol/pozivnica";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  const body = (await req.json().catch(() => null)) as { odgovor?: unknown } | null;
  const odgovor = body?.odgovor === "POZNAJEMO_SE" ? "POZNAJEMO_SE" : body?.odgovor === "NE_POZNAJEM" ? "NE_POZNAJEM" : null;
  if (!odgovor) return await greska("Neispravan izbor.", 400);
  try {
    await odgovorPozvanog(session.user.id, odgovor);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PozivnicaGreska) return await greska(e.message, e.statusCode);
    console.error("[POST /api/pozivnica/odgovor]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
