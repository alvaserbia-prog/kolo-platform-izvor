/**
 * Tim Kola — ČISTA pravila, bez baze (Pravilnik o operativnom doprinosu Glava VIII,
 * čl. 26–31 i Prilog 1; set 5.2.4; Registar radnja br. 30; Politika čl. 30 st. 6–9).
 * Uvozi ga i pretraživač; servis je `src/lib/protokol/tim-kola.ts`, koji ova pravila
 * re-eksportuje (CLAUDE.md pravilo 9).
 *
 * 🔴 Granice koje drže ovaj modul (brana `__tests__/tim-kola-izvor.test.ts`):
 *  - volontiranje samo po sebi NE evidentira POEN (čl. 31): nema emisije, zapisa ni
 *    izmene stanja, nema kvote, sati ni težine sata;
 *  - posledica nedolaska je isključivo u KOLO sistemu, nije novčana i ne dira zapis u
 *    evidenciji Protokola (čl. 30 st. 3) — samo obaveštenje i zabrana prijave na termine
 *    tog odseka;
 *  - sektori su sektori ZAJEDNICE, ne organizacione jedinice Fondacije (čl. 26 st. 2);
 *    nazivi sektora i odseka nisu ovde nego u `messages` (namespace `timKola`), po kodu,
 *    i moraju biti isti kao u Prilogu 1 akta (brana to proverava).
 */
import { jeCuvar, jeDete, jePotvrdjen, jeVerifikovan, type StatusUcesnika } from "./status-ucesnika-pravila";

export type Provera = { ok: true } | { ok: false; razlog: string; status: 400 | 403 | 404 | 409 };

/**
 * Ko sme da obavlja poslove odseka (Prilog 1, čl. 28):
 *  - `U` — svaki punoletni učesnik (gost Kola, član Kola, čuvar Kola, osnivač);
 *  - `K` — član Kola, čuvar Kola ili osnivač;
 *  - `C` — čuvar Kola ili osnivač (u aktu „Č").
 */
export type Ko = "U" | "K" | "C";

export type Odsek = { kod: string; ko: Ko };
export type Sektor = { kod: string; odseci: readonly Odsek[] };

/** Šest sektora iz čl. 27 st. 1, redom, sa odsecima iz Priloga 1, redom. */
export const SEKTORI: readonly Sektor[] = [
  {
    kod: "PRAVILA_VOLONTERI_OPSTI",
    odseci: [
      { kod: "PRAVILA_AKTI", ko: "U" },
      { kod: "VOLONTERI", ko: "K" },
      { kod: "PROVERA_ZAPISA", ko: "C" },
      { kod: "MEDIJACIJA", ko: "K" },
      { kod: "OPSTI_POSLOVI_ARHIVA", ko: "U" },
    ],
  },
  {
    kod: "DONACIJE_POKROVITELJI_NABAVKE",
    odseci: [
      { kod: "DONATORI_POKROVITELJI", ko: "K" },
      { kod: "KOLEKTIVNE_NABAVKE", ko: "K" },
      { kod: "IZVESTAJI_DINARSKA_STRANA", ko: "U" },
    ],
  },
  {
    kod: "RAZMENA_PRACENJE",
    odseci: [
      { kod: "POVEZIVANJE_PONUDE_POTRAZNJE", ko: "U" },
      { kod: "PRACENJE_IZVESTAJI", ko: "U" },
      { kod: "PREDLOZI_TIM", ko: "K" },
    ],
  },
  {
    kod: "KOMUNIKACIJA_EDUKACIJA",
    odseci: [
      { kod: "DRUSTVENE_MREZE", ko: "U" },
      { kod: "MEDIJI", ko: "K" },
      { kod: "EDUKACIJA_GRADJANA", ko: "U" },
      { kod: "NAUKA_ISTRAZIVANJE", ko: "U" },
      { kod: "SARADNJA_SREDINE", ko: "K" },
    ],
  },
  {
    kod: "PLATFORMA_PODRSKA",
    odseci: [
      { kod: "RAZVOJ", ko: "U" },
      { kod: "DIZAJN_TEKSTOVI", ko: "U" },
      { kod: "PREVODI", ko: "U" },
      { kod: "KORISNICKA_PODRSKA", ko: "K" },
      { kod: "RED_NA_PLATFORMI", ko: "K" },
    ],
  },
  {
    kod: "LOKALNA_MREZA",
    odseci: [
      { kod: "LOKALNI_AKTIVISTI", ko: "U" },
      { kod: "KONTAKTI_ZAJEDNICA", ko: "K" },
      { kod: "GAZDINSTVA", ko: "U" },
      { kod: "ZADRUGE", ko: "K" },
      { kod: "FIRME_NA_TERENU", ko: "K" },
      { kod: "MESTA_PREDAJE", ko: "U" },
    ],
  },
] as const;

