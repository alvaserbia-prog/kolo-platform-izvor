/**
 * Stigli preko tvoje pozivnice (stavka 456; dokaz stvarnosti čl. 15 st. 4).
 *
 * GET  — oni koji su stigli preko pozivnice prijavljenog i rekli „Poznajemo se".
 * POST { pozvaniId, odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM", potvrdaPoznavanja } —
 *      „Poznajemo se" upisuje verifikaciju istim servisom kao kod (vrsta po statusu,
 *      dnevni tempo, nadzor, POEN po čl. 19); „Ne poznajem" skida osobu sa spiska.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { pozivalacNePoznaje, stigliPrekoPozivnice } from "@/lib/protokol/pozivnica";
import { izvrsiVerifikacijuPozivnicom, VerifikacijaGreska } from "@/lib/protokol/verifikacija-service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  return NextResponse.json({ stigli: await stigliPrekoPozivnice(session.user.id) });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  const body = (await req.json().catch(() => null)) as
    | { pozvaniId?: unknown; odgovor?: unknown; potvrdaPoznavanja?: unknown }
    | null;
  if (typeof body?.pozvaniId !== "string" || !body.pozvaniId) return await greska("Neispravan izbor.", 400);
  try {
    if (body.odgovor === "NE_POZNAJEM") {
      await pozivalacNePoznaje(session.user.id, body.pozvaniId);
      return NextResponse.json({ ok: true });
    }
    if (body.odgovor !== "POZNAJEMO_SE") return await greska("Neispravan izbor.", 400);
    const rez = await izvrsiVerifikacijuPozivnicom({
      verifikatorId: session.user.id,
      pozvaniId: body.pozvaniId,
      potvrdaPoznavanja: body.potvrdaPoznavanja === true,
    });
    return NextResponse.json({
      verifikacijaId: rez.verifikacijaId,
      verifikovaniPseudonim: rez.verifikovaniPseudonim,
      vrsta: rez.vrsta,
      upozorenjeDnevno: rez.upozorenjeDnevno,
    });
  } catch (e) {
    if (e instanceof VerifikacijaGreska) return await greska(e.message, e.statusCode);
    console.error("[POST /api/pozivnica/stigli]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
