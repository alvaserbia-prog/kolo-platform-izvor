import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ucitajUcesnika } from "@/lib/protokol/deca";
import { odobrenoGazdinstvo, ucitajOglasePijace, vidljivOglasivac } from "@/lib/pijaca-spisak";

// GET /api/pijaca/jos?posle=<id>[&gazdinstvo=<id>][&oglasivac=<id>] — naredna strana spiska Pijace
// (dugme „Pokaži još"). Otvorena je i neprijavljenom posetiocu, kao i sama Pijaca.
//
// 🔴 Ide kroz isti upit kao prva strana (`ucitajOglasePijace`), pa vidljivost oglasa
// deteta, pseudonim oglašivača i filter gazdinstva važe na svakoj strani.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const posleId = (searchParams.get("posle") ?? "").trim();
  if (!posleId || posleId.length > 64) {
    return NextResponse.json({ error: "Nedostaje poslednji prikazani oglas." }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  const posmatrac = session ? await ucitajUcesnika(session.user.id) : null;
  const gazdinstvo = await odobrenoGazdinstvo(searchParams.get("gazdinstvo"));
  const oglasivac = gazdinstvo ? null : await vidljivOglasivac(searchParams.get("oglasivac"), posmatrac);

  try {
    const { oglasi, imaJos } = await ucitajOglasePijace({
      posmatrac,
      gazdinstvoId: gazdinstvo?.id ?? null,
      oglasivacId: oglasivac?.id ?? null,
      posleId,
    });
    return NextResponse.json({ oglasi, imaJos });
  } catch {
    // Oglas od koga se nastavlja više ne postoji (obrisan između dva klika):
    // klijent tada učitava Pijacu iznova.
    return NextResponse.json({ oglasi: [], imaJos: false, iznova: true });
  }
}
