/**
 * Okruženje koje radi nad KOPIJOM produkcione baze (grana `razvoj`).
 *
 * U kopiji su prave adrese elektronske pošte, prave pretplate na obaveštenja i
 * adrese pravih slika u skladištu koje deli sa produkcijom. Zato sa te grane
 * ništa ne sme da stigne do stvarnih ljudi niti da obriše ono što produkcija
 * prikazuje: mejl se ne šalje, obaveštenje na uređaj se ne šalje, objekat u
 * skladištu se ne briše. Upozorenja operativi (`adminAlert`) idu i dalje.
 *
 * Kopija se prepoznaje na dva načina, i dovoljan je jedan: po grani i po samoj
 * adresi baze. Drugi je tu da zaštite ne zavise od toga da li Vercel procesu
 * preda ime grane: ko je spojen na kopiju, ne šalje, kako god da je do nje došao.
 *
 * Bez Prisme i bez uvoza: čita samo promenljive okruženja.
 * Zapis: `docs/deploy-i-migracije.md`, odeljak „Grana razvoj“.
 */
export const GRANA_KOPIJE_PRODUKCIJE = "razvoj";

/** Neon adresa kopije (nije tajna); istu nosi `scripts/provera-baze-grane.sh`. */
export const ADRESA_KOPIJE_PRODUKCIJE = "ep-curly-sunset-al5cambu";

export function jeKopijaProdukcije(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (
    env.VERCEL_GIT_COMMIT_REF === GRANA_KOPIJE_PRODUKCIJE ||
    (env.DATABASE_URL ?? "").includes(ADRESA_KOPIJE_PRODUKCIJE)
  );
}
