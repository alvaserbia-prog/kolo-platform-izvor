/**
 * Pravila za korisnika (nalog koji niko nije ni uveo u Kolo ni potvrdio) — ČISTE
 * funkcije, bez baze. Osnov: Uslovi korišćenja čl. 14 st. 2;
 * Pravilnik o dokazu stvarnosti čl. 8–13 (set 4.8.2). Ime fajla ostaje iz seta 4.8.1.
 *
 * Korisnik učestvuje u razmeni: objavljuje ponudu i potražnju, prepisuje POEN i
 * piše u Pričaonici. Dve stvari su mu uže, i obe su ovde:
 *  - razgovor sme prvi da pokrene samo sa oglašivačem, povodom njegovog oglasa, i
 *    najviše `NOVIH_RAZGOVORA_DNEVNO` puta u danu (srpsko vreme);
 *  - ko ne poznaje nijednog člana Kola, javlja se kroz spisak za poziv („Želim da
 *    me neko nazove"); ime i broj telefona članovi Kola otvaraju jedan po jedan.
 *
 * Bez Prisme: uvozi ga i pretraživač.
 */
import { procitajDostupnost } from "./dostupnost-pravila";
import type { OsnovSpiska } from "./spisak-za-poziv-pravila";
import { procitajImePrezime } from "./identitet-pravila";

export type Provera = { ok: true } | { ok: false; razlog: string; status: 400 | 403 | 409 | 429 };

/** Najviše novih razgovora koje korisnik sme da pokrene u jednom danu. */
export const NOVIH_RAZGOVORA_DNEVNO = 3;

/**
 * Sme li korisnik da pokrene NOV razgovor.
 *
 * `povodOglasom` je istina samo kad je oglas zaista oglas druge strane — to
 * proverava ruta. Već postojeći razgovor se ne broji i ne zaustavlja: u njemu
 * korisnik ionako sme da odgovara.
 */
export function smeNovRazgovor(u: { povodOglasom: boolean; pokrenutihDanas: number }): Provera {
  if (!u.povodOglasom)
    return {
      ok: false,
      razlog: "Dok te niko ne uvede u Kolo, razgovor možeš da pokreneš sa oglašivačem, sa stranice njegovog oglasa.",
      status: 403,
    };
  if (u.pokrenutihDanas >= NOVIH_RAZGOVORA_DNEVNO)
    return {
      ok: false,
      razlog: `Dok te niko ne uvede u Kolo, možeš da pokreneš najviše ${NOVIH_RAZGOVORA_DNEVNO} nova razgovora dnevno. Već otvoreni razgovori ti ostaju.`,
      status: 429,
    };
  return { ok: true };
}

/**
 * Sme li korisnik da POKRENE razgovor (Uslovi čl. 14 st. 2). Jedan izvor istine za
 * rutu (`POST /api/poruke`) i za ekran oglasa, da dugme ne bi bilo strože od rute:
 * učesnik piše kome hoće, a korisnik koga niko nije uveo u Kolo po `smeNovRazgovor`.
 */
export function smePokrenutiRazgovor(
  verifikovan: boolean,
  novClan?: { povodOglasom: boolean; pokrenutihDanas: number },
): { ok: true } | { ok: false; razlog: string; status: 403 } {
  if (verifikovan) return { ok: true };
  const nov = smeNovRazgovor(novClan ?? { povodOglasom: false, pokrenutihDanas: 0 });
  return nov.ok ? { ok: true } : { ok: false, razlog: nov.razlog, status: 403 };
}

// ── Spisak za poziv („Želim da me neko nazove", dokaz stvarnosti čl. 8) ──────────────

/** Koliko dugo je poziv (ime i broj) otvoren jednom članu Kola (dokaz stvarnosti čl. 10 st. 2). */
export const BROJ_OTVOREN_MINUTA = 10;

/** Najduži opis „čime se baviš". */
export const MAX_OPIS_ZAHTEVA = 300;

