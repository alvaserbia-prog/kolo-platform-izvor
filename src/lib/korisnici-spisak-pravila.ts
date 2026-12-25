/**
 * Spisak korisnika (`/korisnici`) — čista pravila redosleda i filtera, bez Prisme
 * (odluka vlasnika 21.12.2026). Stranu vidi samo ko je u Kolu, a podatke bira server.
 *
 * 🔴 `mesto` je `null` samo kod naloga koji ga još nije upisao, a `vidjen` nosi samo grubo
 * vreme (`grubaStarost`; Politika čl. 9 st. 2). „Nedavno aktivni“ se ređaju po stvarnom
 * redosledu poslednje posete (odluka vlasnika 24.12.2026), ali server šalje samo redni broj
 * (`redPosete`), nikad tačan trenutak.
 */
import type { StatusUcesnika } from "./status-ucesnika-pravila";
import type { GrubaStarost } from "./profil-aktivnost-pravila";
import { normalizujLokaciju } from "./lokacija-kljuc";

export type KorisnikUSpisku = {
  id: string;
  pseudonim: string;
  avatar: string | null;
  status: StatusUcesnika;
  mesto: string | null;
  /** Udaljenost od mesta posmatrača; `null` kad se ne zna. */
  km: number | null;
  poen: number;
  razmena: number;
  vidjen: GrubaStarost | null;
  /** Redni broj po poslednjoj poseti, 1 = poslednji viđen; `null` bez zabeležene posete. */
  redPosete: number | null;
  imaOglas: boolean;
  createdAt: string;
};

export const REDOSLEDI = ["poen", "mesto", "blizu", "razmene", "aktivni", "novi"] as const;
export type Redosled = (typeof REDOSLEDI)[number];
/** Strana se otvara po POEN-ima (odluka vlasnika 21.12.2026). */
export const PODRAZUMEVAN_REDOSLED: Redosled = "poen";

export function redosledIz(v: string): Redosled {
  return (REDOSLEDI as readonly string[]).includes(v) ? (v as Redosled) : PODRAZUMEVAN_REDOSLED;
}

/** Redni broj svakog korisnika po poslednjoj poseti, od najskorije. */
export function redPoPoseti(posete: Map<string, Date>): Map<string, number> {
  return new Map([...posete].sort((a, b) => b[1].getTime() - a[1].getTime()).map(([id], i) => [id, i + 1]));
}

export type MestoUSpisku = { kljuc: string; naziv: string; broj: number };

/** Mesta sa brojem korisnika, od najbrojnijeg; naziv je najčešće napisan oblik. */
export function mestaUSpisku(spisak: { mesto: string | null }[]): MestoUSpisku[] {
  const po = new Map<string, Map<string, number>>();
  for (const { mesto } of spisak) {
    const kljuc = normalizujLokaciju(mesto);
    if (!kljuc) continue;
    const oblici = po.get(kljuc) ?? new Map<string, number>();
    const oblik = (mesto ?? "").trim().replace(/\s+/g, " ");
    oblici.set(oblik, (oblici.get(oblik) ?? 0) + 1);
    po.set(kljuc, oblici);
  }
  return [...po]
    .map(([kljuc, oblici]) => ({
      kljuc,
      naziv: [...oblici].sort((a, b) => b[1] - a[1])[0][0],
      broj: [...oblici.values()].reduce((s, n) => s + n, 0),
    }))
    .sort((a, b) => b.broj - a.broj || a.naziv.localeCompare(b.naziv, "sr-Latn-RS"));
}

/** Kod grupe „bez mesta” u adresi: prazan ključ se ne može zapisati u spisak otvorenih. */
export const BEZ_MESTA = "-";

export type GrupaMesta = { kljuc: string; naziv: string | null; korisnici: KorisnikUSpisku[] };

/** Već poređan spisak deli po mestima, istim redom; `naziv` je `null` za one bez mesta. */
export function grupisiPoMestu(poredjani: KorisnikUSpisku[]): GrupaMesta[] {
  const nazivi = new Map(mestaUSpisku(poredjani).map((m) => [m.kljuc, m.naziv]));
  const grupe = new Map<string, GrupaMesta>();
  for (const k of poredjani) {
    const kljuc = normalizujLokaciju(k.mesto) || BEZ_MESTA;
    const grupa = grupe.get(kljuc) ?? { kljuc, naziv: nazivi.get(kljuc) ?? null, korisnici: [] };
    grupa.korisnici.push(k);
    grupe.set(kljuc, grupa);
  }
  return [...grupe.values()];
}

export function filtriraj(
  spisak: KorisnikUSpisku[],
  { trazi = "", mesto = "", saOglasom = false }: { trazi?: string; mesto?: string; saOglasom?: boolean },
): KorisnikUSpisku[] {
  const q = trazi.trim().toLowerCase();
  return spisak.filter(
    (k) =>
      (!q || k.pseudonim.toLowerCase().includes(q)) &&
      (!mesto || normalizujLokaciju(k.mesto) === mesto) &&
      (!saOglasom || k.imaOglas),
  );
}

export function poredjaj(spisak: KorisnikUSpisku[], redosled: Redosled): KorisnikUSpisku[] {
  const poPoenu = (a: KorisnikUSpisku, b: KorisnikUSpisku) =>
    b.poen - a.poen || a.pseudonim.localeCompare(b.pseudonim, "sr-Latn-RS");
  const rangMesta =
    redosled === "mesto" ? new Map(mestaUSpisku(spisak).map((m, i) => [m.kljuc, i])) : new Map<string, number>();
  const mesto = (k: KorisnikUSpisku) => rangMesta.get(normalizujLokaciju(k.mesto)) ?? Number.MAX_SAFE_INTEGER;
  const poseta = (k: KorisnikUSpisku) => k.redPosete ?? Number.MAX_SAFE_INTEGER;
  const km = (k: KorisnikUSpisku) => k.km ?? Number.MAX_SAFE_INTEGER;

  const prvo: Record<Redosled, (a: KorisnikUSpisku, b: KorisnikUSpisku) => number> = {
    poen: () => 0,
    mesto: (a, b) => mesto(a) - mesto(b),
    blizu: (a, b) => km(a) - km(b),
    razmene: (a, b) => b.razmena - a.razmena,
    aktivni: (a, b) => poseta(a) - poseta(b),
    novi: (a, b) => b.createdAt.localeCompare(a.createdAt),
  };
  return [...spisak].sort((a, b) => prvo[redosled](a, b) || poPoenu(a, b));
}
