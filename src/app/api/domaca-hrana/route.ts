import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { preuzmiMestoGazdinstva, upisiMestoProizvodjaca, DomacaHranaGreska } from "@/lib/protokol/domaca-hrana";

/**
 * PATCH { mesto, adresa?, lat?, lng? } — odobren proizvođač upisuje mesto i, po izboru, adresu za mapu.
 * PATCH { saGazdinstva: true } — preuzima mesto svog gazdinstva; podatke čita server, ne šalje ih pregledač.
 */
export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const zatvoreno = await proveriDeoSistema(session.user.id, "GAZDINSTVA");
  if (zatvoreno) return zatvoreno;
  const b = await req.json().catch(() => ({}));
  try {
    if (b?.saGazdinstva === true) await preuzmiMestoGazdinstva(session.user.id);
    else await upisiMestoProizvodjaca(session.user.id, { mesto: b?.mesto, adresa: b?.adresa, lat: b?.lat, lng: b?.lng });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DomacaHranaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