/** Svi odseci, redom iz Priloga 1. */
export const SVI_ODSECI: readonly Odsek[] = SEKTORI.flatMap((s) => s.odseci);

/** Odsek po kodu, ili `null` za nepoznat kod. */
export function nadjiOdsek(kod: unknown): Odsek | null {
  if (typeof kod !== "string") return null;
  return SVI_ODSECI.find((o) => o.kod === kod) ?? null;
}

/** Sektor kome odsek pripada. */
export function sektorOdseka(kod: string): Sektor | null {
  return SEKTORI.find((s) => s.odseci.some((o) => o.kod === kod)) ?? null;
}

/** Prijava na termin se povlači bez posledice najkasnije 24 sata pre početka (čl. 30 st. 1). */
export const ROK_POVLACENJA_SATI = 24;
/** Period u kome se broje nedolasci (čl. 30 st. 2 t. 2–3). */
export const PERIOD_NEDOLAZAKA_DANA = 90;
/** Zabrana prijave na termine odseka posle trećeg nedolaska u periodu (čl. 30 st. 2 t. 3). */
export const ZABRANA_DANA = 30;

const DAN_MS = 24 * 60 * 60 * 1000;
const SAT_MS = 60 * 60 * 1000;

/** Granice napomene uz otvaranje i zatvaranje odseka (odluka na koju se upis poziva). */
export const NAPOMENA_MIN = 5;
export const NAPOMENA_MAX = 500;
/** Granice opisa termina i broja mesta. */
export const OPIS_MIN = 5;
export const OPIS_MAX = 500;
export const MESTA_MAX = 500;

/**
 * Sme li lice sa ovim statusom da volontira u odseku oznake `ko` (čl. 28).
 * 🔴 Dete se proverava PRVO: dete ne volontira ni u jednom odseku. Kandidat Kola
 * (`KORISNIK`) nije učesnik, pa ne volontira.
 */
export function smeVolontirati(status: StatusUcesnika, ko: Ko): boolean {
  if (jeDete(status)) return false;
  if (ko === "C") return jeCuvar(status);
  if (ko === "K") return jePotvrdjen(status);
  return jeVerifikovan(status);
}

/**
 * Traži li odsek izjavu o poverljivosti pre prvog uvida (čl. 28 st. 4). Poslovi sa
 * uvidom u lične podatke drugih i poslovi koji traže poverenje zajednice su u odsecima
 * oznake K i Č (čl. 28 st. 2), pa izjavu daje svaki volonter tih odseka.
 */
export function trazePoverljivost(ko: Ko): boolean {
  return ko === "K" || ko === "C";
}

/** Posledica nedolaska (čl. 30 st. 2) — postepeno, po odseku. */
export type Posledica = "PODSETNIK" | "NADOKNADA" | "ZABRANA" | "TRAJNO";

export type StanjeNedolazaka = {
  /** Posledica svakog nedolaska, redom po vremenu. */
  posledice: { kada: Date; posledica: Posledica }[];
  /** Do kada traje zabrana od 30 dana (poslednja izrečena), ili `null`. */
  zabranaDo: Date | null;
  /** Trajno ne može da se prijavljuje na termine tog odseka (čl. 30 st. 2 t. 4). */
  trajno: boolean;
};

