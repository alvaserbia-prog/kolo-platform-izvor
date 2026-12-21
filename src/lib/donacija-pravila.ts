/**
 * Donacije i novčano pokroviteljstvo — ČISTE funkcije, bez Prisme.
 *
 * Zaseban fajl zato što ova pravila čita i ekran u pretraživaču. `protokol/donacija.ts`
 * ih re-eksportuje, pa server ima jedan ulaz.
 */

import { procitajImePrezime } from "@/lib/identitet-pravila";

/*
 * 🔴 Prag provere porekla sredstava je UKINUT (registar 2026-10, mera N2-M1;
 * odluka vlasnika 24.10.2026): identifikaciju uplatioca i proveru porekla
 * sprovodi banka, koja je obveznik, a svaka donacija ide preko banke. Ne vraćati
 * prag ni izjavu o poreklu u ugovor — brana `n2-pranje-novca-izvor.test.ts`.
 */

// Kapa na kartičnoj uplati i brzinska kočnica (mera M-11) prestale su setom 5.0.9:
// kartično plaćanje je uklonjeno (donacije čl. 4 st. 1).

/**
 * Normalizuje ime uplatioca u ključ za poređenje (mera C-1 uz R-01).
 *
 * Mala slova, bez dijakritike i interpunkcije, reči sortirane — pa se
 * „Petar Petrović", „PETROVIĆ PETAR" i „Petar  Petrovic" svode na isti ključ.
 * Sortiranje je bitno jer izvodi pišu ime i prezime u oba redosleda.
 *
 * Vraća `null` kad od imena ne ostane ništa upotrebljivo (kraće od tri znaka) —
 * tada se poređenje ne radi, umesto da se svi kratki unosi slože u isti ključ.
 */
export function normalizujUplatioca(ime: string | null | undefined): string | null {
  if (!ime) return null;
  const reci = ime
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  const kljuc = reci.join(" ");
  return kljuc.length >= 3 ? kljuc : null;
}

/**
 * 🔴 Za svaki dinar jedan POEN (Pravilnik o pokroviteljstvu i donacijama čl. 8 i čl. 22
 * st. 1; odluka vlasnika 18.12.2026 „donacije 1:1“): i za donaciju fizičkog lica i za
 * novčano pokroviteljstvo. Nivoa donacija i koeficijenta evidencije donacije više nema —
 * ni u obračunu ni kao oznaka (profil, liste, uz pokrovitelja). Broj POEN-a ne zavisi od
 * ranijih donacija ni od pravnog oblika. Koeficijent ostaje samo za hranu (donacije čl. 22
 * st. 4) i za obračunski koeficijent ZRNA — oni ne žive ovde.
 *
 * Istorija: do 18.12.2026 jedanaest nivoa sa koeficijentom od 1,00 do 2,00 (`RANG_TABELA`),
 * i za pokrovitelja nad njegovim kumulativom. Već evidentiran POEN se ne ispravlja (čl. 55
 * Pravilnika o KOLO sistemu); snimljeni `DonationRecord.level` zatečenih zapisa ostaje.
 */
export function poenZaIznos(rsd: number): number {
  if (!Number.isFinite(rsd) || rsd <= 0) return 0;
  return Math.round(rsd);
}

/**
 * Vrednost koja se od 18.12.2026 upisuje u kolone koje su nosile nivo
 * (`DonationRecord.level`, `PokroviteljBonusEmisija.nivo`). Kolone ostaju zbog zatečenih
 * zapisa (istorija se ne prepravlja, pravilo 6 i 11); nov zapis nosi 0 — „bez nivoa“, kao
 * što je i zapis na čekanju (IPS ruta) uvek nosio 0. Kod ih više ne čita.
 */
export const BEZ_NIVOA = 0;

/** Najmanji iznos prijave pokroviteljstva (čl. 19 st. 2) — ispod toga ugovor košta više. */
export const MINIMUM_PRIJAVE_POKROVITELJSTVA = 10_000;

