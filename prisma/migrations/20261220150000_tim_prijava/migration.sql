-- Prijava za Tim Kola (set 5.3.7): ime, telefon, mesto i odgovori na tri pitanja.
CREATE TABLE "TimPrijava" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "imePrezime" TEXT NOT NULL,
    "telefon" TEXT NOT NULL,
    "mesto" TEXT NOT NULL,
    "cimeSeBavi" TEXT NOT NULL,
    "doprinos" TEXT NOT NULL,
    "zasto" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimPrijava_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TimPrijava_userId_key" ON "TimPrijava"("userId");

ALTER TABLE "TimPrijava" ADD CONSTRAINT "TimPrijava_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
