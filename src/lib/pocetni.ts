/**
 * Podaci koje klijentska komponenta dobija uz stranu (`pocetni`), umesto da ih traži posle
 * nje (`docs/brzina-sajta-2026-12-26.md`).
 *
 * Oblik je isti kao iz rute: prolazi kroz JSON, pa ni `Decimal` ni `Date` ne stižu do
 * pregledača. Greška pri čitanju ne ruši stranu: vraća se `null`, i tada podatke zatraži
 * pregledač, koji ume i da ispiše zašto ih nema.
 */
export async function pocetni<T>(ime: string, citanje: Promise<T>): Promise<T | null> {
  try {
    return JSON.parse(JSON.stringify((await citanje) ?? null)) as T | null;
  } catch (e) {
    console.error(`[${ime}] nije pročitano uz stranu`, e);
    return null;
  }
}
