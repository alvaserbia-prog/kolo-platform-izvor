-- Set 5.3.2 (odluka vlasnika O8): POEN po donaciji evidentira se u narednom obračunskom
-- periodu. Zatečeni redovi se ne popunjavaju (pravilo 11).
ALTER TABLE "DonationRecord" ADD COLUMN IF NOT EXISTS "cekaPeriod" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DonationRecord" ADD COLUMN IF NOT EXISTS "poenTxId" TEXT;
