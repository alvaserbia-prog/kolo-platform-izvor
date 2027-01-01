// Cena oglasa na Pijaci ima tri varijante koje bira oglašivač:
//   FIKSNA  → jedan iznos (price)
//   RASPON  → od–do (price = donja granica, cenaDo = gornja granica)
//   DOGOVOR → bez iznosa, „po dogovoru" (price = cenaDo = null)
// Ovaj modul je čist (bez React/Prisma zavisnosti) — koristi se i na serveru i na klijentu.
import { brojUMeri, prikazPoena, uMeri, type Mera } from "./mera-pravila";

export type CenaTip = "FIKSNA" | "RASPON" | "DOGOVOR";

export const MAX_CENA = 1_000_000_000;

/**
 * Granica je tehnička granica zapisa, ne ocena iznosa: platforma iznose ne utvrđuje
 * i ne kontroliše (Uslovi čl. 21 st. 4), pa poruka kaže samo granicu (pravni čitač,
 * 29.11.2026; ranija poruka je ocenjivala iznos).
 */
export const MAX_CENA_TEKST = String(MAX_CENA).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const PORUKA_CENA_VELIKA = `Iznos može biti najviše ${MAX_CENA_TEKST}.`;

export interface CenaPolja {
  cenaTip: CenaTip | string;
  price: number | null;
  cenaDo: number | null;
}

// Glavni deo prikaza cene, u meri posmatrača (bez reči POEN). Za DOGOVOR vraća prosleđenu labelu.
export function formatCenaGlavni(
  c: CenaPolja,
  poDogovoruLabel: string,
  mera: Mera = "POEN",
  locale = "sr",
): string {
  if (c.cenaTip === "DOGOVOR" || c.price == null) return poDogovoruLabel;
  if (c.cenaTip === "RASPON" && c.cenaDo != null) {
    return `${brojUMeri(c.price, mera, locale)}–${prikazPoena(c.cenaDo, mera, locale)}`;
  }
  return prikazPoena(c.price, mera, locale);
}

/**
 * Broj po kome se bira oblik jedinice posle iznosa („1 POEN", „1.500 POENA"):
 * kod raspona gornji iznos, jer reč stoji posle njega (odluka vlasnika 05.12.2026).
 * Ide u `common.poen_jedinica`, pa oblik određuje prevod, ne kod.
 */
export function iznosZaJedinicu(c: CenaPolja, mera: Mera = "POEN"): number {
  return uMeri((c.cenaTip === "RASPON" && c.cenaDo != null ? c.cenaDo : c.price) ?? 0, mera);
}

// Da li uz cenu prikazati jedinicu (POEN). Za „po dogovoru" se ne prikazuje.
export function prikaziJedinicuCene(c: CenaPolja): boolean {
  return !(c.cenaTip === "DOGOVOR" || c.price == null);
}

/**
 * Zašto odbijen iznos nije prošao. Ekran po njemu bira prevod i polje koje
 * obeležava; server šalje `error` (srpski tekst, preveden kroz `greske`).
 */
export type CenaGreskaKod = "PRAZNO" | "DECIMALE" | "NEISPRAVNO" | "VELIKO" | "REDOSLED";

export interface CenaParseRezultat {
  ok: boolean;
  error?: string;
  /** Razlog odbijanja (samo kad `ok` nije tačno). */
  kod?: CenaGreskaKod;
  /** Polje koje treba ispraviti: donji/jedini iznos ili gornji iznos raspona. */
  polje?: "price" | "cenaDo";
  cenaTip: CenaTip;
  price: number | null;
  cenaDo: number | null;
}

/** Poruka kad je u iznosu decimala ili zarez — POEN je ceo broj. */
export const PORUKA_CENA_DECIMALE = "Iznos upiši kao ceo broj, bez decimala i zareza (npr. 1500).";

function greska(error: string, kod: CenaGreskaKod, polje: "price" | "cenaDo"): CenaParseRezultat {
  return { ok: false, error, kod, polje, cenaTip: "FIKSNA", price: null, cenaDo: null };
}

