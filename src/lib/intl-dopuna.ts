/**
 * Zamenski jezik za datume, brojeve i množinu tamo gde pretraživač nema podatke za jezik sajta.
 *
 * Chrome nema podatke za makedonski i bosanski, a ne prijavljuje grešku: za makedonski uzme jezik
 * uređaja („12/23/2026", „1,500"), a za bosanski tvrdi da ga poznaje pa ispiše opšti oblik
 * („2026-12-23", „1,500"). Srpski piše brojeve i datume isto i ima isto pravilo množine za „one"
 * (i „few" za bosanski).
 *
 * Datumi i brojevi iz koda idu kroz `intlTag` (`format.ts`), koji koristi istu zamenu. Prevodi
 * (`{n, plural, … #}`) ne prolaze tuda, pa se u pretraživaču dopunjuje sam `Intl`.
 */
export const ZAMENSKI_JEZIK: Record<string, string> = { mk: "sr-Cyrl-RS", bs: "sr-Latn-RS" };

type Konstruktor = new (jezik?: unknown, opcije?: unknown) => object;

const zameni = (jezik: unknown) =>
  typeof jezik === "string" ? (ZAMENSKI_JEZIK[jezik.split("-")[0]] ?? jezik) : jezik;

export function dopuniIntl(intl: Record<string, unknown> = Intl as unknown as Record<string, unknown>) {
  // Gleda se ispis, ne `supportedLocalesOf`: za bosanski Chrome tamo odgovara potvrdno.
  const { NumberFormat } = intl as unknown as typeof Intl;
  const ispis = (jezik: string) => new NumberFormat(jezik).format(1234567.5);
  // Gde podaci postoje (Firefox, Safari, Node), ne menja se ništa.
  if (Object.entries(ZAMENSKI_JEZIK).every(([jezik, zamena]) => ispis(jezik) === ispis(zamena))) return;
  for (const ime of ["NumberFormat", "PluralRules"]) {
    intl[ime] = new Proxy(intl[ime] as Konstruktor, {
      construct: (cilj, [jezik, opcije]) => new cilj(zameni(jezik), opcije),
      apply: (cilj, _ovo, [jezik, opcije]) => new cilj(zameni(jezik), opcije),
    });
  }
}
