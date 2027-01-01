/**
 * Mera POENA na serveru: prekidač, mera prijavljenog i ispis iznosa (`mera-pravila.ts`).
 *
 * Prekidač `NA_PRODUKCIJI` je uključen 01.01.2027 (Pravilnik čl. 16 st. 6, set 5.6.2). Kad se isključi, na
 * ekolo.rs svi vide POEN, a na testu izbor jedinice ostaje.
 */
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { sesija } from "@/lib/sesija";
import { meraNaloga, poenUzPrikaz, prikazPoena, type Mera } from "@/lib/mera-pravila";

/** 🔴 Menja se samo na reč vlasnika. */
const NA_PRODUKCIJI = true;

export function meraUkljucena(): boolean {
  return NA_PRODUKCIJI || process.env.VERCEL_ENV !== "production";
}

/** Mera korisnika kome se piše (obaveštenje, mejl, push). */
export function meraPrimaoca(u: { mera: string | null; location: string | null } | null | undefined): Mera {
  return meraUkljucena() ? meraNaloga(u) : "POEN";
}

/** Mera prijavljenog posmatrača; posetilac bez naloga vidi POEN. Jednom po zahtevu. */
export const mojaMera = cache(async (): Promise<Mera> => {
  if (!meraUkljucena()) return "POEN";
  const s = await sesija();
  if (!s) return "POEN";
  return meraNaloga(await prisma.user.findUnique({ where: { id: s.user.id }, select: { mera: true, location: true } }));
});

/** Ispis iznosa u serverskoj komponenti; klijentska koristi `usePoen` (`components/Mera.tsx`). */
export async function dajPoen() {
  const [mera, locale] = await Promise.all([mojaMera(), getLocale()]);
  return {
    mera,
    poen: (n: number) => prikazPoena(n, mera, locale),
    poenN: (n: number) => poenUzPrikaz(n, mera, locale),
  };
}
