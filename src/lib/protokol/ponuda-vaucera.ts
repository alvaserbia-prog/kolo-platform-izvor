import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Koji su ugovori u ponudi vaučera — jedan uslov za spisak (`GET /api/vauceri`) i za broj na
 * tabu Pijace, da tab ne kaže jedno a spisak drugo. `ja` je `null` za neprijavljenog.
 *
 * Obrisan upis: prestaje ponuda vaučera (donacije čl. 18 st. 4). Podnosilac i korisnik koji
 * vodi upis ne vide vaučere svog pokrovitelja kao dostupne (donacije čl. 36).
 */
export function uslovPonudeVaucera(ja: string | null, sada: Date = new Date()): Prisma.UgovorDobraWhereInput {
  return {
    status: "POTPISAN",
    ...(ja ? { podnosilacId: { not: ja } } : {}),
    vaziDo: { gt: sada },
    vauceri: { some: { status: "SLOBODAN" } },
    OR: [{ upisId: null }, { upis: { obrisanAt: null, ...(ja ? { vlasnikUserId: { not: ja } } : {}) } }],
  };
}

/**
 * Ugovori u ponudi čiji je davalac upis koji vodi ovaj korisnik — za profil (zahtev vlasnika
 * 26.12.2026). Ko vodi vaučere određuje se kao u `smePotvrditiVaucer`: korisnik koji vodi upis,
 * a za ranije ugovore bez upisa podnosilac.
 */
export function uslovVauceraKorisnika(korisnikId: string): Prisma.UgovorDobraWhereInput {
  return {
    AND: [
      uslovPonudeVaucera(null),
      { OR: [{ upis: { vlasnikUserId: korisnikId } }, { upisId: null, podnosilacId: korisnikId }] },
    ],
  };
}

/** Broj slobodnih vaučera u ponudi (zbir „preostalo" sa spiska). */
export function brojVauceraUPonudi(ja: string | null): Promise<number> {
  return prisma.vaucer.count({ where: { status: "SLOBODAN", ugovor: uslovPonudeVaucera(ja) } });
}
