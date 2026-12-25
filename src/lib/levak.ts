/**
 * Levak — put novog čoveka od otvaranja naloga do toga da sam uvodi druge.
 *
 * Model je isti kao na ekranu novog korisnika (29.11.2026): Nalog → Prvi oglas →
 * Upoznavanje → U Kolu, pa dalje razgovor, razmena i umnožavanje.
 *
 * Grupa je TALAS: ljudi koji su otvorili nalog u izabranom periodu (od–do). Talasi
 * se porede jedan sa drugim (`docs/merenje-stanja.md`, „Merenje prvih koraka“).
 *
 * 🔴 U levku su SAMO radnje samog čoveka. Ono što radi Fondacija (odobrenje prvog
 * oglasa, poziv sa spiska) se ne meri: Fondacija svoj deo uvek uradi, pa bi taj
 * korak samo ponavljao prethodni (odluka vlasnika 29.11.2026).
 *
 * 🔴 Korak se broji kao „da li je čovek to IKAD uradio“, nezavisno od prethodnih.
 * Zato donji broj ume da bude veći od gornjeg: ko ima poznanika ulazi u Kolo bez
 * zahteva za poziv, a ko samo uzima razmenjuje bez sopstvene ponude. To nije
 * greška; zato se svaki korak iskazuje kao udeo SVIH iz talasa (`udeo`), a uslovni
 * prelazi („od onih koji su objavili ponudu, koliko je razmenilo“) idu posebno.
 *
 * Sve funkcije ovde su čiste (bez baze), da bi se mogle testirati. Upiti su u
 * `src/app/api/admin/levak/route.ts`.
 */

/**
 * Poslednji ekran vodiča kroz vreme. Vodič od 21.12.2026. ima dva ekrana (ranije tri),
 * pa je levak posle te objave pokazivao nulu. `od` je trenutak objave na ekolo.rs.
 * 🔴 Kad se promeni broj ekrana u `dobrodosli/page.tsx`, ovde ide NOV red (test čuva).
 */
export const KRAJ_VODICA: ReadonlyArray<{ ekran: number; od: Date | null }> = [
  { ekran: 3, od: null },
  { ekran: 2, od: new Date("2026-12-21T16:31:00Z") },
];

/** Glavni niz koraka, redom kojim ih čovek obično prolazi. */
export const KORACI = [
  "otvorili_nalog",
  "prosli_vodic",
  "otvorili_formu",
  "objavili_ponudu",
  "u_kolu",
  "razgovor_sa_odgovorom",
  "prva_razmena",
  "druga_razmena",
  "potvrdjeni",
  "uveli_druge",
] as const;

/** Grana „Upoznavanje“: ulazak u Kolo preko spiska ili preko poznanika. */
export const GRANA = [
  "otvorili_stranicu_poziva",
  "poslali_zahtev",
  "u_kolu_preko_spiska",
  "u_kolu_preko_poznanika",
] as const;

export type Korak = (typeof KORACI)[number] | (typeof GRANA)[number];

/** Uslovni prelazi: od onih koji su uradili `od`, koliko je uradilo i `do`. */
export const PRELAZI: ReadonlyArray<readonly [Korak, Korak]> = [
  ["objavili_ponudu", "prva_razmena"],
  ["razgovor_sa_odgovorom", "prva_razmena"],
  ["prva_razmena", "druga_razmena"],
  ["poslali_zahtev", "u_kolu_preko_spiska"],
  ["u_kolu", "uveli_druge"],
];

/** Medijane: broj dana između dva koraka, samo za one koji su uradili oba. */
export const VREMENA: ReadonlyArray<readonly [Korak, Korak]> = [
  ["otvorili_nalog", "objavili_ponudu"],
  ["poslali_zahtev", "u_kolu_preko_spiska"],
  ["otvorili_nalog", "u_kolu"],
  ["otvorili_nalog", "prva_razmena"],
];

export type PutUKolo = "spisak" | "poznanik";

export interface KorisnikRed {
  id: string;
  createdAt: Date;
  /** Prijava preko Google-a (ostalo je imejl). */
  google: boolean;
  /** Nalog je ugašen ili isključen. */
  ugasen: boolean;
  /** Raspoloživ POEN danas veći od nule. */
  imaPoen: boolean;
  /** Postoji aktivna ponuda DRUGOG oglašivača u mestu ovog čoveka (null = mesto nije upisano). */
  ponudaUMestu: boolean | null;
}