/** Podaci o pokrovitelju i zastupniku iz prijave (čl. 16 st. 2 i čl. 19, set 4.7.5). */
export type PodaciPrijavePokroviteljstva = {
  naziv: string;
  pib: string;
  maticniBroj: string;
  adresaSedista: string;
  zastupnikImePrezime: string;
  zastupnikFunkcija: string;
};

const MAX_POLJE = 200;
const MAX_FUNKCIJA = 60;

/**
 * Provera podataka iz prijave pokroviteljstva. PIB ima devet cifara, matični broj
 * osam (pravno lice i preduzetnik). Ime zastupnika ide kroz isto pravilo kao
 * svako ime u evidenciji identiteta (`procitajImePrezime`), jer se tamo i upisuje.
 */
export function procitajPrijavuPokroviteljstva(
  b: Record<string, unknown>,
): { ok: true; podaci: PodaciPrijavePokroviteljstva } | { ok: false; razlog: string } {
  const tekst = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const naziv = tekst(b.naziv);
  const pib = tekst(b.pib).replace(/\s/g, "");
  const maticniBroj = tekst(b.maticniBroj).replace(/\s/g, "");
  const adresaSedista = tekst(b.adresaSedista);
  const zastupnikFunkcija = tekst(b.zastupnikFunkcija);

  if (!naziv || naziv.length > MAX_POLJE) return { ok: false, razlog: "Upiši naziv pravnog lica ili preduzetnika." };
  if (!/^\d{9}$/.test(pib)) return { ok: false, razlog: "PIB ima devet cifara." };
  if (!/^\d{8}$/.test(maticniBroj)) return { ok: false, razlog: "Matični broj ima osam cifara." };
  if (adresaSedista.length < 5 || adresaSedista.length > MAX_POLJE)
    return { ok: false, razlog: "Upiši adresu sedišta." };
  const ime = procitajImePrezime(b.zastupnikImePrezime);
  if (!ime.ok) return { ok: false, razlog: `Zastupnik: ${ime.razlog}` };
  if (zastupnikFunkcija.length < 2 || zastupnikFunkcija.length > MAX_FUNKCIJA)
    return { ok: false, razlog: "Upiši funkciju zastupnika (npr. direktor, preduzetnik)." };

  return {
    ok: true,
    podaci: { naziv, pib, maticniBroj, adresaSedista, zastupnikImePrezime: ime.imePrezime, zastupnikFunkcija },
  };
}

/**
 * Novčano pokroviteljstvo (donacije čl. 22 st. 1): za svaki dinar jedan POEN, kao i lična
 * donacija. Kumulativ pokrovitelja (firma po PIB-u, gazdinstvo po BPG-u) i dalje se vodi,
 * jer po njemu ide spisak pokrovitelja (čl. 21 st. 2, čl. 25), ali na broj POEN-a ne utiče.
 */
export function poenZaPokroviteljstvo(
  kumulativPokroviteljaRSD: number,
  rsdIznos: number,
): { poen: number; noviKumulativ: number } {
  const dosada = Number.isFinite(kumulativPokroviteljaRSD) && kumulativPokroviteljaRSD > 0 ? kumulativPokroviteljaRSD : 0;
  if (!Number.isFinite(rsdIznos) || rsdIznos <= 0) return { poen: 0, noviKumulativ: dosada };
  return { poen: poenZaIznos(rsdIznos), noviKumulativ: dosada + rsdIznos };
}

/**
 * POEN za novu donaciju (čl. 8): iznos donacije u dinarima, zaokružen `Math.round()`
 * (POEN je ceo broj). Kumulativ javnih donacija se i dalje vodi (`cumulativeRSD`), ali na
 * broj POEN-a ne utiče.
 */
export function izracunajPoenZaDonaciju(
  dosadaRSD: number,
  novaRSD: number
): { noviKumulativ: number; poen: number } {
  return { noviKumulativ: dosadaRSD + novaRSD, poen: poenZaIznos(novaRSD) };
}
