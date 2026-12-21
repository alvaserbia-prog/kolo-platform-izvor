/**
 * Delovi sistema koji još nisu počeli — čista pravila (odluka vlasnika 19–20.12.2026, K1 i K3:
 * „sakriti“; zapis `docs/novi-koncept-sajta/unutrasnjost-urednik-2026-12-19.md`, Z1). Bez Prisme:
 * uvozi ih i pretraživač.
 *
 * Deo koji nije počeo izlazi iz menija, njegova strana ispisuje jednu rečenicu sa vezom na
 * „Put Kola“ (strana „KOLO u brojkama“), a radnju kojom se u deo stupa odbija server
 * (`proveriDaJeDeoPoceo`, `protokol/pocetak-delova.ts`). Ništa se ne briše: ko u delu već ima
 * zapise, do njih dolazi sa profila ili sa ekrana POEN, a povlačenje, otkazivanje i prava iz
 * Politike privatnosti rade kao i do sada. Admin panel radi i u ovim delovima (celina „Još nije
 * počelo“), da Fondacija može da pripremi deo pre nego što ga otvori.
 *
 * Tim Kola, Nadzor, vaučeri i pokroviteljstvo u dobrima rade. Pokroviteljstvo u novcu i
 * partnerstvo idu uz donacije.
 *
 * 🔴 Deo se otvara brisanjem reda iz `DELOVI_KOJI_NISU_POCELI`, na reč vlasnika. Ovaj spisak je
 * odvojen od `ZATVORENO_ZA_DRZAVU` (`drzava-pravila.ts`): ono važi za lica van Srbije i otvara
 * se odlukom iz čl. 53 st. 4, a ovo važi za sve. Brana `pocetak-delova-izvor.test.ts`.
 */

export const DELOVI_KOJI_NISU_POCELI = [
  "ZADACI",
  "PROGRAMI",
  "NABAVKE",
  "DONACIJE",
  "ZADRUGE",
  "ZRNO",
  "GORNJE_KOLO",
] as const;

export type DeoKojiNijePoceo = (typeof DELOVI_KOJI_NISU_POCELI)[number];

/** Strane svakog dela. Po njima meni izostavlja stavku, a strana ispisuje rečenicu. */
export const STRANICE_NEPOCETOG_DELA: Record<DeoKojiNijePoceo, readonly string[]> = {
  ZADACI: ["/doprinos-oglasi"],
  PROGRAMI: ["/programi"],
  NABAVKE: ["/nabavke"],
  DONACIJE: ["/doniraj", "/donacije"],
  ZADRUGE: ["/zadruge"],
  ZRNO: ["/zrno"],
  GORNJE_KOLO: ["/glasanje"],
};

/** ZRNO i Gornje Kolo se uključuju kad ukupan zapisan doprinos dostigne prag (Put Kola, treća stanica). */
export const UKLJUCUJE_SE_NA_PRAGU: readonly DeoKojiNijePoceo[] = ["ZRNO", "GORNJE_KOLO"];

/** Veza „Put Kola →“: blok na strani „KOLO u brojkama“. */
export const PUT_KOLA_HREF = "/sistem#put-kola";

/** Da li je deo počeo. */
export function deoJePoceo(deo: DeoKojiNijePoceo): boolean {
  return !DELOVI_KOJI_NISU_POCELI.includes(deo);
}

/** Deo koji nije počeo, kome pripada strana; `null` za sve ostale. */
export function nepocetDeoStranice(putanja: string): DeoKojiNijePoceo | null {
  for (const deo of DELOVI_KOJI_NISU_POCELI) {
    if (STRANICE_NEPOCETOG_DELA[deo].some((s) => putanja === s || putanja.startsWith(`${s}/`))) return deo;
  }
  return null;
}

/** Sve strane delova koji nisu počeli — za meni. */
export function straneNepocetihDelova(): Set<string> {
  return new Set(DELOVI_KOJI_NISU_POCELI.flatMap((d) => STRANICE_NEPOCETOG_DELA[d]));
}

/** Poruka servera kad neko pokuša radnju u delu koji nije počeo. */
export const PORUKA_DEO_NIJE_POCEO = "Ovaj deo Kola još nije počeo.";