export interface LevakUlaz {
  korisnici: KorisnikRed[];
  /** userId → kad je čovek uradio korak (prvi put). Korak koga nema u mapi nije urađen. */
  datumi: Partial<Record<Exclude<Korak, "otvorili_nalog">, Map<string, Date>>>;
}

export interface LevakKorak {
  korak: Korak;
  broj: number;
  /** Udeo svih iz talasa, 0–100 (null kad je talas prazan). */
  udeo: number | null;
}

export interface LevakPrelaz {
  od: Korak;
  do: Korak;
  /** Koliko ih je uradilo `od`. */
  osnova: number;
  /** Od njih, koliko je uradilo i `do`. */
  broj: number;
  udeo: number | null;
}

export interface LevakVreme {
  od: Korak;
  do: Korak;
  /** Medijana dana, na jednu decimalu (null kad nema nikoga sa oba koraka). */
  medijanaDana: number | null;
  broj: number;
}

export interface LevakTalas {
  koraci: LevakKorak[];
  grana: LevakKorak[];
  prelazi: LevakPrelaz[];
  vremena: LevakVreme[];
  /** Iz talasa: Google naspram imejla, ugašeni nalozi i kočnice za razmenu. */
  google: number;
  ugaseni: number;
  bezPoena: number;
  saMestom: number;
  bezPonudeUMestu: number;
}

const DAN_MS = 24 * 60 * 60 * 1000;

// ── Glavni brojevi: isti rok za svakoga ────────────────────────────────────

/**
 * Radnja i rok u danima od otvaranja naloga. Računaju se samo nalozi kojima je rok
 * ISTEKAO, i samo ono što su uradili u roku: inače nalog od juče obara udeo, a stari
 * nalog ima više vremena, pa se talasi ne mogu porediti (odluka vlasnika 25.12.2026).
 */
export const GLAVNI = [
  { kljuc: "ponuda", dana: 7 },
  { kljuc: "povratak", dana: 7 },
  { kljuc: "u_kolu", dana: 30 },
  { kljuc: "razmena", dana: 30 },
] as const;

export type Glavni = (typeof GLAVNI)[number]["kljuc"];

export interface GlavniBroj {
  kljuc: Glavni;
  dana: number;
  /** Nalozi kojima je rok istekao. */
  osnova: number;
  /** Od njih, koliko je radnju uradilo u roku. */
  broj: number;
  /** null dok nijednom nalogu nije istekao rok. */
  udeo: number | null;
}

export interface GlavniUlaz {
  datumi: Record<Glavni, Map<string, Date>>;
  sada: Date;
  /** Početak dnevnika aktivnosti: povratak ranijih naloga se ne zna, pa ne ulaze u osnovu. */
  dnevnikOd: Date | null;
}

export function glavniBrojevi(ljudi: { id: string; createdAt: Date }[], ulaz: GlavniUlaz): GlavniBroj[] {
  return GLAVNI.map(({ kljuc, dana }) => {
    const rok = (k: { createdAt: Date }) => k.createdAt.getTime() + dana * DAN_MS;
    const zreli = ljudi.filter(
      (k) =>
        rok(k) <= ulaz.sada.getTime() &&
        (kljuc !== "povratak" || (ulaz.dnevnikOd !== null && k.createdAt >= ulaz.dnevnikOd)),
    );
    const broj = zreli.filter((k) => {
      const kad = ulaz.datumi[kljuc].get(k.id);
      return kad !== undefined && kad.getTime() <= rok(k);
    }).length;
    return { kljuc, dana, osnova: zreli.length, broj, udeo: udeo(broj, zreli.length) };
  });
}

export interface LevakNedelja {
  /** Ponedeljak te nedelje, YYYY-MM-DD. */
  nedelja: string;
  nalozi: number;
  glavni: GlavniBroj[];
}

