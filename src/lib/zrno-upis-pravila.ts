/**
 * Čista pravila upisa ZRNA (Pravilnik čl. 22; Pravilnik o osnivačkom doprinosu čl. 9).
 * Bez Prisme — uvozi ih i ekran ZRNA; server ih dobija kroz `protokol/zrno.ts`.
 *
 * - ZRNO se upisuje od Faze 2 (čl. 22 st. 1, čl. 41), pod istim uslovima za sve
 *   učesnike, 🔴 uključujući osnivače: svojstvo početnog čuvara Kola (čl. 58) ne daje
 *   izuzeće ni upis u Fazi 1. Fazu 2 nosi jednosmerna oznaka `ZrnoKanal.isActive`,
 *   koju postavlja prelaz po pragu (`faza-sistema.ts`).
 * - U jednom obračunskom periodu učesnik na upis troši najviše deo evidentiranih
 *   POEN-a po tabeli stepena, od 0,1% do 1% (čl. 22 st. 4, odluke vlasnika
 *   01.01.2027). 🔴 Stepen samo raste: nosi ga `ZrnoKanal.promilUpisa`, a podiže ga
 *   samo `podigniStepenUpisaZrna()` (`faza-sistema.ts`). Ne računa se iz tekućeg stanja
 *   Protokola, jer upis ZRNA to stanje smanjuje. Tabelu ne menja ni Gornje Kolo ni
 *   Upravni odbor (čl. 45 st. 2 i 3).
 */

/** Tabela stepena (čl. 22 st. 4): od kog ukupnog broja POEN-a u sistemu važi koji deo zapisa, u promilima. */
export const STEPENI_UPISA_ZRNA: readonly { prag: number; promil: number }[] = [
  { prag: 1_000_000, promil: 1 },
  { prag: 2_000_000, promil: 2 },
  { prag: 4_000_000, promil: 3 },
  { prag: 8_000_000, promil: 4 },
  { prag: 12_000_000, promil: 5 },
  { prag: 18_000_000, promil: 6 },
  { prag: 24_000_000, promil: 7 },
  { prag: 32_000_000, promil: 8 },
  { prag: 40_000_000, promil: 9 },
  { prag: 50_000_000, promil: 10 },
];

/** Najviši stepen čiji je prag dostignut, u promilima; ispod prvog praga (Faza 1) prvi stepen. */
export function promilZaUkupnoPoena(ukupnoPoen: number): number {
  let promil = STEPENI_UPISA_ZRNA[0].promil;
  for (const s of STEPENI_UPISA_ZRNA) if (ukupnoPoen >= s.prag) promil = s.promil;
  return promil;
}

/** Važeći stepen, iz reda `ZrnoKanal`; dok reda nema, prvi stepen. */
export function vazeciPromilUpisa(kanal: { promilUpisa: number } | null | undefined): number {
  return kanal?.promilUpisa ?? STEPENI_UPISA_ZRNA[0].promil;
}

/** Stepen kao procenat za ekran, zapisan po jeziku čitaoca („0,1“). */
export function procenatUpisaZaPrikaz(promil: number, jezik: string): string {
  return (promil / 10).toLocaleString(jezik, { maximumFractionDigits: 1 });
}

/** Najviše POEN-a za upis ZRNA u jednom obračunskom periodu (čl. 22 st. 4); celobrojno, bez greške pokretnog zareza. */
export function najviseZaUpisZrna(evidentiranoPoen: number, promil: number): number {
  return Math.floor((Math.max(0, evidentiranoPoen) * promil) / 1000);
}

/**
 * Upis ZRNA je otvoren samo u Fazi 2 (čl. 22 st. 1) — za svakoga, i za osnivača.
 * Proverava se i pri podnošenju zahteva i pri izvršenju u ponoć.
 */
export function upisZrnaOtvoren(kanal: { isActive: boolean } | null | undefined): boolean {
  return kanal?.isActive === true;
}
