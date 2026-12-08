-- Set 5.3.2 (odluka vlasnika 08.12.2026): oglas kojim se nudi alkoholno piće.
-- Zatečeni oglasi ostaju false; već evidentirani doprinosi se ne diraju (istorija se ne prepravlja).
ALTER TABLE "MarketplaceListing" ADD COLUMN IF NOT EXISTS "alkoholnoPice" BOOLEAN NOT NULL DEFAULT false;
