/**
 * Dva zbirna brojača pozivnice (odluka vlasnika 23.12.2026): koliko puta je pritisnuto
 * „Pozovi u Kolo" i koliko puta je link otvoren. 🔴 Samo broj po danu — nikad ko je
 * pritisnuo, čiji je link, ko ga je otvorio ni kome je poslat. Čita ih samo Admin → Levak.
 * Brana `pozivnica-izvor.test.ts`.
 */
import { prisma } from "@/lib/prisma";
import { beogradskiDan } from "@/lib/protokol/obracunski-dan";

export type BrojacPozivnice = "pritisnuto" | "otvoreno";

/** Uvećava današnji zbir za jedan (dan po srpskom vremenu). */
export async function uvecajBrojacPozivnice(sta: BrojacPozivnice): Promise<void> {
  const dan = beogradskiDan();
  await prisma.pozivnicaBrojDan.upsert({
    where: { dan },
    create: { dan, [sta]: 1 },
    update: { [sta]: { increment: 1 } },
  });
}

/** Zbir za period (oba dana uključena) i prvi dan od kog se uopšte broji. */
export async function zbirBrojacaPozivnice(odDan: Date, doDan: Date) {
  const [zbir, prvi] = await Promise.all([
    prisma.pozivnicaBrojDan.aggregate({
      where: { dan: { gte: odDan, lte: doDan } },
      _sum: { pritisnuto: true, otvoreno: true },
    }),
    prisma.pozivnicaBrojDan.findFirst({ orderBy: { dan: "asc" }, select: { dan: true } }),
  ]);
  return {
    pritisnuto: zbir._sum.pritisnuto ?? 0,
    otvoreno: zbir._sum.otvoreno ?? 0,
    brojiSeOd: prvi?.dan.toISOString() ?? null,
  };
}
