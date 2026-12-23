// Zaseban modul (bez "use client") da bi server stranica mogla da uveze niz
// kao pravu vrednost — uvoz iz client fajla u produkcijskom SSR build-u daje
// client-reference proxy, pa SEKCIJE.includes puca (digest 3820555452).
// Jedna sekcija = jedna kartica (odluka vlasnika 23.12.2026); „nijedan" = sve zatvorene.
export const SEKCIJE = [
  "nijedan",
  "u-kolu", "aktivni", "cuvari", "lokacije",
  "oglasi", "transakcije", "razmenjeno", "pregled",
  "gazdinstva", "firme", "vauceri", "fondacija",
] as const;
export type Sekcija = (typeof SEKCIJE)[number];
/** Stara imena sekcija → kartica koja danas nosi taj sadržaj. */
export const STARE_SEKCIJE: Record<string, Sekcija> = { iznos: "razmenjeno", clanovi: "u-kolu" };