/**
 * Broj telefona: cifre, razmaci, crtice, kose crte, zagrade i vodeći „+". Najmanje
 * šest cifara. Ne proverava se da li broj postoji — to se vidi kad se pozove.
 */
export function ispravanTelefon(t: string): boolean {
  const s = t.trim();
  if (!/^\+?[0-9 ()/-]+$/.test(s)) return false;
  const cifre = s.replace(/\D/g, "");
  return cifre.length >= 6 && cifre.length <= 15;
}

export type UnosZahteva = {
  /** Osnov dospeća na spisak (dokaz stvarnosti čl. 8 st. 1). Izostavljen = ZAHTEV. */
  osnov?: OsnovSpiska;
  /**
   * Ime i prezime (set 4.8.4, N4-M2): uslov za spisak za svaki osnov. Upisuje se u
   * evidenciju identiteta (Pravilnik čl. 31, izvor SPISAK_ZA_POZIV).
   */
  imePrezime: string;
  mesto: string | null;
  opis: string;
  dostupnost: string;
  telefon: string;
  pristanak: boolean;
};

/**
 * Sadržinska provera unosa pre upisa na spisak.
 *
 * Ime i prezime, mesto i broj telefona su obavezni za svaki osnov (set 4.8.4,
 * N4-M2; dokaz stvarnosti čl. 9, 13): čuvaju se uz nalog i porede sa drugim nalozima.
 * Opis i dostupnost su obavezni samo kad korisnik sam traži razgovor (osnov ZAHTEV —
 * dokaz stvarnosti čl. 8 st. 1 t. 1). Pristanak je obavezan uvek (čl. 9 st. 1).
 */
export function proveriZahtev(u: UnosZahteva): Provera {
  const zahtev = (u.osnov ?? "ZAHTEV") === "ZAHTEV";
  // Zahtev radi potvrde (dokaz čl. 16 st. 2): čuvar Kola treba da zna kada da zove.
  const radiPotvrde = u.osnov === "POTVRDA";
  if (!u.pristanak)
    return {
      ok: false,
      razlog: "Bez pristanka da član Kola vidi tvoje ime i broj telefona ne možeš na spisak.",
      status: 400,
    };
  if (!procitajImePrezime(u.imePrezime).ok) return { ok: false, razlog: "Upiši ime i prezime.", status: 400 };
  if (!u.mesto) return { ok: false, razlog: "Izaberi mesto iz spiska.", status: 400 };
  // „Reci nešto o sebi" je neobavezno (odluka vlasnika 20.12.2026, 165 i 167).
  if (u.opis.length > MAX_OPIS_ZAHTEVA)
    return { ok: false, razlog: `Opis može imati najviše ${MAX_OPIS_ZAHTEVA} znakova.`, status: 400 };
  if ((zahtev || radiPotvrde) && !u.dostupnost.trim())
    return { ok: false, razlog: "Ostavi bar jedno vreme i bar jedne dane.", status: 400 };
  // Samo izbor dugmićima (odluka vlasnika 29.12.2026); slobodan tekst se više ne prima.
  if (u.dostupnost.trim() && !procitajDostupnost(u.dostupnost.trim()))
    return { ok: false, razlog: "Ostavi bar jedno vreme i bar jedne dane.", status: 400 };
  if (!ispravanTelefon(u.telefon)) return { ok: false, razlog: "Upiši ispravan broj telefona.", status: 400 };
  return { ok: true };
}

/**
 * Da li je poziv trenutno otvoren nekome (zaključan za ostale).
 * Poziv je otvoren dok `otvorenDo` nije prošao.
 */
export function brojZakljucan(otvorenDo: Date | null, sada: Date = new Date()): boolean {
  return otvorenDo !== null && otvorenDo.getTime() > sada.getTime();
}

/** Do kada je poziv otvoren ako se otvori sada. */
export function otvorenDoOd(sada: Date = new Date()): Date {
  return new Date(sada.getTime() + BROJ_OTVOREN_MINUTA * 60_000);
}