/** Talasi po nedelji otvaranja naloga, najnoviji prvi. `danNaloga` daje srpski kalendarski dan. */
export function poNedeljama(
  ljudi: { id: string; createdAt: Date }[],
  ulaz: GlavniUlaz,
  danNaloga: (d: Date) => Date,
): LevakNedelja[] {
  const grupe = new Map<string, { id: string; createdAt: Date }[]>();
  for (const k of ljudi) {
    const d = danNaloga(k.createdAt);
    const ponedeljak = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAN_MS).toISOString().slice(0, 10);
    const niz = grupe.get(ponedeljak);
    if (niz) niz.push(k);
    else grupe.set(ponedeljak, [k]);
  }
  return [...grupe]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([nedelja, niz]) => ({ nedelja, nalozi: niz.length, glavni: glavniBrojevi(niz, ulaz) }));
}

function udeo(broj: number, osnova: number): number | null {
  return osnova === 0 ? null : Math.round((broj / osnova) * 100);
}

/** Medijana, na jednu decimalu. Na talasima od 20–30 ljudi prosek vara. */
export function medijana(vrednosti: number[]): number | null {
  if (vrednosti.length === 0) return null;
  const s = [...vrednosti].sort((a, b) => a - b);
  const sredina = Math.floor(s.length / 2);
  const m = s.length % 2 === 1 ? s[sredina] : (s[sredina - 1] + s[sredina]) / 2;
  return Math.round(m * 10) / 10;
}

function datumKoraka(ulaz: LevakUlaz, k: KorisnikRed, korak: Korak): Date | undefined {
  if (korak === "otvorili_nalog") return k.createdAt;
  return ulaz.datumi[korak]?.get(k.id);
}

/** Ljudi iz talasa: otvorili nalog u [od, do). */
export function izdvojiTalas<T extends { createdAt: Date }>(korisnici: T[], od: Date, doIskljucivo: Date): T[] {
  return korisnici.filter((k) => k.createdAt >= od && k.createdAt < doIskljucivo);
}

/** Levak jednog talasa. `ulaz.korisnici` su već samo ljudi iz talasa. */
export function izracunajLevak(ulaz: LevakUlaz): LevakTalas {
  const ljudi = ulaz.korisnici;
  const n = ljudi.length;
  const uradili = (korak: Korak) => ljudi.filter((k) => datumKoraka(ulaz, k, korak) !== undefined);
  const red = (korak: Korak): LevakKorak => {
    const broj = uradili(korak).length;
    return { korak, broj, udeo: udeo(broj, n) };
  };

  const prelazi = PRELAZI.map(([od, doK]) => {
    const osnova = uradili(od);
    const broj = osnova.filter((k) => datumKoraka(ulaz, k, doK) !== undefined).length;
    return { od, do: doK, osnova: osnova.length, broj, udeo: udeo(broj, osnova.length) };
  });

  const vremena = VREMENA.map(([od, doK]) => {
    const dani: number[] = [];
    for (const k of ljudi) {
      const a = datumKoraka(ulaz, k, od);
      const b = datumKoraka(ulaz, k, doK);
      // Negativan razmak (podaci upisani unazad) ne ulazi u medijanu.
      if (a && b && b.getTime() >= a.getTime()) dani.push((b.getTime() - a.getTime()) / DAN_MS);
    }
    return { od, do: doK, medijanaDana: medijana(dani), broj: dani.length };
  });

  const saMestom = ljudi.filter((k) => k.ponudaUMestu !== null);
  return {
    koraci: KORACI.map(red),
    grana: GRANA.map(red),
    prelazi,
    vremena,
    google: ljudi.filter((k) => k.google).length,
    ugaseni: ljudi.filter((k) => k.ugasen).length,
    bezPoena: ljudi.filter((k) => !k.imaPoen).length,
    saMestom: saMestom.length,
    bezPonudeUMestu: saMestom.filter((k) => k.ponudaUMestu === false).length,
  };
}

// ── Razgovori i razmene: izvođenje datuma koraka iz sirovih redova ─────────

export interface PorukaRed {
  konverzacijaId: string;
  posiljacId: string;
  createdAt: Date;
  procitana: boolean;
}

export interface KonverzacijaRed {
  id: string;
  user1Id: string;
  user2Id: string;
  createdAt: Date;
}

