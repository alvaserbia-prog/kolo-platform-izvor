-- Preporuka člana dobija opcioni tekst do 200 znakova i trenutak poslednje izmene
-- (dokaz stvarnosti čl. 20, set 5.3.5; odluka vlasnika 09.12.2026). Zatečene
-- preporuke ostaju bez teksta. Idempotentno.

ALTER TABLE "Preporuka" ADD COLUMN IF NOT EXISTS "tekst" VARCHAR(200);
ALTER TABLE "Preporuka" ADD COLUMN IF NOT EXISTS "izmenjenAt" TIMESTAMP(3);