/**
 * Stanje posledica iz svih nedolazaka volontera u JEDNOM odseku (vreme nedolaska je
 * trenutak kad je zabeležen, inače početak termina). Lestvica (čl. 30 st. 2):
 *  1) prvi nedolazak u 90 dana — podsetnik;
 *  2) drugi u 90 dana — volonter nadoknađuje termin;
 *  3) treći u 90 dana — 30 dana ne može da se prijavljuje na termine tog odseka;
 *  4) ponavljanje: nedolazak posle izrečene zabrane — tokom nje ili u 90 dana od njenog
 *     isteka — trajno ne može da se prijavljuje na termine tog odseka.
 *
 * Posledica se izvodi iz zapisa prijava i ne čuva se zasebno; prijave se čuvaju dok
 * traje ugovor (Politika čl. 30 st. 8).
 */
export function stanjeNedolazaka(nedolasci: readonly Date[]): StanjeNedolazaka {
  const redom = [...nedolasci].map((d) => new Date(d)).sort((a, b) => a.getTime() - b.getTime());
  const posledice: StanjeNedolazaka["posledice"] = [];
  let zabrana: { od: Date; do: Date } | null = null;
  let trajno = false;

  for (let i = 0; i < redom.length; i++) {
    const t = redom[i];
    let p: Posledica;
    if (trajno) {
      p = "TRAJNO";
    } else if (
      zabrana &&
      t.getTime() >= zabrana.od.getTime() &&
      t.getTime() - zabrana.do.getTime() <= PERIOD_NEDOLAZAKA_DANA * DAN_MS
    ) {
      p = "TRAJNO";
      trajno = true;
    } else {
      const od = t.getTime() - PERIOD_NEDOLAZAKA_DANA * DAN_MS;
      const uPeriodu = redom.slice(0, i + 1).filter((d) => d.getTime() > od).length;
      if (uPeriodu >= 3) {
        p = "ZABRANA";
        zabrana = { od: t, do: new Date(t.getTime() + ZABRANA_DANA * DAN_MS) };
      } else {
        p = uPeriodu === 2 ? "NADOKNADA" : "PODSETNIK";
      }
    }
    posledice.push({ kada: t, posledica: p });
  }
  return { posledice, zabranaDo: zabrana?.do ?? null, trajno };
}

/**
 * Posledica NOVOG nedolaska u trenutku `sada`, uz ranije nedolaske u istom odseku.
 */
export function posledicaNedolaska(raniji: readonly Date[], sada: Date): Posledica {
  const pre = raniji.filter((d) => new Date(d).getTime() <= sada.getTime());
  return stanjeNedolazaka([...pre, sada]).posledice.at(-1)!.posledica;
}

/** Sme li volonter da povuče prijavu: najkasnije 24 sata pre početka (čl. 30 st. 1). */
export function smePovuciPrijavu(pocetak: Date, sada: Date): boolean {
  return sada.getTime() <= new Date(pocetak).getTime() - ROK_POVLACENJA_SATI * SAT_MS;
}

/** Dolazak se beleži tek kad je termin počeo. */
export function smeBeleziDolazak(pocetak: Date, sada: Date): boolean {
  return sada.getTime() >= new Date(pocetak).getTime();
}

export const PORUKA_NIJE_VOLONTER = "Na termine odseka se prijavljuju volonteri odseka čiji je ugovor o volontiranju zaključen.";
export const PORUKA_STATUS = "Tvoj status trenutno ne dozvoljava volontiranje u ovom odseku.";
export const PORUKA_ZABRANA = "Zbog nedolazaka trenutno ne možeš da se prijavljuješ na termine ovog odseka.";
export const PORUKA_TRAJNO = "Zbog ponovljenih nedolazaka ne možeš više da se prijavljuješ na termine ovog odseka.";
export const PORUKA_POCEO = "Termin je već počeo.";
export const PORUKA_OTKAZAN = "Termin je otkazan.";
export const PORUKA_POPUNJEN = "Termin je popunjen.";
export const PORUKA_ROK_POVLACENJA = `Prijava se povlači najkasnije ${ROK_POVLACENJA_SATI} sata pre početka termina.`;

