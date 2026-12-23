import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { upisiMestoProizvodjaca, potvrdiDomacuHranu, DomacaHranaGreska } from "@/lib/protokol/domaca-hrana";

/** POST { oglasId } — oglašivač potvrđuje da hranu iz već objavljenog oglasa sam proizvodi. */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const zatvoreno = await proveriDeoSistema(session.user.id, "GAZDINSTVA");
  if (zatvoreno) return zatvoreno;
  const b = await req.json().catch(() => ({}));
  if (typeof b?.oglasId !== "string") return await greska("Nedostaje oglas.", 400);
  try {
    await potvrdiDomacuHranu(session.user.id, b.oglasId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DomacaHranaGreska) return await greska(e.message, e.status);
    throw e;
  }
}

/** PATCH { mesto, adresa?, lat?, lng? } — odobren proizvođač upisuje mesto i, po izboru, adresu za mapu. */
export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const zatvoreno = await proveriDeoSistema(session.user.id, "GAZDINSTVA");
  if (zatvoreno) return zatvoreno;
  const b = await req.json().catch(() => ({}));
  try {
    await upisiMestoProizvodjaca(session.user.id, { mesto: b?.mesto, adresa: b?.adresa, lat: b?.lat, lng: b?.lng });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DomacaHranaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
