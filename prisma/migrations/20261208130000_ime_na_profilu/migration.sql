-- Set 5.3.2 (odluka vlasnika O5): ime i prezime je jedno polje profila
-- (`UserPodaci.punoIme`) sa oznakom „ime potvrđeno“ (Pravilnik čl. 31, Politika
-- privatnosti čl. 24). Zapisi iz evidencije identiteta prelaze u ime na profilu;
-- pri razlici važi ime iz evidencije. Ime upisano po javnoj donaciji upoređeno je
-- sa uplatiocem na izvodu, a po pokroviteljstvu sa registrom, pa dobija oznaku.
-- Idempotentno: ponovljen prolaz ništa ne menja.

DO $$ BEGIN
  CREATE TYPE "PotvrdaImena" AS ENUM ('IZVOD', 'REGISTAR');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "UserPodaci" ADD COLUMN IF NOT EXISTS "imePotvrdjenoAt" TIMESTAMP(3);
ALTER TABLE "UserPodaci" ADD COLUMN IF NOT EXISTS "imePotvrdjenoIzvor" "PotvrdaImena";

DO $$ BEGIN
  IF to_regclass('"IdentitetNaloga"') IS NOT NULL THEN
    INSERT INTO "UserPodaci" ("id", "userId", "punoIme", "updatedAt")
    SELECT gen_random_uuid()::text, i."userId", i."imePrezime", now()
    FROM "IdentitetNaloga" i
    WHERE NOT EXISTS (SELECT 1 FROM "UserPodaci" p WHERE p."userId" = i."userId");

    UPDATE "UserPodaci" p
    SET "punoIme" = i."imePrezime",
        "imePotvrdjenoAt" = CASE WHEN i."izvor"::text IN ('DONACIJA', 'POKROVITELJSTVO') THEN i."upisanAt" END,
        "imePotvrdjenoIzvor" = CASE i."izvor"::text
          WHEN 'DONACIJA' THEN 'IZVOD'::"PotvrdaImena"
          WHEN 'POKROVITELJSTVO' THEN 'REGISTAR'::"PotvrdaImena"
        END
    FROM "IdentitetNaloga" i
    WHERE i."userId" = p."userId";

    DROP TABLE "IdentitetNaloga";
  END IF;
END $$;

DROP TYPE IF EXISTS "IzvorIdentiteta";