/**
 * Sme li volonter da se prijavi na termin (čl. 30): mora biti aktivan volonter tog
 * odseka čiji status i dalje dozvoljava volontiranje u njemu, termin nije počeo ni
 * otkazan, ima mesta, i nema zabrane ni trajne posledice nedolaska.
 */
export function smePrijavitiNaTermin(u: {
  aktivanVolonterOdseka: boolean;
  smeStatusom: boolean;
  nedolasci: readonly Date[];
  pocetak: Date;
  otkazan: boolean;
  zauzeto: number;
  mesta: number;
  sada: Date;
}): Provera {
  if (!u.aktivanVolonterOdseka) return { ok: false, razlog: PORUKA_NIJE_VOLONTER, status: 403 };
  if (!u.smeStatusom) return { ok: false, razlog: PORUKA_STATUS, status: 403 };
  const s = stanjeNedolazaka(u.nedolasci);
  if (s.trajno) return { ok: false, razlog: PORUKA_TRAJNO, status: 403 };
  if (s.zabranaDo && u.sada.getTime() < s.zabranaDo.getTime()) return { ok: false, razlog: PORUKA_ZABRANA, status: 403 };
  if (u.otkazan) return { ok: false, razlog: PORUKA_OTKAZAN, status: 409 };
  if (u.sada.getTime() >= new Date(u.pocetak).getTime()) return { ok: false, razlog: PORUKA_POCEO, status: 409 };
  if (u.zauzeto >= u.mesta) return { ok: false, razlog: PORUKA_POPUNJEN, status: 409 };
  return { ok: true };
}

/** Tekst bez kontrolnih znakova, sa skraćenim razmacima. */
export function ocistiTekst(sirov: unknown): string {
  if (typeof sirov !== "string") return "";
  return sirov
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

/** Provera podataka termina koji pravi koordinator ili admin. */
export function proveriTermin(t: { pocetak: Date; kraj: Date; opis: string; mesta: number; sada: Date }): Provera {
  if (Number.isNaN(t.pocetak.getTime()) || Number.isNaN(t.kraj.getTime())) {
    return { ok: false, razlog: "Početak i kraj termina nisu ispravni.", status: 400 };
  }
  if (t.pocetak.getTime() <= t.sada.getTime()) return { ok: false, razlog: "Termin mora da počne u budućnosti.", status: 400 };
  if (t.kraj.getTime() <= t.pocetak.getTime()) return { ok: false, razlog: "Kraj termina mora biti posle početka.", status: 400 };
  const n = [...t.opis].length;
  if (n < OPIS_MIN || n > OPIS_MAX) {
    return { ok: false, razlog: `Opis termina ima od ${OPIS_MIN} do ${OPIS_MAX} znakova.`, status: 400 };
  }
  if (!Number.isInteger(t.mesta) || t.mesta < 1 || t.mesta > MESTA_MAX) {
    return { ok: false, razlog: `Broj mesta je ceo broj od 1 do ${MESTA_MAX}.`, status: 400 };
  }
  return { ok: true };
}

/** Napomena uz otvaranje i zatvaranje odseka je obavezna (poziva se na odluku UO). */
export function proveriNapomenu(napomena: string): Provera {
  const n = [...napomena].length;
  if (n < NAPOMENA_MIN || n > NAPOMENA_MAX) {
    return { ok: false, razlog: `Napomena (odluka na koju se upis poziva) ima od ${NAPOMENA_MIN} do ${NAPOMENA_MAX} znakova.`, status: 400 };
  }
  return { ok: true };
}

/**
 * Odsek je otvoren: ima trenutak otvaranja i nije zatvoren. Ponovno otvaranje upisuje
 * nov trenutak otvaranja i briše trenutak zatvaranja.
 */
export function jeOtvoren(o: { otvorenAt: Date | null; zatvorenAt: Date | null } | null | undefined): boolean {
  return Boolean(o?.otvorenAt) && !o?.zatvorenAt;
}
