-- „Novi vaučer“ (odluke vlasnika 24.12.2026, docs/firme-i-gazdinstva-2026-12-24.md).
-- Prijava više ne nosi izbor roba/usluga ni odnos podnosioca prema davaocu, a izjavu o
-- propisima podnosilac daje potpisom ugovora. Zatečeni redovi ostaju kakvi jesu.
ALTER TABLE "UgovorDobra" ALTER COLUMN "vrsta" DROP NOT NULL;
ALTER TABLE "UgovorDobra" ALTER COLUMN "zastupnikFunkcija" DROP NOT NULL;
ALTER TABLE "UgovorDobra" ALTER COLUMN "izjavaPropisiAt" DROP NOT NULL;
ALTER TABLE "Partnerstvo" ALTER COLUMN "zastupnikFunkcija" DROP NOT NULL;
ALTER TABLE "Partnerstvo" ALTER COLUMN "odnosPremaDavaocu" DROP NOT NULL;

-- Potvrđivanje vaučera u ime firme je ukinuto (odluka 14): vaučer očitava samo ko vodi upis.
-- Tabela ostaje kao istorija. Na produkciji 25.12.2026 nema nijednog reda.
UPDATE "DavalacZaposleni" SET "opozvanAt" = now(), "opozvanRazlog" = 'UKINUTO' WHERE "opozvanAt" IS NULL;
