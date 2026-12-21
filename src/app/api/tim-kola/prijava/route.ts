import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { ucitajStatus } from "@/lib/protokol/status";
import { jeVerifikovan } from "@/lib/status-ucesnika-pravila";
import { TimGreska, obrisiPrijavuTim, posaljiPrijavuTim, proveriPrijavuTim } from "@/lib/protokol/tim-kola";

/**
 * Prijava za Tim Kola (139; operativni čl. 28 st. 6; set 5.3.7).
 * POST — `{ imePrezime, telefon, mesto, cimeSeBavi, doprinos, zasto }`: šalje ili menja prijavu.
 * DELETE — povlači prijavu; podaci se brišu (Politika čl. 30 st. 6).
 * Volontira punoletni učesnik (čl. 28 st. 1): ko nije u Kolu, prijavu ne šalje.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const zatvoreno = await proveriDeoSistema(session.user.id, "TIM_KOLA");
  if (zatvoreno) return zatvoreno;
  const status = await ucitajStatus(session.user.id);
  if (!status || !jeVerifikovan(status)) return await greska("Za Tim Kola se javlja onaj ko je u Kolu.", 403);
  const body = await req.json().catch(() => ({}));
  try {
    await posaljiPrijavuTim(session.user.id, proveriPrijavuTim(body ?? {}));
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  await obrisiPrijavuTim(session.user.id);
  return NextResponse.json({ ok: true });
}
