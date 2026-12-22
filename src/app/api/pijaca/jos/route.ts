import { NextRequest, NextResponse } from "next/server";
import { DRZAVE_U_FILTERU } from "@/lib/drzava-pravila";
import { odobrenoGazdinstvo, ucitajOglasePijace, vidljivOglasivac } from "@/lib/pijaca-spisak";

// GET /api/pijaca/jos?posle=<id>[&gazdinstvo=<id>][&oglasivac=<id>] — naredna strana spiska Pijace
// (dugme „Pokaži još"). Otvorena je i neprijavljenom posetiocu, kao i sama Pijaca.
// GET /api/pijaca/jos?q=<tekst> — pretraga među svim oglasima, ne samo učitanim (186).
// GET /api/pijaca/jos?drzava=BA — oglasi iz jedne države među svim oglasima.
//
// 🔴 Ide kroz isti upit kao prva strana (`ucitajOglasePijace`), pa filter gazdinstva
// i oglašivača važe na svakoj strani.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const posleId = (searchParams.get("posle") ?? "").trim();
  const pretraga = (searchParams.get("q") ?? "").trim().slice(0, 100);
  const drzava = DRZAVE_U_FILTERU.find((d) => d === searchParams.get("drzava")) ?? null;
  if ((!posleId && !drzava && pretraga.length < 2) || posleId.length > 64) {
    return NextResponse.json({ error: "Nedostaje poslednji prikazani oglas." }, { status: 400 });
  }

  const gazdinstvo = await odobrenoGazdinstvo(searchParams.get("gazdinstvo"));
  const oglasivac = gazdinstvo ? null : await vidljivOglasivac(searchParams.get("oglasivac"));

  try {
    const { oglasi, imaJos } = await ucitajOglasePijace({
      gazdinstvoId: gazdinstvo?.id ?? null,
      oglasivacId: oglasivac?.id ?? null,
      posleId: posleId || null,
      pretraga: pretraga.length >= 2 ? pretraga : null,
      drzava,
    });
    return NextResponse.json({ oglasi, imaJos });
  } catch {
    // Oglas od koga se nastavlja više ne postoji (obrisan između dva klika):
    // klijent tada učitava Pijacu iznova.
    return NextResponse.json({ oglasi: [], imaJos: false, iznova: true });
  }
}
