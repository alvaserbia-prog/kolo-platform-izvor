/**
 * Šta se otvara ispod kartica na `/sistem` — čista pravila redosleda, bez Prisme (odluka
 * vlasnika 23.12.2026: svaka kartica se dodiruje i otvara svoj spisak ispod svog reda).
 *
 * Četiri kartice o ljudima (U Kolu, Aktivni, Čuvari, Aktivni oglasi) čitaju ISTI spisak, koji
 * server šalje samo onome ko je u Kolu (Uslovi čl. 16 st. 4), pa se ovde samo bira i ređa.
 */
import { jeCuvar, jeVerifikovan, type StatusUcesnika } from "./status-ucesnika-pravila";
import { normalizujLokaciju } from "./lokacija-kljuc";
import { mestaUSpisku } from "./korisnici-spisak-pravila";

/** Koliko redova stiže po učitavanju (odluka vlasnika 23.12.2026). */
export const PO_UCITAVANJU = 50;
/** Kartice „Razmene" i „Razmenjeno POENA": poslednjih toliko razmena. */
export const RAZMENA_NA_KARTICI = 10;

export type CovekNaKartici = {
  id: string;
  pseudonim: string;
  avatar: string | null;
  status: StatusUcesnika;
  /** `null` samo kod naloga koji mesto još nije upisao. */
  mesto: string | null;
  poen: number;
  /**
   * Pre koliko dana je poslednji put bio tu, 0–6; `null` ako je bilo ranije ili nikad.
   * 🔴 Samo ceo broj dana — tačan trenutak ne izlazi sa servera (Politika čl. 9 st. 2).
   */
  dana: number | null;
  /** Broj aktivnih oglasa. */
  oglasa: number;
};

const poPoenu = (a: CovekNaKartici, b: CovekNaKartici) =>
  b.poen - a.poen || a.pseudonim.localeCompare(b.pseudonim, "sr-Latn-RS");

/** „U Kolu": svi koji su u Kolu, po POEN-ima. */
export const uKolu = (ljudi: CovekNaKartici[]) => ljudi.filter((c) => jeVerifikovan(c.status)).sort(poPoenu);

/**
 * „Čuvari Kola": čuvari i osnivači po mestu, da se vidi ko je čuvar u kom kraju (odluka
 * vlasnika 23.12.2026). Prvo mesto sa najviše čuvara, na kraju oni bez upisanog mesta; u
 * istom mestu po POEN-ima.
 */
export function cuvariKola(ljudi: CovekNaKartici[]): CovekNaKartici[] {
  const cuvari = ljudi.filter((c) => jeCuvar(c.status));
  const rang = new Map(mestaUSpisku(cuvari).map((m, i) => [m.kljuc, i]));
  const mesto = (c: CovekNaKartici) => rang.get(normalizujLokaciju(c.mesto)) ?? rang.size;
  return cuvari.sort((a, b) => mesto(a) - mesto(b) || poPoenu(a, b));
}

/** „Aktivni oglasi": ljudi po broju aktivnih oglasa, izjednačeni po POEN-ima. */
export const poBrojuOglasa = (ljudi: CovekNaKartici[]) =>
  ljudi.filter((c) => c.oglasa > 0).sort((a, b) => b.oglasa - a.oglasa || poPoenu(a, b));

/**
 * „Aktivni u poslednjih 7 dana": danas, juče, prekjuče, pa ostali dani do sedmog. U istom
 * danu se ređa po POEN-ima, nikad po trenutku posete.
 */
export const aktivniPoDanima = (ljudi: CovekNaKartici[]) =>
  ljudi.filter((c) => c.dana !== null).sort((a, b) => a.dana! - b.dana! || poPoenu(a, b));

export type MestoNaRangListi = { kljuc: string; naziv: string; ukupno: number; uKolu: number };

/**
 * „Mesta": po broju registrovanih naloga, pa po broju onih u Kolu (odluka vlasnika
 * 25.10.2026; isti redosled kao na `/zadruge`). Prikazuju se sva, i ona sa jednim nalogom.
 */
export function rangMesta(nalozi: { location: string | null; verified: boolean }[]): MestoNaRangListi[] {
  const verifikovani = new Map<string, number>();
  for (const n of nalozi) {
    const kljuc = normalizujLokaciju(n.location);
    if (kljuc && n.verified) verifikovani.set(kljuc, (verifikovani.get(kljuc) ?? 0) + 1);
  }
  return mestaUSpisku(nalozi.map((n) => ({ mesto: n.location })))
    .map((m) => ({ kljuc: m.kljuc, naziv: m.naziv, ukupno: m.broj, uKolu: verifikovani.get(m.kljuc) ?? 0 }))
    .sort((a, b) => b.ukupno - a.ukupno || b.uKolu - a.uKolu || a.naziv.localeCompare(b.naziv, "sr-Latn-RS"));
}
