-- Prijava gazdinstva se ukida (odluka vlasnika 23.12.2026). Domaća hrana ide preko tri oglasa
-- (`ProizvodjacHrane`), a registrovano gazdinstvo se upisuje kao pokrovitelj. Nijedno stanje
-- POEN-a se ne menja i nijedan doprinos se ne otpisuje: doprinosi članova odobrenih gazdinstava
-- vezani su za proizvođača u migraciji 20261223120000. Redovi gazdinstava ostaju kao istorija.

-- 1. Lice koje je odgovaralo za odobreno registrovano gazdinstvo zadržava tačku na mapi, sada kao
--    proizvođač domaće hrane. Ko je gazdinstvo već upisao kao pokrovitelja ima tačku iz tog upisa.
UPDATE "ProizvodjacHrane" p
SET "mesto" = g."naselje", "adresa" = g."adresa", "lat" = g."lat", "lng" = g."lng", "updatedAt" = CURRENT_TIMESTAMP
FROM "Gazdinstvo" g
WHERE g."upravljaId" = p."userId" AND g."status" = 'ODOBRENO' AND p."status" = 'ODOBREN' AND p."mesto" IS NULL
  AND g."izjavaAdresaAt" IS NOT NULL AND g."adresa" IS NOT NULL AND g."lat" IS NOT NULL AND g."lng" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "UpisPokrovitelja" u
    WHERE u."obrisanAt" IS NULL AND u."status" <> 'ODBIJEN'
      AND (u."gazdinstvoId" = g."id" OR (u."vrsta" = 'GAZDINSTVO' AND u."bpg" = g."bpg"))
  );

-- 2. Neodlučene prijave registrovanih gazdinstava: oglasi hrane postaju oglasi domaće hrane, a ko
--    ih ima tri čeka pregled kao proizvođač (isto kao za prijave van registra u 20261223120000).
UPDATE "MarketplaceListing" o SET "domacaHranaAt" = COALESCE(c."izjavaAt", o."createdAt")
FROM "ClanGazdinstva" c JOIN "Gazdinstvo" g ON g."id" = c."gazdinstvoId"
WHERE o."gazdinstvoId" = g."id" AND o."sellerId" = c."userId" AND o."domacaHranaAt" IS NULL
  AND c."status" = 'PRISTUPIO' AND g."status" IN ('NACRT', 'NA_PREGLEDU', 'VRACENO')
  AND o."tip" = 'PONUDA' AND o."category" = 'hrana-i-pice';

INSERT INTO "ProizvodjacHrane" ("id", "userId", "status", "podnetoAt", "updatedAt")
SELECT gen_random_uuid()::text, o."sellerId", 'NA_PREGLEDU', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "MarketplaceListing" o
JOIN "Gazdinstvo" g ON g."id" = o."gazdinstvoId" AND g."status" = 'NA_PREGLEDU'
WHERE o."domacaHranaAt" IS NOT NULL AND o."status" = 'ACTIVE' AND o."uklonjenAt" IS NULL
GROUP BY o."sellerId" HAVING count(*) >= 3
ON CONFLICT ("userId") DO NOTHING;

-- 3. Obaveštenje licu koje je vodilo gazdinstvo, dok se još zna čije je.
INSERT INTO "Notifikacija" ("id", "userId", "tip", "naslov", "tekst", "kljuc", "link")
SELECT gen_random_uuid()::text, x."userId", 'gazdinstvo_prijava_ukinuta',
  'Prijava gazdinstva više nije potrebna',
  'Za domaću hranu su dovoljna tri oglasa na kojima označiš da je sam proizvodiš. Gazdinstvo upisano u registar možeš da upišeš kao pokrovitelja i da daješ vaučere. POENI koje si dobio ostaju.',
  'notifikacije.gazdinstvo_prijava_ukinuta', '/domaca-hrana'
FROM (
  SELECT DISTINCT g."upravljaId" AS "userId" FROM "Gazdinstvo" g
  JOIN "User" u ON u."id" = g."upravljaId" AND u."status" = 'ACTIVE' AND u."deaktiviranAt" IS NULL
  WHERE g."status" IN ('NACRT', 'NA_PREGLEDU', 'VRACENO', 'ODOBRENO')
) x;

-- 4. Gazdinstva se zatvaraju. Broj telefona, adresa, tačka i izvod iz registra više nemaju svrhu.
UPDATE "Gazdinstvo" SET "status" = 'UGASENO', "ugasenoAt" = CURRENT_TIMESTAMP
WHERE "status" IN ('NACRT', 'NA_PREGLEDU', 'VRACENO', 'ODOBRENO');
UPDATE "Gazdinstvo" SET "telefonZaRazgovor" = NULL, "adresa" = NULL, "lat" = NULL, "lng" = NULL;
UPDATE "ClanGazdinstva" SET "telefon" = NULL WHERE "telefon" IS NOT NULL;
DELETE FROM "IzvodRpg";
