/**
 * Dnevni iznosi socijalnih programa (Pravilnik o programima podrške) — čista
 * pravila, bez Prisme (pravilo 9). Čita ih obračun (`protokol/programi.ts`) i
 * ekran Programi, pa opis programa ne može da se razide sa obračunom (pravilo 10).
 */

/** Podrška majkama: osnovica po detetu, umanjenje po godini uzrasta, trajanje. */
export const MAJKE_OSNOVICA = 2000;
export const MAJKE_UMANJENJE_PO_GODINI = 100;
export const MAJKE_TRAJANJE_GODINA = 20;

/** Podrška starijima: osnovica od navršenih godina, plus iznos po godini preko toga. */
export const STARIJI_OSNOVICA = 1000;
export const STARIJI_PO_GODINI = 100;
export const STARIJI_OD_GODINA = 50;

/** Posebna podrška i Podrška studentima (interno `SKOLOVANJE`): stalan dnevni iznos. */
export const POSEBNA_PODRSKA_DNEVNO = 2000;
export const SKOLOVANJE_DNEVNO = 2000;

/**
 * Zajednički dnevni limit programa podrške i operativnog doprinosa (programi
 * čl. 10 st. 1; operativni čl. 20) od seta 5.2.0 se računa po formuli iz razmene —
 * pravila su u `dnevni-limit-pravila.ts`. 🔴 Raniji udeo od 10% ukupnog broja POEN-a
 * (`DNEVNI_LIMIT_UDEO`) je ukinut i ne vraća se (brana `dnevni-limit-izvor.test.ts`).
 */

/**
 * Opticaj na početku obračunskog perioda (O u operativni čl. 20 st. 2 t. 4), izveden iz
 * današnjeg stanja Protokola tako što se poništi svako kretanje Protokola od
 * početka perioda: ulaz u Protokol je stanje podigao, izlaz ga je spustio.
 *
 * Protokol je u minusu (zero-sum), pa je opticaj apsolutna vrednost tog stanja.
 */
export function opticajNaPocetkuPerioda(args: {
  stanjeProtokolaSada: number;
  ulazUProtokolOdPocetka: number;
  izlazIzProtokolaOdPocetka: number;
}): number {
  const stanjeNaPocetku =
    args.stanjeProtokolaSada - args.ulazUProtokolOdPocetka + args.izlazIzProtokolaOdPocetka;
  return Math.abs(stanjeNaPocetku);
}
