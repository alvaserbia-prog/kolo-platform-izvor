// Zaseban modul (bez "use client") da bi server stranica mogla da uveze niz
// kao pravu vrednost — uvoz iz client fajla u produkcijskom SSR build-u daje
// client-reference proxy, pa SEKCIJE.includes puca (digest 3820555452).
// Spiskovi na dnu strane (krug 8, 20.12.2026). „nijedan" = svi sklopljeni. Stare adrese
// (`?sekcija=iznos`, `donacije`, `faza`) i dalje rade: vode na najbliži spisak ili na zatvoreno.
export const SEKCIJE = ["nijedan", "lokacije", "pregled", "transakcije", "pokrovitelji", "fondacija"] as const;
/** Stara imena sekcija → novo. */
export const STARE_SEKCIJE: Record<string, (typeof SEKCIJE)[number]> = {
  iznos: "transakcije", clanovi: "nijedan", donacije: "nijedan", faza: "nijedan",
};
export type Sekcija = (typeof SEKCIJE)[number];
