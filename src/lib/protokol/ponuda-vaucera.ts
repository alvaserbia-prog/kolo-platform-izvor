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

/** Broj slobodnih vaučera u ponudi (zbir „preostalo" sa spiska). */
export function brojVauceraUPonudi(ja: string | null): Promise<number> {
  return prisma.vaucer.count({ where: { status: "SLOBODAN", ugovor: uslovPonudeVaucera(ja) } });
}
