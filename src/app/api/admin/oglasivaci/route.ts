import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { prisma } from "@/lib/prisma";
import { jeSuperadmin } from "@/lib/dozvole";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { redZaJavljanje } from "@/lib/pregled-pravila";

const NEDELJA_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * GET /api/admin/oglasivaci — oglašivači sa aktivnom ponudom koji nisu bili na sajtu
 * 7 dana, da ih Fondacija pozove ili im piše (Pregled, odluka vlasnika 26.12.2026).
 * Samo superadmin, kao dnevnik aktivnosti iz kog se poslednja poseta čita.
 *
 * 🔴 Broj telefona je SAMO onaj koji je oglašivač sam stavio na aktivan oglas. Broj sa
 * profila ili sa spiska za poziv dat je za drugo i ovde se ne čita.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const oglasi = await prisma.marketplaceListing.findMany({
    where: { tip: "PONUDA", status: "ACTIVE", seller: { is: USLOV_CLANA_U_SPISKU } },
    orderBy: { createdAt: "desc" },
    select: { sellerId: true, phone: true, seller: { select: { pseudonim: true, location: true } } },
  });
  const poCoveku = new Map<string, { pseudonim: string; mesto: string | null; telefon: string | null; ponuda: number }>();
  for (const o of oglasi) {
    const c = poCoveku.get(o.sellerId) ?? {
      pseudonim: o.seller.pseudonim, mesto: o.seller.location, telefon: null, ponuda: 0,
    };
    c.ponuda++;
    c.telefon ??= o.phone?.trim() || null;
    poCoveku.set(o.sellerId, c);
  }

  const ids = [...poCoveku.keys()];
  const [aktivnost, neprocitane] = await Promise.all([
    prisma.aktivnostLog.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _max: { createdAt: true } }),
    prisma.poruka.findMany({
      where: { procitana: false, konverzacija: { OR: [{ user1Id: { in: ids } }, { user2Id: { in: ids } }] } },
      select: { posiljacId: true, konverzacija: { select: { user1Id: true, user2Id: true } } },
    }),
  ]);
  const poslednja = new Map(aktivnost.map((a) => [a.userId, a._max.createdAt]));
  const ceka = new Map<string, number>();
  for (const p of neprocitane) {
    const primalac = p.konverzacija.user1Id === p.posiljacId ? p.konverzacija.user2Id : p.konverzacija.user1Id;
    ceka.set(primalac, (ceka.get(primalac) ?? 0) + 1);
  }

  const granica = Date.now() - NEDELJA_MS;
  const spisak = [...poCoveku]
    .map(([id, c]) => ({ id, ...c, poslednji: poslednja.get(id)?.toISOString() ?? null, neprocitanih: ceka.get(id) ?? 0 }))
    .filter((c) => c.poslednji === null || new Date(c.poslednji).getTime() < granica)
    .sort(redZaJavljanje);
  return NextResponse.json({ spisak });
}
