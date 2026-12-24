/**
 * Zamenski jezik za brojeve i množinu tamo gde pretraživač ne poznaje jezik sajta.
 *
 * Chrome nema podatke za makedonski: `Intl` tada bez greške uzme jezik uređaja, pa
 * „1.500 ПОЕНИ" sa servera postane „1,500 ПОЕНИ" u pretraživaču, a oblik množine se
 * bira po engleskom. Prevodi (`{n, plural, … #}`) ne prolaze kroz `format.ts`, pa se
 * dopunjuje sam `Intl`. Srpska ćirilica piše brojeve isto i ima isto pravilo za „one".
 *
 * Datumi i brojevi iz koda idu kroz `intlTag` (`format.ts`), koji koristi istu zamenu.
 */
export const ZAMENSKI_JEZIK: Record<string, string> = { mk: "sr-Cyrl-RS" };

type Konstruktor = {
  new (jezik?: unknown, opcije?: unknown): unknown;
  supportedLocalesOf(jezik: string): string[];
};

const zameni = (jezik: unknown) =>
  typeof jezik === "string" ? (ZAMENSKI_JEZIK[jezik.split("-")[0]] ?? jezik) : jezik;

export function dopuniIntl(intl: Record<string, unknown> = Intl as unknown as Record<string, unknown>) {
  for (const ime of ["NumberFormat", "PluralRules"]) {
    const izvorni = intl[ime] as Konstruktor;
    // Gde jezik postoji (Firefox, Safari, Node), ne menja se ništa.
    if (Object.keys(ZAMENSKI_JEZIK).every((j) => izvorni.supportedLocalesOf(j).length > 0)) continue;
    intl[ime] = new Proxy(izvorni, {
      construct: (cilj, [jezik, opcije]) => new cilj(zameni(jezik), opcije) as object,
      apply: (cilj, _ovo, [jezik, opcije]) => new cilj(zameni(jezik), opcije),
    });
  }
}
