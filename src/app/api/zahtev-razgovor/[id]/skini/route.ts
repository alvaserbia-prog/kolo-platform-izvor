/**
 * „Skini sa spiska" (dokaz stvarnosti čl. 12 st. 5; set 5.3.9).
 *
 * POST — član Kola koji je poziv otvorio skida korisnika sa spiska kad je rok
 *        poziva prošao. Sve provere su u `skiniSaSpiska`; korisnik dobija
 *        obaveštenje i može ponovo da se upiše.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { skiniSaSpiska, ZahtevGreska } from "@/lib/protokol/zahtev-razgovor";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    await skiniSaSpiska(session.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ZahtevGreska) return await greska(e.message, e.status);
    console.error("[POST /api/zahtev-razgovor/[id]/skini]", e);
    return await greska("Greška.", 500);
  }
}
