import { NextRequest, NextResponse } from "next/server";
import { DRZAVE_U_FILTERU } from "@/lib/drzava-pravila";
import { parsirajKatParam } from "@/lib/kategorije";
import { ucitajOglasePijace, vidljivOglasivac } from "@/lib/pijaca-spisak";
import { koordinateZaMesto, radijusIzTeksta } from "@/lib/udaljenost";

// GET /api/pijaca/jos?posle=<id>[&oglasivac=<id>] — naredna strana spiska Pijace
// (dugme „Pokaži još"). Otvorena je i neprijavljenom posetiocu, kao i sama Pijaca.
// GET /api/pijaca/jos?q=<tekst> — pretraga među svim oglasima, ne samo učitanim (186).
// GET /api/pijaca/jos?drzava=BA — oglasi iz jedne države među svim oglasima.
// GET /api/pijaca/jos?mesto=<tekst> — svi oglasi iz mesta čiji naziv sadrži tekst.
// GET /api/pijaca/jos?domace=1 — svi oglasi sa oznakom DOMAĆE.
// GET /api/pijaca/jos?kat=<slug>[,<slug>] — svi oglasi iz tih kategorija.
// GET /api/pijaca/jos?radijus=50&odakle=<mesto> — svi oglasi do toliko km od mesta.
//
// 🔴 Ide kroz isti upit kao prva strana (`ucitajOglasePijace`), pa filter
// oglašivača važi na svakoj strani.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const posleId = (searchParams.get("posle") ?? "").trim();
  const pretraga = (searchParams.get("q") ?? "").trim().slice(0, 100);
  const drzava = DRZAVE_U_FILTERU.find((d) => d === searchParams.get("drzava")) ?? null;
  const mesto = (searchParams.get("mesto") ?? "").trim().slice(0, 100);
  const domace = searchParams.get("domace") === "1";
  const kategorije = parsirajKatParam(searchParams.get("kat"));
  const km = radijusIzTeksta(searchParams.get("radijus"));
  const od = km ? koordinateZaMesto((searchParams.get("odakle") ?? "").slice(0, 100)) : null;
  const radijus = km && od ? { od, km } : null;
  if ((!posleId && !drzava && mesto.length < 2 && !domace && kategorije.length === 0 && !radijus && pretraga.length < 2) || posleId.length > 64) {
    return NextResponse.json({ error: "Nedostaje poslednji prikazani oglas." }, { status: 400 });
  }

  const oglasivac = await vidljivOglasivac(searchParams.get("oglasivac"));

  try {
    const { oglasi, imaJos } = await ucitajOglasePijace({
      oglasivacId: oglasivac?.id ?? null,
      posleId: posleId || null,
      pretraga: pretraga.length >= 2 ? pretraga : null,
      drzava,
      mesto: mesto.length >= 2 ? mesto : null,
      domace,
      radijus,
      kategorije,
    });
    return NextResponse.json({ oglasi, imaJos });
  } catch {
    // Oglas od koga se nastavlja više ne postoji (obrisan između dva klika):
    // klijent tada učitava Pijacu iznova.
    return NextResponse.json({ oglasi: [], imaJos: false, iznova: true });
  }
}
