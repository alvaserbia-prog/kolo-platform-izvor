/**
 * „Razgovarali smo, uvedi u Kolo" (dokaz stvarnosti čl. 12 st. 2 i 15 st. 4; set 5.5.3).
 *
 * POST { potvrdaRazgovora } — član Kola koji je otvorio poziv uvodi korisnika u Kolo bez
 *        koda, u roku od 24 sata od otvaranja. Sve provere su u `izvrsiUvodjenjePoslePoziva`.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { izvrsiUvodjenjePoslePoziva, VerifikacijaGreska } from "@/lib/protokol/verifikacija-service";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { potvrdaRazgovora?: unknown } | null;
  try {
    const rez = await izvrsiUvodjenjePoslePoziva({
      verifikatorId: session.user.id,
      zahtevId: id,
      potvrdaRazgovora: body?.potvrdaRazgovora === true,
    });
    return NextResponse.json({
      verifikovaniPseudonim: rez.verifikovaniPseudonim,
      upozorenjeDnevno: rez.upozorenjeDnevno,
    });
  } catch (e) {
    if (e instanceof VerifikacijaGreska) return await greska(e.message, e.statusCode);
    console.error("[POST /api/zahtev-razgovor/[id]/uvedi]", e);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
