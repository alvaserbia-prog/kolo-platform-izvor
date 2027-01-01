/**
 * Država davaoca vaučera (pokroviteljstvo dobrima) — čista pravila, bez Prisme.
 *
 * Davalac je firma, preduzetnik ili gazdinstvo upisano u registar u Srbiji, Bosni i
 * Hercegovini, Crnoj Gori, Hrvatskoj ili Sloveniji (odluke vlasnika 23. i 24.12.2026 i 01.01.2027). Od države zavise samo tri
 * stvari: koji broj iz registra upisuje, u kojoj valuti navodi cenu iz cenovnika i da li mu
 * je otvoreno pokroviteljstvo u novcu i partnerstvo (samo Srbija).
 */
import type { DrzavaSaSifarnikom } from "@/lib/drzava-pravila";

export type DrzavaDavaoca = DrzavaSaSifarnikom;
export const DRZAVE_DAVAOCA: readonly DrzavaDavaoca[] = ["RS", "BA", "ME", "HR", "SI"];

export function jeDrzavaDavaoca(v: unknown): v is DrzavaDavaoca {
  return typeof v === "string" && (DRZAVE_DAVAOCA as readonly string[]).includes(v);
}

/** Zatečen upis nema državu: svi su iz Srbije. */
export function drzavaDavaoca(v: string | null | undefined): DrzavaDavaoca {
  return jeDrzavaDavaoca(v) ? v : "RS";
}

export type Valuta = { kod: "RSD" | "BAM" | "EUR"; oznaka: string; uDinarima: number };

/**
 * 🔴 STALAN odnos, ne dnevni kurs (odluka vlasnika 23.12.2026): 1 KM = 60 dinara, 1 € = 120
 * dinara. Služi samo da se vrednost ugovora iskaže u dinarima; niko ne plaća. Odnos se
 * snima u ugovor, pa njegova izmena ne dira zaključene ugovore.
 */
export const VALUTA_DAVAOCA: Record<DrzavaDavaoca, Valuta> = {
  RS: { kod: "RSD", oznaka: "RSD", uDinarima: 1 },
  BA: { kod: "BAM", oznaka: "KM", uDinarima: 60 },
  ME: { kod: "EUR", oznaka: "€", uDinarima: 120 },
  HR: { kod: "EUR", oznaka: "€", uDinarima: 120 },
  SI: { kod: "EUR", oznaka: "€", uDinarima: 120 },
};

/** Iznos u dinarima, na dve decimale. */
export function uDinare(iznos: number, v: Valuta): number {
  return Math.round(iznos * v.uDinarima * 100) / 100;
}

/**
 * Identifikacioni broj firme van Srbije, umesto matičnog broja i PIB-a: BiH — JIB, 13
 * cifara; Crna Gora — PIB, 8 cifara. 🔴 Crnogorski preduzetnik ume da ima i broj od 13
 * cifara, ali to je lični matični broj, pa se ne prima. Hrvatska — OIB, 11 cifara, a za
 * preduzetnika matični broj obrta (`CIFARA_BROJA_OBRTA`), jer je OIB obrta lični broj vlasnika.
 * Slovenija — matični broj iz Poslovnog registra (AJPES), 10 cifara, i za firmu i za preduzetnika; 🔴 poreski
 * broj (8 cifara) se ne prima, jer je kod preduzetnika lični broj.
 */
export const CIFARA_BROJA_FIRME: Record<Exclude<DrzavaDavaoca, "RS">, number> = { BA: 13, ME: 8, HR: 11, SI: 10 };

/** Matični broj obrta u Hrvatskoj: 8 cifara, prva je uvek 9. */
export const CIFARA_BROJA_OBRTA = 8;

/** Kako se taj broj zove; prikazuje se umesto matičnog broja i PIB-a. */
const OZNAKA_BROJA_FIRME: Record<Exclude<DrzavaDavaoca, "RS">, string> = { BA: "JIB", ME: "PIB", HR: "OIB", SI: "matični broj" };

export function oznakaBrojaFirme(drzava: Exclude<DrzavaDavaoca, "RS">, broj: string | null | undefined): string {
  return drzava === "HR" && broj?.length === CIFARA_BROJA_OBRTA ? "matični broj obrta" : OZNAKA_BROJA_FIRME[drzava];
}

/** U Hrvatskoj se OIB firme i matični broj obrta razlikuju po dužini, jer se pravni oblik ne pita. */
export function ocistiBrojFirme(v: unknown, drzava: Exclude<DrzavaDavaoca, "RS">): string | null {
  const s = typeof v === "string" ? v.replace(/\s/g, "") : "";
  if (drzava === "HR" && /^9\d{7}$/.test(s)) return s;
  return new RegExp(`^\\d{${CIFARA_BROJA_FIRME[drzava]}}$`).test(s) ? s : null;
}

/**
 * Broj gazdinstva iz registra van Srbije. Registri BiH (po entitetima), Crne Gore, Hrvatske i Slovenije nemaju
 * zajednički oblik broja, pa se traži samo da liči na broj iz registra; tačnost utvrđuje
 * Fondacija kad za to postoji razlog (donacije čl. 16 st. 4).
 */
export function ocistiBrojGazdinstvaVanSrbije(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, "").toUpperCase() : "";
  return /^(?=.*\d)[A-Z0-9/-]{4,20}$/.test(s) ? s : null;
}

export const PORUKA_SAMO_DOBRA_VAN_SRBIJE =
  "Pokrovitelj van Srbije za sada daje samo vaučere za robu i usluge. Pokroviteljstvo u novcu i partnerstvo još nisu otvoreni.";
