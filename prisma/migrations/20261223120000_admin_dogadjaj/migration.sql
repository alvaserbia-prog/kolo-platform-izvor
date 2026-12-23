-- Admin upozorenja koja idu u dnevni sažetak umesto pojedinačnim mejlom.
CREATE TABLE "AdminDogadjaj" (
    "id" TEXT NOT NULL,
    "naslov" TEXT NOT NULL,
    "tekst" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uSazetku" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AdminDogadjaj_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminDogadjaj_uSazetku_createdAt_idx" ON "AdminDogadjaj"("uSazetku", "createdAt");
