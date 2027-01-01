/**
 * POST /api/verifikacija
 *
 * Verifikator izvršava verifikaciju koristeći kod osobe (dokaz stvarnosti čl. 4, 5, 15).
 * Body: { token: string, potvrdaPoznavanja: boolean, oznaka?: string, nacin?: "LICNO" | "TELEFONOM" }
 *   - token: 64-char hex (iz QR-a) ili 6-cifren broj
 *   - potvrdaPoznavanja: mora biti true (lično poznavanje + odgovornost, čl. 15 st. 3, 6)
 *   - nacin: kad je osoba na spisku za poziv — „Znam ga lično" ili „Upoznali smo
 *     se telefonom" (uvođenje u Kolo)
 *
 * Ishod (`vrsta`): POTVRDA (član Kola) · UVODJENJE (gost Kola) ·
 * POTVRDA_CLANA (gost Kola je potvrđen; bez POEN-a; potvrđeni dobija spisak
 * povezanih, čl. 17 — automatske potvrde lanca nema od seta 4.8.3). Kod verifikacije se POEN beleži za oba (upis čeka prvi doprinos).
 * Dnevni tempo (dokaz stvarnosti čl. 21): uz 3, 4. i 5. potvrdu u 24 časa vraća
 * `upozorenjeDnevno`; šesta se odbija sa 429.
 */
import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  izvrsiVerifikaciju,
  obavestiVerifikovanog,
  VerifikacijaGreska,
} from "@/lib/protokol/verifikacija-service";
import { kocnicaKoda, zabeleziPromasaj } from "@/lib/potvrda-kocnica";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return await greska("Nisi prijavljen.", 401);
  }

  // Pogađanje koda od šest cifara: po minuti i, za promašaje, u bazi.
  const kocnica = await kocnicaKoda(session.user.id);
  if (kocnica) return await greska(kocnica, 429);

  let body: { token?: string; potvrdaPoznavanja?: boolean; oznaka?: string; nacin?: string };
  try {
    body = await req.json();
  } catch {
    return await greska("Nevažeći JSON.", 400);
  }

  const tokenIliBroj = typeof body.token === "string" ? body.token : "";
  const potvrdaPoznavanja = body.potvrdaPoznavanja === true;
  const oznaka = typeof body.oznaka === "string" ? body.oznaka : undefined;
  const nacin = body.nacin === "TELEFONOM" ? "TELEFONOM" : body.nacin === "LICNO" ? "LICNO" : undefined;

  try {
    const rez = await izvrsiVerifikaciju({
      verifikatorId: session.user.id,
      tokenIliBroj,
      potvrdaPoznavanja,
      oznaka,
      nacin,
    });

    // Obavesti verifikovanog (zvonce + push + email), sa pozivom na prijavu ako ne
    // poznaje verifikatora (čl. 5 st. 5). Isto obaveštenje ide i posle pozivnice.
    obavestiVerifikovanog(rez);

    return NextResponse.json({
      verifikacijaId: rez.verifikacijaId,
      verifikovaniPseudonim: rez.verifikovaniPseudonim,
      vrsta: rez.vrsta,
      // Koliko ljudi ima na spisku povezanih onaj ko je sada postao član Kola (čl. 17).
      povezani: rez.povezani,
      // 3, 4. ili 5. potvrda u 24 časa (dokaz stvarnosti čl. 21) — ekran uz uspeh pokazuje
      // i upozorenje da je najviše pet potvrda u 24 časa.
      upozorenjeDnevno: rez.upozorenjeDnevno,
    });
  } catch (e) {
    if (e instanceof VerifikacijaGreska) {
      // 404 = kod ne postoji (promašaj); ostale greške ne znače pogađanje.
      if (e.statusCode === 404) await zabeleziPromasaj(session.user.id);
      return await greska(e.message, e.statusCode);
    }
    console.error("[POST /api/verifikacija]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
