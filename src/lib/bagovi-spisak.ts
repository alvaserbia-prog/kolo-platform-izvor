import type { Session } from "next-auth";
import { jeAdmin } from "@/lib/dozvole";
import { prisma } from "@/lib/prisma";

/**
 * Spisak prijava grešaka, za stranu `/bagovi` i rutu `GET /api/bagovi`.
 *
 * 🔴 Ko vidi šta (Politika čl. 32 st. 4–5):
 * — Spisak prijava (naslov, pseudonim prijavioca, status) vide PUNOLETNI prijavljeni
 *   korisnici. Maloletni korisnik vidi samo sopstvene prijave.
 * — Pseudonim maloletnog prijavioca ne ide punoletnima (profil i pseudonim deteta
 *   se punoletnima ne otvaraju) — vidi ga samo administratorski tim.
 * — Opis i odgovor (slobodan tekst) vidi samo podnosilac i administratorski tim;
 *   na spisku za ostale ih nema.
 */
export async function spisakBagova(posmatrac: Session["user"]) {
  const admin = jeAdmin(posmatrac);
  const bagovi = await prisma.bug.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      naslov: true,
      opis: true,
      status: true,
      odgovor: true,
      resenoAt: true,
      createdAt: true,
      userId: true,
      user: { select: { pseudonim: true } },
    },
  });

  return bagovi.map((b) => {
    const moj = b.userId === posmatrac.id;
    const punUvid = moj || admin;
    return {
      id: b.id,
      naslov: b.naslov,
      opis: punUvid ? b.opis : null,
      status: b.status,
      odgovor: punUvid ? b.odgovor : null,
      resenoAt: b.resenoAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
      prijavio: b.user.pseudonim,
      mojBag: moj,
    };
  });
}
