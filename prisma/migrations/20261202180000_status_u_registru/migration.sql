-- Status pokrovitelja u registru (Pravilnik o pokroviteljstvu i donacijama čl. 18 st. 1 i
-- čl. 29 st. 6; set 5.2.6, odluka vlasnika 02.12.2026). Fondacija ga beleži pri poređenju
-- sa registrom (AKTIVAN, PRIVREMENI_PREKID, BRISAN, LIKVIDACIJA, STECAJ); vrednost proverava
-- `upis-pokrovitelja-pravila.ts`. Zatečeni upisi ostaju NULL (pravilo 11).
ALTER TABLE "UpisPokrovitelja" ADD COLUMN IF NOT EXISTS "statusURegistru" TEXT;
ALTER TABLE "UpisPokrovitelja" ADD COLUMN IF NOT EXISTS "statusURegistruAt" TIMESTAMP(3);
