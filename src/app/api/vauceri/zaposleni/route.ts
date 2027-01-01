import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { kocnicaKoda, zabeleziPromasaj } from "@/lib/potvrda-kocnica";
import { VerifikacijaGreska } from "@/lib/protokol/verifikacija-service";
import { spisakZaposlenih, odrediZaposlenog, odgovorNaGresku } from "@/lib/protokol/pokroviteljstvo-dobrima";

/**
 * GET  /api/vauceri/zaposleni?upisId= — radnici koji očitavaju vaučere tog upisa (samo
 *      korisniku koji upis vodi).
 * POST /api/vauceri/zaposleni — dodavanje radnika: `{ upisId, pseudonim }`. Kad radnik nije u
 *      Kolu, odgovor je `{ nijeUKolu: true, pseudonim, potvrdaUProzoru }`, pa ekran traži njegov
 *      kod i šalje `{ upisId, pseudonim, kod, potvrdaPoznavanja }`: potvrda, pa dodavanje.
 *
 * Donacije čl. 32 st. 3, nabavke čl. 34 st. 1; odluka vlasnika 31.12.2026.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  try {
    return NextResponse.json({
      zaposleni: await spisakZaposlenih(session.user.id, req.nextUrl.searchParams.get("upisId") ?? ""),
    });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const body = await req.json().catch(() => ({}));
  const kod = typeof body.kod === "string" ? body.kod.trim() : "";
  if (kod) {
    const kocnica = await kocnicaKoda(session.user.id);
    if (kocnica) return await greska(kocnica, 429);
  }
  try {
    const r = await odrediZaposlenog(session.user.id, typeof body.upisId === "string" ? body.upisId : "", {
      pseudonim: typeof body.pseudonim === "string" ? body.pseudonim : "",
      kod,
      potvrdaPoznavanja: body.potvrdaPoznavanja === true,
    });
    return NextResponse.json(r);
  } catch (e) {
    // Potvrda nije prošla: radnik nije dodat, a poruka je poruka potvrde.
    if (e instanceof VerifikacijaGreska) {
      if (e.statusCode === 404) await zabeleziPromasaj(session.user.id);
      return await greska(e.message, e.statusCode);
    }
    return await odgovorNaGresku(e);
  }
}
