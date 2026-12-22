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
import { rateLimit } from "@/lib/rate-limit";
import { iscrpljenDeljen, rateLimitDeljen } from "@/lib/rate-limit-deljen";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return await greska("Nisi prijavljen.", 401);
  }

  // Anti brute-force 6-cifrenog koda: najviše 10 pokušaja u minuti po verifikatoru.
  const rl = rateLimit(`verifikacija:${session.user.id}`, 10, 60_000);
  if (!rl.ok) {
    return await greska(`Previše pokušaja. Sačekaj ${rl.retryAfterSec}s.`, 429);
  }

  // Trajna kočnica pogađanja: kod od šest cifara važi 24 sata i traži se među
  // SVIM živim kodovima, a brojač iznad živi u memoriji jedne instance. Zato se
  // promašaji (nepostojeći kod) broje i u bazi — 20 na dan po verifikatoru.
  // Ispravan kod se ne broji, pa čuvar koji na skupu potvrđuje mnogo ljudi ne
  // udara u granicu.
  const PROMASAJI = `verifikacija-promasaj:${session.user.id}`;
  const PROMASAJI_LIMIT = 20;
  const PROMASAJI_PROZOR = 24 * 60 * 60 * 1000;
  const promasaji = await iscrpljenDeljen(PROMASAJI, PROMASAJI_LIMIT);
  if (!promasaji.ok) {
    return await greska(`Previše pokušaja. Sačekaj ${promasaji.retryAfterSec}s.`, 429);
  }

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
      if (e.statusCode === 404) await rateLimitDeljen(PROMASAJI, PROMASAJI_LIMIT, PROMASAJI_PROZOR);
      return await greska(e.message, e.statusCode);
    }
    console.error("[POST /api/verifikacija]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