/**
 * Za svakog čoveka: kad je prvi put imao razgovor sa odgovorom — razgovor u kome
 * su OBE strane napisale bar po jednu poruku. Datum je prva poruka druge strane
 * koja je pisala (trenutak kad je razgovor postao dvosmeran).
 */
export function razgovoriSaOdgovorom(konverzacije: KonverzacijaRed[], poruke: PorukaRed[]): Map<string, Date> {
  const prvaPoKonv = new Map<string, Map<string, Date>>();
  for (const p of poruke) {
    let m = prvaPoKonv.get(p.konverzacijaId);
    if (!m) prvaPoKonv.set(p.konverzacijaId, (m = new Map()));
    const bilo = m.get(p.posiljacId);
    if (!bilo || p.createdAt < bilo) m.set(p.posiljacId, p.createdAt);
  }
  const rez = new Map<string, Date>();
  for (const k of konverzacije) {
    const m = prvaPoKonv.get(k.id);
    const a = m?.get(k.user1Id);
    const b = m?.get(k.user2Id);
    if (!a || !b) continue;
    const kad = a > b ? a : b;
    for (const id of [k.user1Id, k.user2Id]) {
      const bilo = rez.get(id);
      if (!bilo || kad < bilo) rez.set(id, kad);
    }
  }
  return rez;
}

/** Iz datuma razmena po čoveku: prva i druga razmena. */
export function prvaIDrugaRazmena(razmene: { a: string; b: string; createdAt: Date }[]) {
  const po = new Map<string, Date[]>();
  for (const r of razmene) {
    for (const id of [r.a, r.b]) {
      const niz = po.get(id);
      if (niz) niz.push(r.createdAt);
      else po.set(id, [r.createdAt]);
    }
  }
  const prva = new Map<string, Date>();
  const druga = new Map<string, Date>();
  for (const [id, niz] of po) {
    niz.sort((x, y) => x.getTime() - y.getTime());
    prva.set(id, niz[0]);
    if (niz.length > 1) druga.set(id, niz[1]);
  }
  return { prva, druga };
}

// ── Druga strana: odgovaraju li oni kojima se piše ─────────────────────────

export interface DrugaStranaPoruke {
  /** Razgovori započeti u periodu. */
  zapoceti: number;
  /** Prva poruka je pročitana. */
  procitani: number;
  /** Druga strana je odgovorila u 72 časa. */
  odgovor72h: number;
  /** Druga strana nije odgovorila ni do danas. */
  bezOdgovora: number;
}

export const SATI_ZA_ODGOVOR = 72;

/**
 * Razgovori započeti u [od, do): da li je prva poruka pročitana i da li je druga
 * strana odgovorila. Razgovor bez ijedne poruke (stari, pre izmene od 29.11.2026)
 * se ne broji — u njemu nema šta da se pročita.
 */
export function drugaStranaPoruke(
  konverzacije: KonverzacijaRed[],
  poruke: PorukaRed[],
  od: Date,
  doIskljucivo: Date,
): DrugaStranaPoruke {
  const poKonv = new Map<string, PorukaRed[]>();
  for (const p of poruke) {
    const niz = poKonv.get(p.konverzacijaId);
    if (niz) niz.push(p);
    else poKonv.set(p.konverzacijaId, [p]);
  }
  const rez: DrugaStranaPoruke = { zapoceti: 0, procitani: 0, odgovor72h: 0, bezOdgovora: 0 };
  for (const k of konverzacije) {
    const niz = (poKonv.get(k.id) ?? []).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    if (niz.length === 0) continue;
    const prva = niz[0];
    if (prva.createdAt < od || prva.createdAt >= doIskljucivo) continue;
    rez.zapoceti++;
    if (prva.procitana) rez.procitani++;
    const odgovor = niz.find((p) => p.posiljacId !== prva.posiljacId);
    if (!odgovor) rez.bezOdgovora++;
    else if (odgovor.createdAt.getTime() - prva.createdAt.getTime() <= SATI_ZA_ODGOVOR * 60 * 60 * 1000)
      rez.odgovor72h++;
  }
  return rez;
}

/** Poređenje mesta bez razlike u velikim slovima i razmacima. */
export function kljucMesta(m: string | null | undefined): string {
  return (m ?? "").trim().toLocaleLowerCase("sr");
}