/**
 * Jedan iznos iz polja forme → ceo broj.
 *
 * 🔴 Tačka i razmak su RAZDVAJAČI HILJADA, ne decimale: „1.500" i „1 500" su 1500.
 * Ranije je `Math.floor(Number("1.500"))` davalo 1 — čovek je upisao hiljadu i po,
 * a oglas je izašao sa iznosom od jednog POEN-a. Tačka se prihvata samo u pravilnim
 * grupama od po tri cifre („1.500", „12.000.000"); „1.5" i „15.00" su decimale.
 * Zarez je u srpskom decimalni znak, pa iznos sa zarezom nije ceo broj.
 */
function parsirajIznos(
  raw: string | null | undefined,
): { ok: true; n: number } | { ok: false; kod: Exclude<CenaGreskaKod, "REDOSLED"> } {
  // Svaka vrsta razmaka, i tvrdi razmak koji telefon ubaci pri lepljenju.
  const s = String(raw ?? "").replace(/[\s\u00a0\u202f\u2009]/g, "");
  if (!s) return { ok: false, kod: "PRAZNO" };
  if (s.includes(",")) return { ok: false, kod: "DECIMALE" };
  let cifre = s;
  if (s.includes(".")) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return { ok: false, kod: /^\d*\.\d+$/.test(s) ? "DECIMALE" : "NEISPRAVNO" };
    cifre = s.replace(/\./g, "");
  }
  if (!/^\d+$/.test(cifre)) return { ok: false, kod: "NEISPRAVNO" };
  const n = Number(cifre);
  if (n <= 0) return { ok: false, kod: "NEISPRAVNO" };
  if (n > MAX_CENA) return { ok: false, kod: "VELIKO" };
  return { ok: true, n };
}

// Validira i normalizuje cenu iz forme (POST/PATCH). Vrednost se uvek svodi na
// ceo broj. `cenaTipRaw` koji nedostaje tretira se kao FIKSNA (kompatibilnost).
export function parsirajCenu(
  cenaTipRaw: string | null | undefined,
  priceRaw: string | null | undefined,
  cenaDoRaw: string | null | undefined,
): CenaParseRezultat {
  const tip = (cenaTipRaw ?? "FIKSNA").toUpperCase();

  if (tip === "DOGOVOR") {
    return { ok: true, cenaTip: "DOGOVOR", price: null, cenaDo: null };
  }

  if (tip === "RASPON") {
    const od = parsirajIznos(priceRaw);
    if (!od.ok)
      return greska(
        od.kod === "DECIMALE" ? PORUKA_CENA_DECIMALE
          : od.kod === "VELIKO" ? PORUKA_CENA_VELIKA
          : "Donji iznos mora biti pozitivan ceo broj.",
        od.kod,
        "price",
      );
    const doCena = parsirajIznos(cenaDoRaw);
    if (!doCena.ok)
      return greska(
        doCena.kod === "DECIMALE" ? PORUKA_CENA_DECIMALE
          : doCena.kod === "VELIKO" ? PORUKA_CENA_VELIKA
          : "Gornji iznos mora biti pozitivan ceo broj.",
        doCena.kod,
        "cenaDo",
      );
    if (doCena.n <= od.n)
      return greska("Gornji iznos mora biti veći od donjeg.", "REDOSLED", "cenaDo");
    return { ok: true, cenaTip: "RASPON", price: od.n, cenaDo: doCena.n };
  }

  // FIKSNA (default)
  const p = parsirajIznos(priceRaw);
  if (!p.ok)
    return greska(
      p.kod === "DECIMALE" ? PORUKA_CENA_DECIMALE
        : p.kod === "VELIKO" ? PORUKA_CENA_VELIKA
        : "Iznos mora biti pozitivan ceo broj.",
      p.kod,
      "price",
    );
  return { ok: true, cenaTip: "FIKSNA", price: p.n, cenaDo: null };
}
