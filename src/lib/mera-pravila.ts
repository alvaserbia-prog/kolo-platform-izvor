/**
 * Mera u kojoj čovek gleda POENE — čista pravila, bez baze (odluke vlasnika 31.12.2026;
 * `docs/mere-poena-2026-12-31.md`).
 *
 * POEN je jedan. U evidenciji je uvek ceo broj POENA, a mera je samo prikaz: 6.000 POENA je isto što i
 * 100 KM POENA i 50 € POENA. Nijedan zapis, poređenje ni zbir se ne vodi u meri.
 *
 * 🔴 To je mera, a ne kurs: odnos se ne menja, jer bi se ljudima preko noći promenilo prikazano stanje.
 * Odnos stoji na jednom mestu, u `VALUTA_DAVAOCA`.
 *
 * Funkcija za ispis vraća broj sa znakom („100 KM“), a reč POEN ili POENA ostaje u rečenici.
 */
import { VALUTA_DAVAOCA } from "./drzava-davaoca-pravila";
import { drzavaMesta } from "./drzava-pravila";
import { fmtBroj } from "./format";

export const MERE = ["POEN", "KM", "EUR"] as const;
export type Mera = (typeof MERE)[number];

/** Koliko POENA ima u jednoj jedinici mere. */
export const POENA_U_MERI: Record<Mera, number> = {
  POEN: 1,
  KM: VALUTA_DAVAOCA.BA.uDinarima,
  EUR: VALUTA_DAVAOCA.ME.uDinarima,
};

export const ZNAK_MERE: Record<Mera, string | null> = {
  POEN: null,
  KM: VALUTA_DAVAOCA.BA.oznaka,
  EUR: VALUTA_DAVAOCA.ME.oznaka,
};

export function jeMera(v: unknown): v is Mera {
  return typeof v === "string" && (MERE as readonly string[]).includes(v);
}

/** Srbija POEN, BiH KM POENA, sve ostale države € POENA. Nalog bez mesta gleda POEN. */
export function podrazumevanaMera(mesto: string | null | undefined): Mera {
  if (!mesto?.trim()) return "POEN";
  const drzava = drzavaMesta(mesto);
  return drzava === "RS" ? "POEN" : drzava === "BA" ? "KM" : "EUR";
}

/** Mera naloga: izabrana, a dok je čovek nije birao, po državi mesta. */
export function meraNaloga(u: { mera: string | null; location: string | null } | null | undefined): Mera {
  if (!u) return "POEN";
  return jeMera(u.mera) ? u.mera : podrazumevanaMera(u.location);
}

/** Broj u meri, na dve decimale. */
export function uMeri(poena: number, mera: Mera): number {
  return Math.round((poena / POENA_U_MERI[mera]) * 100) / 100;
}

/** Iznos iz mere u POENE. Uvek ceo broj, jer se samo on upisuje. */
export function izMere(vrednost: number, mera: Mera): number {
  return Math.round(vrednost * POENA_U_MERI[mera]);
}

/** Broj u meri bez znaka: ceo broj bez decimala, ostalo na dve. */
export function brojUMeri(poena: number, mera: Mera, locale: string): string {
  const v = uMeri(poena, mera);
  const decimala = Number.isInteger(v) ? 0 : 2;
  return fmtBroj(v, locale, { minimumFractionDigits: decimala, maximumFractionDigits: decimala });
}

/** Ispis iznosa: „6.000“, „100 KM“, „50 €“. Razmak je tvrd, da se znak ne odvoji od broja. */
export function prikazPoena(poena: number, mera: Mera, locale: string): string {
  const znak = ZNAK_MERE[mera];
  const broj = brojUMeri(poena, mera, locale);
  return znak ? `${broj}\u00a0${znak}` : broj;
}

/** Parametri za poruke sa oblikom reči (`common.poen_n`): broj po kome se bira oblik i gotov ispis. */
export function poenUzPrikaz(poena: number, mera: Mera, locale: string): { n: number; prikaz: string } {
  return { n: uMeri(poena, mera), prikaz: prikazPoena(poena, mera, locale) };
}

/**
 * Upisan iznos u meri → POENI kao tekst za formu. Zarez i tačka sa jednom ili dve cifre iza sebe su
 * decimale, a tačka sa tri cifre razdvaja hiljade, kao u `parsirajCenu`. Neispravan unos daje `null`.
 */
export function procitajUMeri(tekst: string, mera: Mera): number | null {
  let s = tekst.replace(/[\s\u00a0\u202f\u2009]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, "");
  // Zarez bez cifre iza sebe je broj koji se još kuca.
  s = s.replace(",", ".").replace(/\.$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return izMere(Number(s), mera);
}
