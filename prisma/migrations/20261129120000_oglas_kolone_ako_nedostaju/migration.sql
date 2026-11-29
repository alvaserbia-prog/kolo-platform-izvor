-- Test baza je izgubila četiri kolone tabele oglasa (utvrđeno 29.11.2026): `primalacId`,
-- `razmenjenoAt`, `jedinica`, `kolicina`. Migracije koje ih uvode (`20260613120000_oglas_jedinica_kolicina`,
-- `20260915120000_oglas_bez_kupovine`) u test bazi stoje kao primenjene, ali kolona nema — baza je
-- posle prenosa punog seeda odstupila od istorije migracija. Posledica: svaka stranica oglasa i svaka
-- objava oglasa na kolo-peach padaju („The column `MarketplaceListing.primalacId` does not exist").
--
-- 🔴 Primenjena migracija se ne dira, pa popravka ide u nov fajl. Svaka naredba je idempotentna:
-- na produkciji, gde kolone i ograničenje postoje, ova migracija ne menja ništa.

ALTER TABLE "MarketplaceListing" ADD COLUMN IF NOT EXISTS "primalacId" TEXT;
ALTER TABLE "MarketplaceListing" ADD COLUMN IF NOT EXISTS "razmenjenoAt" TIMESTAMP(3);
ALTER TABLE "MarketplaceListing" ADD COLUMN IF NOT EXISTS "jedinica" TEXT;
ALTER TABLE "MarketplaceListing" ADD COLUMN IF NOT EXISTS "kolicina" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'MarketplaceListing_primalacId_fkey'
      AND conrelid = '"MarketplaceListing"'::regclass
  ) THEN
    ALTER TABLE "MarketplaceListing"
      ADD CONSTRAINT "MarketplaceListing_primalacId_fkey"
      FOREIGN KEY ("primalacId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
