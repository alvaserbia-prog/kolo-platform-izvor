-- Brojač pokušaja deljen među instancama servera (bezbednosna revizija 12/2026):
-- prijava, reset lozinke, registracija i kod za potvrdu. Idempotentno.
CREATE TABLE IF NOT EXISTS "OgranicenjePokusaja" (
    "kljuc" TEXT NOT NULL,
    "broj" INTEGER NOT NULL,
    "istice" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OgranicenjePokusaja_pkey" PRIMARY KEY ("kljuc")
);

CREATE INDEX IF NOT EXISTS "OgranicenjePokusaja_istice_idx" ON "OgranicenjePokusaja"("istice");
