-- Proizvođač domaće hrane, odvojen od registrovanog gazdinstva (odluka vlasnika 23.12.2026).
-- Nijedan postojeći red se ne briše i nijedno stanje POEN-a se ne menja.

CREATE TYPE "ProizvodjacStatus" AS ENUM ('NA_PREGLEDU', 'ODOBREN', 'VRACEN', 'PONISTEN');

CREATE TABLE "ProizvodjacHrane" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ProizvodjacStatus" NOT NULL DEFAULT 'NA_PREGLEDU',
    "podnetoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "odlucenoAt" TIMESTAMP(3),
    "odlucioId" TEXT,
    "razlog" TEXT,
    "mesto" TEXT,
    "adresa" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProizvodjacHrane_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProizvodjacHrane_userId_key" ON "ProizvodjacHrane"("userId");
CREATE INDEX "ProizvodjacHrane_status_idx" ON "ProizvodjacHrane"("status");
ALTER TABLE "ProizvodjacHrane" ADD CONSTRAINT "ProizvodjacHrane_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MarketplaceListing" ADD COLUMN "domacaHranaAt" TIMESTAMP(3);

ALTER TABLE "DoprinosGazdinstva" ALTER COLUMN "gazdinstvoId" DROP NOT NULL;
ALTER TABLE "DoprinosGazdinstva" ALTER COLUMN "clanId" DROP NOT NULL;
ALTER TABLE "DoprinosGazdinstva" ADD COLUMN "proizvodjacId" TEXT;
ALTER TABLE "DoprinosGazdinstva" ADD CONSTRAINT "DoprinosGazdinstva_proizvodjacId_fkey"
  FOREIGN KEY ("proizvodjacId") REFERENCES "ProizvodjacHrane"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Zatečeni članovi odobrenih gazdinstava postaju odobreni proizvođači domaće hrane: zadržavaju
-- POEN i oznaku DOMAĆE. Podatke za mapu dobija samo lice koje odgovara za izjavu o gazdinstvu,
-- da se jedno domaćinstvo ne pojavi na mapi više puta; adresa ide samo uz ranije datu izjavu
-- o njenom prikazu, a bez nje ostaje samo mesto (tačku bez adrese postavlja sam proizvođač).
INSERT INTO "ProizvodjacHrane" ("id", "userId", "status", "podnetoAt", "odlucenoAt", "mesto", "adresa", "lat", "lng", "updatedAt")
SELECT DISTINCT ON (c."userId")
  gen_random_uuid()::text, c."userId", 'ODOBREN',
  COALESCE(g."podnetoAt", g."createdAt"), COALESCE(c."odobrenAt", g."odobrenoAt"),
  CASE WHEN dom THEN g."naselje" END,
  CASE WHEN dom THEN g."adresa" END,
  CASE WHEN dom THEN g."lat" END,
  CASE WHEN dom THEN g."lng" END,
  CURRENT_TIMESTAMP
FROM "ClanGazdinstva" c
JOIN "Gazdinstvo" g ON g."id" = c."gazdinstvoId"
CROSS JOIN LATERAL (
  SELECT g."upravljaId" = c."userId" AND g."neregistrovano" AND g."izjavaAdresaAt" IS NOT NULL
         AND g."adresa" IS NOT NULL AND g."lat" IS NOT NULL AND g."lng" IS NOT NULL AS dom
) x
WHERE c."status" = 'ODOBREN' AND g."status" = 'ODOBRENO'
ORDER BY c."userId", c."odobrenAt" DESC NULLS LAST;

-- Oglasi hrane tih lica u ime gazdinstva nose izjavu koju su dali uz gazdinstvo.
UPDATE "MarketplaceListing" o SET "domacaHranaAt" = COALESCE(c."izjavaAt", o."createdAt")
FROM "ClanGazdinstva" c
WHERE o."gazdinstvoId" = c."gazdinstvoId" AND o."sellerId" = c."userId"
  AND c."status" = 'ODOBREN' AND o."tip" = 'PONUDA'
  AND EXISTS (SELECT 1 FROM "ProizvodjacHrane" p WHERE p."userId" = c."userId");

-- Živ doprinos tih lica vezuje se za proizvođača, pa ga prestanak gazdinstva više ne dira.
UPDATE "DoprinosGazdinstva" d SET "proizvodjacId" = p."id"
FROM "ProizvodjacHrane" p
WHERE p."userId" = d."userId" AND d."aktivanKljuc" IS NOT NULL;

-- Neodlučene prijave gazdinstava van registra: oglasi hrane se računaju kao domaća hrana, a ko
-- je prijavu već poslao čeka pregled kao proizvođač. Prijava gazdinstva se vraća uz objašnjenje.
UPDATE "MarketplaceListing" o SET "domacaHranaAt" = COALESCE(c."izjavaAt", o."createdAt")
FROM "ClanGazdinstva" c JOIN "Gazdinstvo" g ON g."id" = c."gazdinstvoId"
WHERE o."gazdinstvoId" = g."id" AND o."sellerId" = c."userId" AND o."domacaHranaAt" IS NULL
  AND c."status" = 'PRISTUPIO' AND g."neregistrovano"
  AND g."status" IN ('NACRT', 'NA_PREGLEDU', 'VRACENO')
  AND o."tip" = 'PONUDA' AND o."category" = 'hrana-i-pice';

INSERT INTO "ProizvodjacHrane" ("id", "userId", "status", "podnetoAt", "updatedAt")
SELECT gen_random_uuid()::text, o."sellerId", 'NA_PREGLEDU', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "MarketplaceListing" o
JOIN "Gazdinstvo" g ON g."id" = o."gazdinstvoId" AND g."neregistrovano" AND g."status" = 'NA_PREGLEDU'
WHERE o."domacaHranaAt" IS NOT NULL AND o."status" = 'ACTIVE' AND o."uklonjenAt" IS NULL
GROUP BY o."sellerId" HAVING count(*) >= 3
ON CONFLICT ("userId") DO NOTHING;

UPDATE "Gazdinstvo" SET "status" = 'VRACENO', "telefonZaRazgovor" = NULL,
  "razlogVracanja" = 'Za domaću hranu više nije potrebna prijava gazdinstva: dovoljna su tri oglasa na kojima je označeno da hranu proizvodiš sam. Gazdinstvo prijavi samo ako je upisano u registar.'
WHERE "neregistrovano" AND "status" = 'NA_PREGLEDU';
