/**
 * Dnevni limit programa podrške i operativnog doprinosa — formula iz razmene
 * (Pravilnik o operativnom doprinosu čl. 20, set 5.2.0; odluka vlasnika 29.11.2026,
 * `docs/sinteza-kolo-komoko/odgovori.md`, osmi krug: „formula izdavanja važi od
 * sledećeg seta“, umesto ranijih 10% ukupnog broja POEN-a).
 *
 *   dnevni limit = (R ÷ 30) × (A + N) ÷ (A′ + N′) × S
 *
 *   R  — zbir POEN-a u razmenama u poslednjih 30 obračunskih perioda
 *   A  — broj lica koja su u tih 30 perioda učestvovala u razmeni; A′ za prethodnih 30
 *   N  — živi ponuđači na kraju perioda (aktivan oglas kojim nude + razmena u 90
 *        perioda); N′ zabeležen na kraju prethodnih 30 perioda
 *   S  — sidro: 2 − O ÷ (20.000 × K), ograničeno na [0, 1]; O ukupan broj POEN-a na
 *        početku perioda, K broj učesnika
 *
 * Čista pravila, bez Prisme (pravilo 9); brojeve iz baze čita
 * `protokol/dnevni-limit.ts`. Ekrani tabelu ne prepisuju, nego čitaju odavde (pravilo 10).
 *
 * 🔴 Odluke vlasnika koje formula drži (ne vraćati bez naloga):
 *  - donje granice nema („kad je takva situacija, bolje nikakve isplate“): bez razmene
 *    limit je nula (čl. 20 st. 4);
 *  - promena limita iz dana u dan nije ograničena („nemoj me to više pitati“);
 *  - faktor rasta nema zaštitu na malim brojevima; lice koje i razmenjuje i nudi
 *    broji se dvaput; treći činilac (1 − U/M2) je izbačen.
 *
 * 🔴 Ovo nije pokazatelj sistema: `pokazatelji-pravila.ts` nema dejstvo i ne sme ga
 * uvoziti emisija. Formula je zasebno pravilo sa dejstvom, iz akta.
 */
import { MIN_POEN_RAZMENE } from "./razmena-brojac-pravila";

/** Broj obračunskih perioda iz kojih se računaju R i A (i, unazad, A′). */
export const PERIODA_RAZMENE = 30;

/** Živ ponuđač je razmenio bar jednom u ovoliko poslednjih obračunskih perioda. */
export const PERIODA_ZIVOG_PONUDJACA = 90;

/**
 * Sidro: broj POEN-a po učesniku do koga sidro ne koči (S = 1); na dvostrukom
 * iznosu limit je nula. 🔴 Operativni parametar koji menja UO odlukom (čl. 20 st. 5;
 * u Fazi 2 Gornje Kolo, čl. 3) — zato stoji ovde, imenovan.
 */
export const SIDRO_PO_UCESNIKU = 20_000;

/** Najmanji prepis koji je razmena (čl. 20 st. 2 t. 1) — isti prag kao brojač razmena. */
export { MIN_POEN_RAZMENE };

/** Brojevi iz kojih se limit računa (čl. 20 st. 2). Ovaj oblik se i beleži (st. 6). */
export type CiniociLimita = {
  /** R — zbir POEN-a u razmenama u poslednjih 30 perioda. */
  razmena: number;
  /** A — lica koja su u tih 30 perioda učestvovala u razmeni. */
  lica: number;
  /** A′ — isto za prethodnih 30 perioda. */
  licaPre: number;
  /** N — živi ponuđači na kraju perioda. */
  ponudjaci: number;
  /** N′ — živi ponuđači zabeleženi na kraju prethodnih 30 perioda. */
  ponudjaciPre: number;
  /** `false` kad N′ nije bio zabeležen, pa je N′ = N (čl. 20 st. 6). */
  ponudjaciPreZabelezeni: boolean;
  /** O — ukupan broj POEN-a evidentiranih na početku perioda. */
  opticaj: number;
  /** K — broj učesnika na kraju perioda. */
  ucesnici: number;
};

/** Faktor rasta (A + N) ÷ (A′ + N′); `null` kad je delilac nula (limit je tada nula). */
export function faktorRasta(c: Pick<CiniociLimita, "lica" | "ponudjaci" | "licaPre" | "ponudjaciPre">): number | null {
  const delilac = c.licaPre + c.ponudjaciPre;
  if (delilac <= 0) return null;
  return (c.lica + c.ponudjaci) / delilac;
}

/** Sidro S = 2 − O ÷ (20.000 × K), ograničeno na [0, 1]; bez učesnika S = 0. */
export function sidro(opticaj: number, ucesnici: number): number {
  if (ucesnici <= 0) return 0;
  const s = 2 - opticaj / (SIDRO_PO_UCESNIKU * ucesnici);
  return Math.min(1, Math.max(0, s));
}

/**
 * Dnevni limit u POEN-ima: ceo broj, naniže (čl. 20 st. 3), računat u celim
 * brojevima — da zaokruživanje ne zavisi od greške pokretnog zareza.
 *
 *   ⌊ R × (A + N) × min(Z, max(0, 2Z − O)) ÷ (30 × (A′ + N′) × Z) ⌋,  Z = 20.000 × K
 */
export function dnevniLimit(c: CiniociLimita): number {
  const delilac = c.licaPre + c.ponudjaciPre;
  if (delilac <= 0 || c.ucesnici <= 0 || c.razmena <= 0) return 0;
  const Z = BigInt(SIDRO_PO_UCESNIKU) * BigInt(c.ucesnici);
  const O = BigInt(Math.max(0, Math.trunc(c.opticaj)));
  // `BigInt(…)` umesto literala `2n`: tsconfig cilja ES2017.
  const nula = BigInt(0);
  const ostatak = BigInt(2) * Z - O;
  const sidroBrojilac = ostatak <= nula ? nula : ostatak < Z ? ostatak : Z;
  const brojilac = BigInt(Math.trunc(c.razmena)) * BigInt(c.lica + c.ponudjaci) * sidroBrojilac;
  const imenilac = BigInt(PERIODA_RAZMENE) * BigInt(delilac) * Z;
  return Number(brojilac / imenilac);
}

/** Čita zabeležene činioce (`DailyEmissionSummary.cinioci`); zatečeni redovi su `null`. */
export function procitajCinioce(v: unknown): CiniociLimita | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const brojevi = ["razmena", "lica", "licaPre", "ponudjaci", "ponudjaciPre", "opticaj", "ucesnici"] as const;
  for (const k of brojevi) if (typeof o[k] !== "number" || !Number.isFinite(o[k])) return null;
  return {
    razmena: o.razmena as number,
    lica: o.lica as number,
    licaPre: o.licaPre as number,
    ponudjaci: o.ponudjaci as number,
    ponudjaciPre: o.ponudjaciPre as number,
    ponudjaciPreZabelezeni: o.ponudjaciPreZabelezeni !== false,
    opticaj: o.opticaj as number,
    ucesnici: o.ucesnici as number,
  };
}
