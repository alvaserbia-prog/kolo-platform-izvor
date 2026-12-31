/**
 * Spisak za poziv (Pravilnik o dokazu stvarnosti čl. 8–13;
 * Registar radnji obrade br. 24; set 4.8.3) — ČISTA pravila, bez Prisme.
 *
 * Korisnik koji ne poznaje nijednog člana Kola dolazi na spisak za poziv po jednom
 * od četiri osnova (čl. 8 st. 1): sam zatraži razgovor („Želim da me neko
 * nazove"), javna donacija od praga, novčano pokroviteljstvo po prijavi koju je
 * podneo, prijava gazdinstva kojom je nosilac (i van RPG, set 4.8.3). Član Kola ga
 * posle razgovora uvodi u Kolo (čl. 12 st. 2, čl. 4 st. 1). Na isti spisak dolazi i član bez
 * potvrde koji traži razgovor radi potvrde (čl. 16); taj red vide samo čuvari Kola,
 * a upisnik ZRNA je prvi (čl. 8 st. 4).
 *
 * 🔴 Dospeće na spisak NE potvrđuje stvarnost (čl. 12 st. 1). Potvrda uplatom i
 * izvodom iz registra (set 4.8.0) je ukinuta: donacija, pokroviteljstvo i
 * gazdinstvo korisnika samo NUDE spisak, a od spiska ne zavise ni oni ni doprinos
 * evidentiran po njima.
 *
 * 🔴 Prag je u DINARIMA i meri UPLATU, nikad POEN (zabrana dinarske kape na POEN
 * ostaje). Prag se čita odavde, ne prepisuje se u ekrane (pravilo 10).
 *
 * Bez Prisme: uvozi ga i pretraživač.
 */
import { sme, SVI_STATUSI, type StatusUcesnika } from "./status-ucesnika-pravila";

/** Najmanja pojedinačna javna donacija koja vodi na spisak (čl. 8 st. 1 t. 2). Ime ostaje (pravilo 12). */
export const PRAG_POTVRDE_UPLATOM_RSD = 5_000;

/**
 * Osnovi dospeća na spisak (čl. 8 st. 1) — iste vrednosti kao enum `OsnovSpiska` u
 * šemi. `POKROVITELJSTVO` je istorija: pokroviteljstvo od 25.12.2026 ne vodi na spisak, jer ga
 * daje samo ko je već u Kolu (odluka vlasnika 24.12.2026). `POTVRDA` je zahtev gosta Kola za razgovor radi potvrde (čl. 16 st. 2;
 * set 4.8.3); `GAZDINSTVO_RPG` od seta 4.8.3 znači svako gazdinstvo (ime ostaje).
 */
export const OSNOVI_SPISKA = ["ZAHTEV", "DONACIJA", "POKROVITELJSTVO", "GAZDINSTVO_RPG", "POTVRDA"] as const;
export type OsnovSpiska = (typeof OSNOVI_SPISKA)[number];

export function jeOsnovSpiska(x: unknown): x is OsnovSpiska {
  return typeof x === "string" && (OSNOVI_SPISKA as readonly string[]).includes(x);
}

/**
 * Na spisak dolazi samo KORISNIK (Uslovi čl. 14 st. 5; dokaz čl. 8; tabela dozvola
 * `ULAZ_NA_SPISAK`). Gost Kola je već uveden u Kolo i spisak ne vidi ni kao
 * pozvani.
 */
export function smeNaSpisak(status: string): boolean {
  return (SVI_STATUSI as readonly string[]).includes(status) && sme("ULAZ_NA_SPISAK", status as StatusUcesnika);
}

/**
 * Na spisak radi potvrde dolazi samo ČLAN BEZ POTVRDE (čl. 16 st. 2; tabela dozvola
 * `ZAHTEV_RADI_POTVRDE`), i to kad ispunjava uslove iz čl. 16 st. 1 (domensko).
 */
export function smeNaSpisakRadiPotvrde(status: string): boolean {
  return (SVI_STATUSI as readonly string[]).includes(status) && sme("ZAHTEV_RADI_POTVRDE", status as StatusUcesnika);
}

/**
 * Ko sme da vidi i otvori red na spisku (čl. 10 st. 1): zahtev radi potvrde samo čuvar
 * Kola (`POTVRDJUJE_TELEFONOM`), sve ostalo svaki član Kola.
 */
export function smeVidetiRed(osnov: OsnovSpiska, posmatrac: StatusUcesnika): boolean {
  return osnov === "POTVRDA" ? sme("POTVRDJUJE_TELEFONOM", posmatrac) : sme("VIDI_SPISAK_ZA_POZIV", posmatrac);
}

export type DonacijaZaSpisak = {
  /** Anonimna donacija ne vodi na spisak: po njoj se ništa ne pripisuje licu. */
  javno: boolean;
  /** Iznos JEDNE uplate — zbir više manjih ne ispunjava uslov. */
  iznosRsd: number;
  /** Ime uplatioca iz izvoda poklapa se sa imenom korisnika. */
  imeSePoklapa: boolean;
  /** Uplatilac ne stoji uz drugi nalog (mera C-1). */
  uplatilacJedinstven: boolean;
};

/** Da li javna donacija vodi korisnika na spisak (čl. 8 st. 1 t. 2, st. 3). */
export function donacijaVodiNaSpisak(u: DonacijaZaSpisak): boolean {
  return (
    u.javno &&
    u.imeSePoklapa &&
    u.uplatilacJedinstven &&
    u.iznosRsd >= PRAG_POTVRDE_UPLATOM_RSD
  );
}

/**
 * Uvođenje u Kolo bez koda (dokaz stvarnosti čl. 15 st. 4; set 5.5.3; odluka vlasnika
 * 31.12.2026): zahtev za razgovor ima dejstvo koda prema članu Kola koji je otvorio poziv,
 * ovoliko sati od otvaranja, ako je korisnik na to pristao pri slanju zahteva.
 */
export const UVODJENJE_POSLE_POZIVA_SATI = 24;

/** Otvaranja starija od ovog trenutka više ne daju uvođenje bez koda. */
export function pocetakRokaUvodjenja(sada: Date = new Date()): Date {
  return new Date(sada.getTime() - UVODJENJE_POSLE_POZIVA_SATI * 3_600_000);
}

/** Početak zapisa pristanka koji obuhvata i uvođenje posle razgovora. */
export const PRISTANAK_SA_UVODJENJEM = "Spisak za poziv i uvođenje u Kolo posle razgovora";

/**
 * Da li je korisnik pristao da ga član Kola uvede bez koda. Ko je na spisak došao pre
 * seta 5.5.3 nije pristao, pa za njega važi kod; zahtev radi potvrde ovo nikad ne nosi.
 */
export function pristaoNaUvodjenje(z: { osnov: OsnovSpiska; pristanakTekst: string }): boolean {
  return z.osnov !== "POTVRDA" && z.pristanakTekst.startsWith(PRISTANAK_SA_UVODJENJEM);
}
