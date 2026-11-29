/**
 * Podsetnici za izlog Pijace (odluka vlasnika 29.11.2026; procena stanja istog dana:
 * od 34 oglašivača dolazilo je 12, a poruke novih korisnika ostajale su nepročitane).
 *
 *  - **Nepročitana poruka:** primalac dobija jedan podsetnik kad mu prva nepročitana
 *    poruka od istog pošiljaoca u razgovoru stoji 48–72 sata. Posao ide jednom dnevno,
 *    pa prozor od 24 sata svaku poruku obuhvati tačno jednom — bez nove kolone.
 *  - **Oglas koji možda ne važi:** oglašivaču sa živim oglasom koji nije bio na platformi
 *    30 dana ide jedno pitanje „Da li tvoji oglasi još važe?", i ne ponavlja se dok se ne
 *    vrati. 🔴 Oglas se NE gasi sam: Uslovi čl. 18 st. 4 dopuštaju Fondaciji da ukloni
 *    oglas samo kad krši pravila; oglašivač sam bira šta sklanja.
 *
 * Čisto pravilo, bez Prisme (CLAUDE.md pravilo 9).
 */
export const PORUKA_PODSETNIK_POSLE_SATI = 48;
export const PROZOR_SATI = 24;
export const OGLAS_NEAKTIVAN_DANA = 30;

const SAT_MS = 60 * 60 * 1000;

/** Poruke poslate u ovom prozoru dobijaju podsetnik ako su još nepročitane. */
export function prozorPorukeZaPodsetnik(sada: Date): { od: Date; do: Date } {
  const doTrenutka = new Date(sada.getTime() - PORUKA_PODSETNIK_POSLE_SATI * SAT_MS);
  const od = new Date(doTrenutka.getTime() - PROZOR_SATI * SAT_MS);
  return { od, do: doTrenutka };
}

/** Oglašivač koji poslednji put nije bio aktivan posle ovog trenutka dobija pitanje. */
export function granicaNeaktivnosti(sada: Date): Date {
  return new Date(sada.getTime() - OGLAS_NEAKTIVAN_DANA * 24 * SAT_MS);
}

/**
 * Da li oglašivaču ide pitanje: neaktivan duže od granice i pitanje mu nije poslato
 * posle poslednje aktivnosti (jedno pitanje po odsustvu).
 */
export function trebaPitanjeOOglasima(
  poslednjaAktivnost: Date | null,
  poslednjePitanje: Date | null,
  sada: Date,
): boolean {
  const granica = granicaNeaktivnosti(sada);
  if (poslednjaAktivnost && poslednjaAktivnost >= granica) return false;
  if (poslednjePitanje && (!poslednjaAktivnost || poslednjePitanje > poslednjaAktivnost)) return false;
  return true;
}
