import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { razresiNaselje } from "@/lib/naselje";
import { procitajLogoUrl } from "@/lib/protokol/logotip-pokrovitelja";
import { mojiUpisi, upisiPokrovitelja, odgovorNaGreskuUpisa } from "@/lib/protokol/upis-pokrovitelja";

/**
 * GET  /api/pokroviteljstvo/upis — upisi koje prijavljeni korisnik vodi.
 * POST /api/pokroviteljstvo/upis — upis firme ili gazdinstva (donacije čl. 16 i 18). Samo ko je
 *      u Kolu (servis čita iz baze). Greške dolaze sve odjednom, po poljima (`polja`).
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  return NextResponse.json({ upisi: await mojiUpisi(session.user.id) });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "POKROVITELJSTVO_DOBRA");
  if (zatvoreno) return zatvoreno;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);

  const logo = procitajLogoUrl(body.logoUrl);
  if (!logo.ok) return await greska(logo.razlog, 400);
  try {
    const u = await upisiPokrovitelja(session.user.id, body, { mesto: razresiNaselje(body.mapaMesto), logoUrl: logo.url });
    return NextResponse.json({ ok: true, id: u.id }, { status: 201 });
  } catch (e) {
    return await odgovorNaGreskuUpisa(e);
  }
}
