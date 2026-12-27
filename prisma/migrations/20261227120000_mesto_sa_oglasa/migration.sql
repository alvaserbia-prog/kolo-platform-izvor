-- Nalog bez mesta dobija mesto sa svog najnovijeg aktivnog oglasa (odluka vlasnika 27.12.2026).
-- Upisano mesto se ne menja. „Beograd“ bez opštine se ne prenosi: nije mesto koje se bira.
UPDATE "User" u
SET "location" = o."location"
FROM (
  SELECT DISTINCT ON ("sellerId") "sellerId", trim("location") AS "location"
  FROM "MarketplaceListing"
  WHERE "status" = 'ACTIVE'
    AND coalesce(trim("location"), '') NOT IN ('', 'Beograd')
  ORDER BY "sellerId", "createdAt" DESC
) o
WHERE o."sellerId" = u."id"
  AND u."status" = 'ACTIVE'
  AND u."deaktiviranAt" IS NULL
  AND coalesce(trim(u."location"), '') = '';
