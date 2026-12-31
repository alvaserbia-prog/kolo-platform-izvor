/**
 * Čista pravila proizvođača domaće hrane (odluke vlasnika 23.12.2026). Bez Prisme:
 * uvozi ih i obrazac oglasa.
 *
 * Ko kod kuće proizvodi hranu na oglasu označi „domaća hrana”; formulara prijave nema.
 * Tri takva oglasa sama stižu Fondaciji, koja ih pregleda i odobrava doprinos. Upis u
 * bilo koji registar nije uslov. 🔴 Ovo nije gazdinstvo: registrovano gazdinstvo je
 * zaseban pojam i služi samo za pokroviteljstvo (`gazdinstvo-pravila.ts`).
 */
import { oglasIspunjavaMinimum, type OglasMinimum } from "@/lib/doprinos-pravila";

/** Jednokratan doprinos proizvođaču, samo njemu. */
export const IZNOS_DOMACA_HRANA = 5000;
/** Broj oglasa domaće hrane posle kog Fondacija dobija proizvođača na pregled. */
export const MIN_OGLASA_DOMACE_HRANE = 3;
export const KATEGORIJA_HRANE = "hrana-i-pice";
export const MAX_ADRESA_PROIZVODJACA = 120;

type UpisNaMapi = { mapaMesto: string | null; mapaAdresa: string | null; mapaLat: number | null; mapaLng: number | null };

/**
 * Gazdinstvo čije mesto odobren proizvođač može da preuzme jednim dodirom (odluka vlasnika
 * 31.12.2026): samo dok sopstveno mesto nije upisao i samo kad na mapi vodi tačno jedno
 * gazdinstvo. `gazdinstva` su odobreni, neobrisani upisi vrste GAZDINSTVO tog lica; firme ne ulaze.
 */
export function gazdinstvoZaPreuzimanje<T extends UpisNaMapi>(
  proizvodjac: { status: string; mesto: string | null } | null,
  gazdinstva: T[],
): (T & { mapaMesto: string }) | null {
  if (proizvodjac?.status !== "ODOBREN" || proizvodjac.mesto) return null;
  if (gazdinstva.length !== 1) return null;
  const g = gazdinstva[0];
  return g.mapaMesto && g.mapaLat !== null && g.mapaLng !== null ? { ...g, mapaMesto: g.mapaMesto } : null;
}

/** Kućica „domaća hrana” postoji samo uz ponudu u kategoriji hrane. */
export function smeOznakaDomaceHrane(o: { tip: string; category: string }): boolean {
  return o.tip === "PONUDA" && o.category === KATEGORIJA_HRANE;
}

/** Računa li se oglas u tri: označen, ponuda hrane i ispunjava sadržinski minimum. */
export function racunaSeUTri(o: OglasMinimum & { domacaHranaAt: Date | string | null }): boolean {
  return o.domacaHranaAt !== null && smeOznakaDomaceHrane(o) && oglasIspunjavaMinimum(o).ok;
}

/**
 * Oznaka DOMAĆE se ne čuva, izvodi se: oglašivač je oglas označio kao domaću hranu i
 * Fondacija ga je odobrila kao proizvođača. Zato ne preživljava poništenje odobrenja.
 */
export function jeDomace(o: {
  domacaHranaAt: Date | string | null;
  seller: { proizvodjacHrane: { status: string } | null };
}): boolean {
  return o.domacaHranaAt !== null && o.seller.proizvodjacHrane?.status === "ODOBREN";
}
