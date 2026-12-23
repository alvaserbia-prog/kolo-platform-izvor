/**
 * Spisak ljudi iza kartica na `/sistem` (U Kolu, Aktivni, Čuvari, Aktivni oglasi).
 *
 * 🔴 Zove se SAMO za posmatrača koji je u Kolu — proverava pozivalac (Uslovi čl. 16 st. 3 i 4).
 * Sakriveno mesto i tačno vreme posete ne izlaze (Politika čl. 9 st. 2).
 */
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { grubaStarost } from "@/lib/profil-aktivnost-pravila";
import type { CovekNaKartici } from "@/lib/sistem-kartice-pravila";
import { IZBOR_STATUSA, statusUcesnika } from "./status";

const SEDAM_DANA_MS = 7 * 24 * 3600 * 1000;

export async function ljudiZaKartice(): Promise<CovekNaKartici[]> {
  const sada = new Date();
  const [korisnici, posete] = await Promise.all([
    prisma.user.findMany({
      where: USLOV_CLANA_U_SPISKU,
      select: {
        id: true,
        pseudonim: true,
        avatar: true,
        location: true,
        ...IZBOR_STATUSA,
        podaci: { select: { prikaziLokaciju: true } },
        wallet: { select: { balance: true } },
        _count: { select: { listings: { where: { status: "ACTIVE" } } } },
      },
    }),
    // Isti prozor kao broj na kartici „Aktivni u poslednjih 7 dana".
    prisma.aktivnostLog.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: new Date(sada.getTime() - SEDAM_DANA_MS) } },
      _max: { createdAt: true },
    }),
  ]);
  const poseta = new Map(posete.map((p) => [p.userId, p._max.createdAt]));

  return korisnici.map((k) => {
    const vidjen = poseta.get(k.id);
    return {
      id: k.id,
      pseudonim: k.pseudonim,
      avatar: k.avatar,
      status: statusUcesnika(k),
      mesto: k.podaci?.prikaziLokaciju === false ? null : k.location,
      poen: k.wallet?.balance ?? 0,
      dana: vidjen ? celihDana(vidjen, sada) : null,
      oglasa: k._count.listings,
    };
  });
}

/** Iste stepenice kao na profilu: danas, juče, pre N dana (do 6). */
function celihDana(vidjen: Date, sada: Date): number {
  const s = grubaStarost(vidjen, sada);
  return s.jedinica === "juce" ? 1 : s.n;
}
