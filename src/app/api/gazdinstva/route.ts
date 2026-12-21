import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { gazdinstvaZaMapu, prijaviGazdinstvo, GazdinstvoGreska } from "@/lib/protokol/gazdinstvo";

/**
 * GET  /api/gazdinstva — tačke javne mape (Pravilnik o gazdinstvima čl. 19).
 *      Javno: bez adrese i bez BPG-a.
 * POST /api/gazdinstva — prijava gazdinstva (čl. 4, 5); otvara se kao nacrt.
 */
export async function GET() {
  return NextResponse.json({ gazdinstva: await gazdinstvaZaMapu() });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const zatvoreno = await proveriDeoSistema(session.user.id, "GAZDINSTVA");
  if (zatvoreno) return zatvoreno;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  try {
    const g = await prijaviGazdinstvo(session.user.id, body);
    return NextResponse.json({ ok: true, id: g.id });
  } catch (e) {
    if (e instanceof GazdinstvoGreska) return await greska(e.message, e.status);
    throw e;
  }
}
