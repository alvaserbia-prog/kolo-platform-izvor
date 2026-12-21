import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeSuperadmin } from "@/lib/dozvole";
import { MaloletnoLiceGreska, ugasiNalogMaloletnogLica } from "@/lib/protokol/maloletno-lice";

/** Najduže obrazloženje koje ide na adresu naloga i u audit log. */
const MAX_OBRAZLOZENJA = 1000;

/**
 * POST /api/admin/korisnici/[id]/maloletno-lice
 * Body: { pseudonim: string, obrazlozenje: string }
 *
 * Gasi nalog za koji je Fondacija utvrdila da ga je otvorilo maloletno lice
 * (Pravilnik o KOLO sistemu čl. 52; Uslovi korišćenja čl. 7 st. 2; set 5.3.6).
 * Postupak: `src/lib/protokol/maloletno-lice.ts`. To nije isključenje: adresa se
 * briše, pa lice može otvoriti nalog kada postane punoletno.
 *
 * 🔴 Nepovratno, zato:
 *  - samo SUPERADMIN,
 *  - pseudonim naloga se otkuca i mora da se poklopi (klik ne sme da promaši red),
 *  - obrazloženje je obavezno: ide na adresu naloga i u audit log.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const { id } = await params;
  if (id === session.user.id) return await greska("Sopstveni nalog se ovim putem ne gasi.", 400);

  let body: { pseudonim?: unknown; obrazlozenje?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }

  const potvrda = typeof body.pseudonim === "string" ? body.pseudonim.trim() : "";
  if (!potvrda) return await greska("Nedostaje potvrda nadimka.", 400);
  const obrazlozenje = typeof body.obrazlozenje === "string" ? body.obrazlozenje.trim() : "";
  if (!obrazlozenje) return await greska("Obrazloženje je obavezno.", 400);
  if (obrazlozenje.length > MAX_OBRAZLOZENJA) {
    return await greska(`Obrazloženje može imati najviše ${MAX_OBRAZLOZENJA} znakova.`, 400);
  }

  const meta = await prisma.user.findUnique({ where: { id }, select: { pseudonim: true } });
  if (!meta) return await greska("Korisnik nije pronađen.", 404);
  // Ekran šalje pseudonim koji je prikazao uz nalog; neslaganje znači da je spisak
  // bio zastareo i da bi radnja pogodila drugog čoveka nego što piše na ekranu.
  if (potvrda.toLowerCase() !== meta.pseudonim.toLowerCase()) {
    return await greska("Prikazani nadimak se ne poklapa sa nalogom. Osveži spisak.", 400);
  }

  try {
    const ishod = await ugasiNalogMaloletnogLica(id, { adminId: session.user.id, obrazlozenje });
    return NextResponse.json({ ok: true, ...ishod });
  } catch (e) {
    if (e instanceof MaloletnoLiceGreska) return await greska(e.message, e.status);
    throw e;
  }
}
