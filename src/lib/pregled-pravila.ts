/**
 * Admin → Pregled: poređenje poslednjih 7 dana sa prethodnih 7 i najslabiji korak puta
 * novog čoveka (odluka vlasnika 25.12.2026). Čista pravila, bez baze (pravilo 9); upiti su
 * u `src/app/api/admin/levak/route.ts`.
 */
import type { Glavni, GlavniBroj } from "@/lib/levak";

const NEDELJA_MS = 7 * 24 * 60 * 60 * 1000;

/** Manje naloga od ovoga ne daje pouzdan udeo, pa se najslabiji korak ne ističe. */
export const MIN_ZA_ZAKLJUCAK = 10;

export interface Poredjenje {
  /** Poslednjih 7 dana (7 puta 24 sata do sada). */
  sada: number;
  /** Prethodnih 7 dana. */
  pre: number;
}

/** Događaj; kad ima `kljuc`, u jednoj nedelji se isti ključ broji jednom. */
export interface Dogadjaj {
  kad: Date;
  kljuc?: string;
}

export function porediNedelje(dogadjaji: Dogadjaj[], sada: Date): Poredjenje {
  const granica = sada.getTime() - NEDELJA_MS;
  const pocetak = granica - NEDELJA_MS;
  const ove = new Set<string>();
  const prosle = new Set<string>();
  dogadjaji.forEach((d, i) => {
    const t = d.kad.getTime();
    const kljuc = d.kljuc ?? `#${i}`;
    if (t > granica && t <= sada.getTime()) ove.add(kljuc);
    else if (t > pocetak && t <= granica) prosle.add(kljuc);
  });
  return { sada: ove.size, pre: prosle.size };
}

/** Glavni broj sa najmanjim udelom, samo među onima koji imaju dovoljno naloga. */
export function najslabijiKorak(glavni: GlavniBroj[]): Glavni | null {
  let najgori: GlavniBroj | null = null;
  for (const g of glavni) {
    if (g.udeo === null || g.osnova < MIN_ZA_ZAKLJUCAK) continue;
    if (najgori === null || g.udeo < najgori.udeo!) najgori = g;
  }
  return najgori?.kljuc ?? null;
}

/**
 * Kome se prvo javiti: prvo oni koje čekaju nepročitane poruke (više poruka pre), pa ko je
 * skorije bio na sajtu, jer se lakše vraća. Ko nema nijednu zabeleženu posetu je poslednji.
 */
export function redZaJavljanje(
  a: { neprocitanih: number; poslednji: string | null },
  b: { neprocitanih: number; poslednji: string | null },
): number {
  return b.neprocitanih - a.neprocitanih || (b.poslednji ?? "").localeCompare(a.poslednji ?? "");
}
