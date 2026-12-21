/**
 * Pozivnica — čista pravila (dokaz stvarnosti čl. 15 st. 4; stavke 444–468;
 * zapis `docs/novi-koncept-sajta/pozivnica-2026-12-21.md`). Bez Prisme: uvozi ih i
 * pretraživač (pravilo 9).
 *
 * Ko je u Kolu (gost, član, čuvar Kola, osnivač) šalje poznaniku svoj link. Pozvani
 * otvara nalog preko njega i kaže „Poznajemo se"; tek tada ga pozivalac vidi i, ako ga
 * lično zna, upisuje verifikaciju istim servisom kao posle unetog koda. 🔴 Ništa nije
 * automatski: bez pristanka pozvanog i izjave pozivaoca upisa nema.
 */
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";

/** Posle koliko dana pozivalac dobija jedan podsetnik (stavka 452). */
export const PODSETNIK_POSLE_DANA = 3;

/** Dužina ličnog koda linka (slova i cifre bez onih koji se mešaju). */
export const DUZINA_KODA = 10;
const ZNAKOVI = "abcdefghjkmnpqrstuvwxyz23456789";

/** Kolačić kojim kod pozivnice preživi otvaranje naloga, Google prijavu i prijavu. */
export const KOLACIC_POZIVNICE = "kolo_pozivnica";
/** Koliko dana kolačić važi. */
export const KOLACIC_DANA = 30;

/** Pravi kod od nasumičnih bajtova (izvor slučajnosti daje pozivalac). */
export function kodIzBajtova(bajtovi: Uint8Array): string {
  let kod = "";
  for (let i = 0; i < DUZINA_KODA; i++) kod += ZNAKOVI[bajtovi[i] % ZNAKOVI.length];
  return kod;
}

/** Da li tekst izgleda kao kod pozivnice (pre upita u bazu). */
export function jeIspravanKod(kod: unknown): kod is string {
  return typeof kod === "string" && kod.length === DUZINA_KODA && [...kod].every((z) => ZNAKOVI.includes(z));
}

/** Pozivnicu šalje svako ko je u Kolu (stavka 445); kandidat Kola je ne šalje. */
export function smeDaPozove(status: StatusUcesnika | null): boolean {
  return status === "CLAN_BEZ_POTVRDE" || status === "CLAN_KOLA" || status === "CUVAR_KOLA" || status === "OSNIVAC";
}

/** Pozivnicu prima samo kandidat Kola (stavka 464). */
export function smeDaPrimi(status: StatusUcesnika | null): boolean {
  return status === "KORISNIK";
}

/** Da li je pozivaocu vreme za jedini podsetnik (stavka 452). */
export function trebaPodsetnik(
  p: { poznajemoSeAt: Date | null; podsetnikAt: Date | null },
  sada: Date,
): boolean {
  if (!p.poznajemoSeAt || p.podsetnikAt) return false;
  return sada.getTime() - p.poznajemoSeAt.getTime() >= PODSETNIK_POSLE_DANA * 24 * 60 * 60 * 1000;
}

/** Stanje pozivnice kako ga vidi pozvani. */
export type StanjePozvanog =
  | { stanje: "NEMA" }
  | { stanje: "NEVAZI" }
  | { stanje: "CEKA_ODGOVOR"; pseudonim: string }
  | { stanje: "CEKA_POZIVAOCA"; pseudonim: string };
