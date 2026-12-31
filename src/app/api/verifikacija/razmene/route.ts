/**
 * Spisak razmena (Pravilnik o dokazu stvarnosti čl. 5 st. 1 t. 1 i st. 5; set 5.2.3).
 *
 * GET  — za prijavljenog člana Kola: gosti Kola sa kojima je razmenio. Prazan za ostale.
 * POST { userId, izjavaSusreta } — potvrda gosta Kola posle razmene. Svaka je lična
 *        izjava: dnevni tempo, nadzor, lanac bez kruga, bez POEN-a. 🔴 Nikad automatski.
 * DELETE { userId } — „Nismo se upoznali lično": sklanja gosta sa spiska, bez potvrde.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import {
  potvrdiPosleRazmene,
  skloniRazmenuBezSusreta,
  spisakRazmenaZa,
  VerifikacijaGreska,
} from "@/lib/protokol/verifikacija-service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  const lista = await spisakRazmenaZa(session.user.id);
  return NextResponse.json({ razmene: lista.map((p) => ({ id: p.userId, pseudonim: p.pseudonim })) });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  let body: { userId?: unknown; izjavaSusreta?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Nevažeći JSON.", 400);
  }
  if (typeof body.userId !== "string" || !body.userId) return await greska("Nedostaje osoba.", 400);
  try {
    const rez = await potvrdiPosleRazmene(session.user.id, body.userId, body.izjavaSusreta === true);
    return NextResponse.json({
      verifikovaniPseudonim: rez.verifikovaniPseudonim,
      upozorenjeDnevno: rez.upozorenjeDnevno,
    });
  } catch (e) {
    if (e instanceof VerifikacijaGreska) return await greska(e.message, e.statusCode);
    console.error("[POST /api/verifikacija/razmene]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  let body: { userId?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return await greska("Nevažeći JSON.", 400);
  }
  if (typeof body?.userId !== "string" || !body.userId) return await greska("Nedostaje osoba.", 400);
  try {
    await skloniRazmenuBezSusreta(session.user.id, body.userId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[DELETE /api/verifikacija/razmene]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
