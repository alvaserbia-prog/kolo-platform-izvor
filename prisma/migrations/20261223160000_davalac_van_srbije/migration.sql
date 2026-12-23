-- Pokrovitelj iz BiH i Crne Gore (odluka vlasnika 23.12.2026): država registra uz upis, a uz
-- ugovor cena iz cenovnika u valuti davaoca i stalan odnos prema dinaru. Zatečeni upisi su iz Srbije.
ALTER TABLE "UpisPokrovitelja" ADD COLUMN "drzava" TEXT NOT NULL DEFAULT 'RS';
ALTER TABLE "UgovorDobra" ADD COLUMN "valuta" TEXT, ADD COLUMN "cenaUValuti" DECIMAL(12,2), ADD COLUMN "odnosPremaDinaru" INTEGER;

-- „Isti pokrovitelj se upisuje jednom” važi po državi: broj srpske i crnogorske firme ima isti broj cifara.
DROP INDEX IF EXISTS "UpisPokrovitelja_ziv_mb_key";
CREATE UNIQUE INDEX "UpisPokrovitelja_ziv_mb_key" ON "UpisPokrovitelja"("drzava", "maticniBroj")
  WHERE "obrisanAt" IS NULL AND "status" <> 'ODBIJEN' AND "maticniBroj" IS NOT NULL;
DROP INDEX IF EXISTS "UpisPokrovitelja_ziv_bpg_key";
CREATE UNIQUE INDEX "UpisPokrovitelja_ziv_bpg_key" ON "UpisPokrovitelja"("drzava", "bpg")
  WHERE "obrisanAt" IS NULL AND "status" <> 'ODBIJEN' AND "bpg" IS NOT NULL;

-- Firma van Srbije nema srpski PIB: uz ugovor je dovoljan broj iz registra njene države. Ugovor sa
-- cenom u stranoj valuti je ugovor takvog davaoca; za davaoca iz Srbije PIB ostaje obavezan.
ALTER TABLE "UgovorDobra" DROP CONSTRAINT IF EXISTS "UgovorDobra_davalac_identifikator";
ALTER TABLE "UgovorDobra" ADD CONSTRAINT "UgovorDobra_davalac_identifikator" CHECK (
  ("vrstaDavaoca" = 'FIRMA' AND "maticniBroj" IS NOT NULL AND ("pib" IS NOT NULL OR "valuta" IS NOT NULL))
  OR ("vrstaDavaoca" = 'GAZDINSTVO' AND "bpg" IS NOT NULL)
);
